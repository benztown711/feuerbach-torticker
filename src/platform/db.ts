import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { withSettingsDefaults } from '../domain/settings';
import type { Game, PlanStore, Player, Settings } from '../domain/types';

interface TortickerDB extends DBSchema {
  games: { key: string; value: Game; indexes: { 'by-createdAt': number; 'by-status': string } };
  players: { key: string; value: Player };
  /** Schlüssel "app": Einstellungen; Schlüssel "plan": Spielplan (Spec 015 R-P3). */
  settings: { key: string; value: Settings | PlanStore };
}

const DB_NAME = 'torticker';

/** Spec 006 R-L3: Änderung an einem Spiel (für den Live-Sender). */
export type GameChange = { kind: 'put'; game: Game } | { kind: 'delete'; id: string; game?: Game };
type GameListener = (change: GameChange) => void;
const listeners = new Set<GameListener>();

/** Meldet jede gespeicherte oder gelöschte Partie; liefert die Abmeldung. */
export function onGameWrite(listener: GameListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(change: GameChange): void {
  for (const l of listeners) {
    try {
      l(change);
    } catch {
      // Ein Beobachter darf das Speichern nie stören (FR-L07).
    }
  }
}

const SETTINGS_KEY = 'app';
let dbPromise: Promise<IDBPDatabase<TortickerDB>> | null = null;

function db(): Promise<IDBPDatabase<TortickerDB>> {
  dbPromise ??= openDB<TortickerDB>(DB_NAME, 1, {
    upgrade(database) {
      const games = database.createObjectStore('games', { keyPath: 'id' });
      games.createIndex('by-createdAt', 'createdAt');
      games.createIndex('by-status', 'status');
      database.createObjectStore('players', { keyPath: 'id' });
      database.createObjectStore('settings');
    },
  });
  return dbPromise;
}

/** Für Tests: Verbindung schließen, damit eine neue Datenbank geöffnet werden kann. */
export async function closeDb(): Promise<void> {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
}

export async function getGame(id: string): Promise<Game | undefined> {
  return (await db()).get('games', id);
}

/** FR-010: jede Änderung wird sofort geschrieben (write-through). */
export async function putGame(game: Game): Promise<void> {
  await (await db()).put('games', game);
  notify({ kind: 'put', game });
}

/** Neueste zuerst. */
export async function listGames(): Promise<Game[]> {
  return (await (await db()).getAllFromIndex('games', 'by-createdAt')).reverse();
}

/** Jüngstes Spiel, das noch nicht beendet ist (Fortsetzen nach Neustart). */
export async function findOpenGame(): Promise<Game | undefined> {
  return (await listGames()).find((g) => g.status !== 'finished');
}

/** FR-022, Spec 014 FR-D08: Spiele endgültig aus der Historie löschen, in einer Transaktion. */
export async function deleteGames(ids: readonly string[]): Promise<void> {
  const tx = (await db()).transaction('games', 'readwrite');
  const found = await Promise.all(ids.map((id) => tx.store.get(id)));
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
  ids.forEach((id, i) => {
    const game = found[i];
    notify({ kind: 'delete', id, ...(game ? { game } : {}) });
  });
}

/** FR-024: mehrere Spiele in einer Transaktion schreiben (Wiederherstellen). */
export async function putGames(games: Game[]): Promise<void> {
  const tx = (await db()).transaction('games', 'readwrite');
  await Promise.all([...games.map((g) => tx.store.put(g)), tx.done]);
  for (const game of games) notify({ kind: 'put', game });
}

export async function getPlayers(): Promise<Player[]> {
  return (await db()).getAll('players');
}

/** Schreibt die übergebenen Spieler (neu oder geändert) in einer Transaktion. */
export async function putPlayers(players: Player[]): Promise<void> {
  const tx = (await db()).transaction('players', 'readwrite');
  await Promise.all([...players.map((p) => tx.store.put(p)), tx.done]);
}

export async function getSettings(): Promise<Settings> {
  return withSettingsDefaults((await (await db()).get('settings', SETTINGS_KEY)) as Settings | undefined);
}

export async function putSettings(settings: Settings): Promise<void> {
  await (await db()).put('settings', settings, SETTINGS_KEY);
}

/**
 * Liest und schreibt die Einstellungen in einer Transaktion: ein gleichzeitiges Schreiben (anderer Bildschirm,
 * anderer Tab) geht so nicht verloren. `change` liefert `null`, wenn nichts zu schreiben ist.
 */
export async function updateSettings(change: (s: Settings) => Settings | null): Promise<void> {
  const tx = (await db()).transaction('settings', 'readwrite');
  const next = change(withSettingsDefaults((await tx.store.get(SETTINGS_KEY)) as Settings | undefined));
  if (next) await tx.store.put(next, SETTINGS_KEY);
  await tx.done;
}

const PLAN_KEY = 'plan';

/** Spec 015 R-P3: Spielplan unter eigenem Schlüssel, damit Bildschirme mit alten Einstellungen ihn nie überschreiben. */
export async function getPlan(): Promise<PlanStore | undefined> {
  const v = (await (await db()).get('settings', PLAN_KEY)) as PlanStore | undefined;
  return v?.v === 1 ? v : undefined;
}

export async function putPlan(plan: PlanStore): Promise<void> {
  await (await db()).put('settings', plan, PLAN_KEY);
}
