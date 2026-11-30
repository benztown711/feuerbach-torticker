import {
  boardView,
  emptyBoard,
  lastSentAt,
  otherGames,
  parentGameOffers,
  runningElsewhere,
  sentLabel,
  type Board,
  type BoardCard,
  type BoardEntry,
} from '../domain/live-board';
import { configOf, sendsFor, viewerOf } from '../domain/live-spieltag';
import { handOver, historyGame, newTicker, takenOver, takeoverGame } from '../domain/live-takeover';
import { startBoard, type StartBoard } from '../domain/start-board';
import type { Ticker } from '../domain/live-parent';
import type { Game, LiveSpieltag, Player } from '../domain/types';
import { newReceiver, type LiveReceiver, type ReceiverDeps } from './live-receiver';
import { adoptPlan, adoptReceived } from './live-setup';

/**
 * Spec 006 US4 und US6: Trainer-Handys hören beim Anlegen und im Spielbildschirm mit: Läuft dasselbe Spiel
 * schon auf einem anderen Handy, wurde das eigene übernommen (FR-L22 bis FR-L24), wie stehen die anderen
 * Spiele (US4)? Wird nachgeladen.
 */

export { handOver };

/**
 * Empfänger für den gekoppelten Live-Spieltag, mit bekannter Konfiguration. Eine jüngere Konfiguration eines
 * anderen Trainer-Handys übernimmt dieses Handy (US5-S1).
 */
export const receiverFor = (live: LiveSpieltag, deps: Partial<ReceiverDeps> = {}): LiveReceiver =>
  newReceiver(
    viewerOf(live),
    {
      onConfig: (signed) => void adoptReceived(signed, live),
      // Spec 015 US1-S4: Planspiele anderer Trainer-Handys übernehmen.
      onPlan: (payload, sentAt) => void adoptPlan(payload, live, sentAt),
      ...deps,
    },
    configOf(live.config),
  );

export interface LiveOverviewWatch {
  /** US5: "zuletzt gesendet …" je Mannschaft (über alle Handys). */
  sent(team: string): string;
  onChange(cb: () => void): () => void;
  stop(): void;
}

/** US5: Übersicht "Live-Spieltag" ("zuletzt gesendet" je Mannschaft), solange sie offen ist. */
export function watchLive(live: LiveSpieltag, deps: Partial<ReceiverDeps> = {}): LiveOverviewWatch {
  const r = receiverFor(live, deps);
  r.start();
  return {
    sent: (team) => sentLabel(lastSentAt(r.get().board, team), r.serverNow(), deps.timeZone),
    onChange: (cb) => r.onChange(cb),
    stop: () => r.stop(),
  };
}

export interface RunningGame {
  entry: BoardEntry;
  /** z. B. "Feuerbach E2 1:0 TSV Musterstadt · 12'" */
  summary: string;
}

export interface LiveWatch {
  /** FR-L22: überträgt ein anderes Handy gerade ein Spiel dieser Mannschaft? */
  running(team: string, localIds: string[]): RunningGame | null;
  /** FR-L23: Spiel aus dem letzten Stand anlegen. */
  takeover(entry: BoardEntry, ownTeam: string, players: Player[], newId: () => string): Game;
  /** FR-L22: wartet höchstens `maxMs`, bis der erste Stand vom Dienst geladen ist (ohne Netz sofort). */
  ready(maxMs: number): Promise<void>;
  stop(): void;
}

export function watchSpieltag(live: LiveSpieltag, deps: Partial<ReceiverDeps> = {}): LiveWatch {
  const r = receiverFor(live, deps);
  r.start();
  return {
    running(team, localIds) {
      const serverNow = r.serverNow();
      const entry = runningElsewhere(r.get().board, team, localIds, serverNow);
      if (!entry) return null;
      const card = boardView({ ...emptyBoard(), games: [entry] }, serverNow).cards[0];
      return card
        ? { entry, summary: `${card.home.name} ${card.score} ${card.away.name} · ${card.phase}` }
        : { entry, summary: entry.snap.opp };
    },
    takeover: (entry, ownTeam, players, newId) =>
      takeoverGame({ entry, ownTeam, players, skew: r.get().skew, now: Date.now(), newId }),
    ready: (maxMs) => r.whenSettled(maxMs),
    stop: () => r.stop(),
  };
}

export interface GameWatch {
  /** US4: heutige Spiele der anderen Mannschaften (`team` eigene, `gameId` eigenes Spiel), Stand und Minute jetzt. */
  others(gameId: string, team: string | null): BoardCard[];
  /** Jetzt in Serverzeit (R-L4). */
  serverNow(): number;
  /** FR-L24 erneut prüfen, z. B. wenn das Spiel geladen ist oder dieses Handy wieder sendet. */
  check(): void;
  onChange(cb: () => void): () => void;
  /** Spec 024: aktueller Stand (Kader-Kopien für Eltern, Konfiguration). */
  board(): Board;
  /** Spec 025 R-01: in dieser Sitzung vom Dienst geladen ("Konfiguration bekannt"). */
  loaded(): boolean;
  /** Spec 025 R-01: Stand dieses Spiels im Spieltag dieses Handys (eigenes Echo, nach dem Filter). */
  entry(gameId: string, team: string): BoardEntry | null;
  stop(): void;
}

export interface GameWatchHooks {
  /** Mannschaft, für die dieses Handy das Spiel sendet; null: sendet nicht, keine Prüfung auf Übernahme. */
  team(): string | null;
  /** Aktueller Stand des Spiels auf diesem Handy. */
  current(): Game | null;
  /** FR-L24: einmal je Spiel und eigenem Übergabezähler, sobald ein anderes Handy das Spiel übernommen hat. */
  onTakenOver(by: Ticker | null): void;
}

/** Eine Verbindung je Spielbildschirm, solange er offen und das Handy gekoppelt ist (US4, FR-L24). */
export function watchGame(live: LiveSpieltag, hooks: GameWatchHooks, deps: Partial<ReceiverDeps> = {}): GameWatch {
  const r = receiverFor(live, deps);
  let reported = '';
  const check = (): void => {
    const g = hooks.current();
    const team = hooks.team();
    if (!g || g.liveHandedOver || !team || !takenOver(r.get().board, g, team)) return;
    const key = `${g.id}:${g.liveTakeover ?? 0}`;
    if (reported === key) return;
    reported = key;
    // Spec 024 FR-E12: wer übernommen hat (Name aus dem neueren Stand).
    hooks.onTakenOver(newTicker(r.get().board, g, team));
  };
  // Der Spielbildschirm zeichnet viermal je Sekunde: Karten je Stand, Sekunde und Spiel nur einmal berechnen.
  let cache: { board: Board; sec: number; key: string; cards: BoardCard[] } | null = null;
  const others = (gameId: string, team: string | null): BoardCard[] => {
    const board = r.get().board;
    const now = r.serverNow();
    const sec = Math.floor(now / 1000);
    const key = `${gameId}|${team ?? ''}`;
    if (cache?.board !== board || cache.sec !== sec || cache.key !== key)
      cache = { board, sec, key, cards: otherGames(board, gameId, team, now, deps.timeZone) };
    return cache.cards;
  };
  r.onChange(check);
  r.start();
  check();
  return {
    others,
    serverNow: () => r.serverNow(),
    check,
    onChange: (cb) => r.onChange(cb),
    board: () => r.get().board,
    loaded: () => r.get().loaded,
    entry: (gameId, team) => r.get().board.games.find((e) => e.snap.gameId === gameId && e.snap.team === team) ?? null,
    stop: () => r.stop(),
  };
}

/** Spec 015 US1-S4: Spielplan-Seite hört mit, solange sie offen ist (Planspiele anderer Trainer-Handys). */
export function watchPlan(live: LiveSpieltag, deps: Partial<ReceiverDeps> = {}): { stop(): void } {
  const r = receiverFor(live, deps);
  r.start();
  return { stop: () => r.stop() };
}

/** Spec 028 FR-C09: Was der Kopfbereich des Starts zeigt; `offline` und `liveAt` für "Keine Verbindung · Stand von …". */
export interface StartView {
  board: StartBoard;
  offline: boolean;
  liveAt: number | null;
}

export interface StartWatch {
  /**
   * Spec 028 FR-C01, FR-C09: Tafel und Zählung für den Start; `localIds` sind die Spiele, die dieses Handy selbst
   * sendet (FR-C06). `null` bis zum ersten geladenen Stand mit Verbindung: ein gemerkter Stand von früher zeigt keine
   * Tafel (Spec 018 FR-004). Danach bleibt sie auch ohne Verbindung stehen (`offline`).
   */
  view(localIds: string[]): StartView | null;
  /** Spec 024 US5: beendete Eltern-Spiele eigener Mannschaften für "In deine Spiele übernehmen?". */
  parentGames(localIds: string[], done: string[]): BoardEntry[];
  /** Spec 024 FR-E21: Eltern-Spiel für die Historie. */
  toHistory(entry: BoardEntry, ownTeam: string, players: Player[], newId: () => string): Game;
  onChange(cb: () => void): () => void;
  /** Gibt den Empfänger frei; der letzte Nutzer beendet die Verbindung. */
  stop(): void;
}

interface SharedStart {
  receiver: LiveReceiver;
  users: number;
  timeZone: string | undefined;
}

/**
 * Was der Start über den Empfang weiß, auch wenn der Empfänger zwischendurch frei gegeben wurde (App im Hintergrund,
 * Spec 018 FR-006): seit wann es einen geladenen Stand mit Verbindung gibt (`seen`, Spec 028 FR-C09) und wann zuletzt
 * eine Verbindung bestand. Je `topic:orgPub`; ein Neuladen der Seite beginnt wieder ohne (Start ohne Netz: Wappen).
 */
interface StartMemory {
  seen: boolean;
  liveAt: number | null;
}

const sharedStarts = new Map<string, SharedStart>();
const startMemory = new Map<string, StartMemory>();

/** Nur für Tests: vergisst Empfänger und Erinnerung. */
export function forgetStartWatch(): void {
  sharedStarts.clear();
  startMemory.clear();
}

/**
 * Spec 018 FR-006, Spec 028 R-S2: Der Start hört mit, solange er sichtbar ist, mit **einem** Empfänger für Kopfbereich,
 * Karte "VON ELTERN GETICKERT" und die Unterzeile "· n läuft" (Referenzzähler: der letzte `stop()` beendet ihn).
 */
export function shareStartWatch(live: LiveSpieltag, deps: Partial<ReceiverDeps> = {}): StartWatch {
  const key = `${live.topic}:${live.orgPub}`;
  const mem = startMemory.get(key) ?? { seen: false, liveAt: null };
  startMemory.set(key, mem);
  let shared = sharedStarts.get(key);
  if (!shared) {
    const created: SharedStart = { receiver: receiverFor(live, deps), users: 0, timeZone: deps.timeZone };
    const mark = (): void => {
      const s = created.receiver.get();
      if (s.loaded && s.relay === 'live') mem.seen = true;
      if (s.liveAt !== null) mem.liveAt = s.liveAt;
    };
    created.receiver.onChange(mark);
    created.receiver.start();
    sharedStarts.set(key, created);
    shared = created;
  }
  shared.users += 1;
  const own = shared;
  const r = own.receiver;
  const teams = live.teams.filter((t) => sendsFor(live, t)).map((t) => t.key);
  let released = false;
  return {
    view(localIds) {
      const s = r.get();
      if (s.loaded && s.relay === 'live') mem.seen = true;
      if (!mem.seen) return null;
      return {
        board: startBoard(s.board, localIds, r.serverNow(), own.timeZone),
        offline: s.relay !== 'live',
        liveAt: s.liveAt ?? mem.liveAt,
      };
    },
    parentGames: (localIds, done) => parentGameOffers(r.get().board, teams, localIds, done, r.serverNow()),
    toHistory: (entry, ownTeam, players, newId) =>
      historyGame({ entry, ownTeam, players, skew: r.get().skew, now: Date.now(), newId }),
    onChange: (cb) => r.onChange(cb),
    stop() {
      if (released) return;
      released = true;
      own.users -= 1;
      if (own.users > 0) return;
      sharedStarts.delete(key);
      r.stop();
    },
  };
}
