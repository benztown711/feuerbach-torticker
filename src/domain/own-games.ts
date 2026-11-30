import { dayKey, dayOf, type Board, type BoardEntry } from './live-board';
import { buildSnapshot, setLive, type LiveGameSnapshot } from './live-snapshot';
import { tafelOf, type TafelData } from './tafel';
import type { Game } from './types';

/**
 * Spec 027 US4 (FR-T30 bis FR-T35, data-model.md "OwnGame", research.md R-T11): Spiele, die dieses Handy tickert, für
 * den Abschnitt "Dein Spiel" des Spieltags. Die Tafel entsteht aus dem lokalen Spiel (Stand und Phase vom Handy,
 * FR-T32), nur im Fall "lokal verloren" aus dem letzten Stand im Dienst (FR-T34, Spec 024 FR-E14).
 */

export type OwnGame =
  | { kind: 'local'; id: string; team: string; createdAt: number; game: Game; tafel: TafelData }
  | { kind: 'lost'; id: string; team: string; createdAt: number; entry: BoardEntry; tafel: TafelData };

export interface OwnContext {
  /** Gemerkter Ticker-Name; leer: es gibt keinen Fall "lokal verloren". */
  me: string;
  /** Lokale Uhr des Handys (die Uhr-Ereignisse des lokalen Spiels stehen in dieser Zeit). */
  now: number;
  /** Uhr des Dienstes (für Stände aus dem Board). */
  serverNow: number;
  /** Geplanter Anstoß eines Spiels (Planspiel mit derselben Kennung) für "Beginnt 12:30", sonst `null`. */
  plannedAt?: (team: string, id: string) => number | null;
  timeZone?: string;
}

/** Stand des lokalen Spiels, wie dieses Handy ihn senden würde (immer als gesendetes Spiel). */
const ownSnap = (game: Game, team: string, me: string, now: number): LiveGameSnapshot =>
  buildSnapshot(setLive(game, true), [], team, now, { by: me }) as LiveGameSnapshot;

/**
 * FR-T30, FR-T32: Tafel aus dem lokalen Spiel wie im Spieltag (`tafelOf`), mit `at` gleich `sentAt` (eigener Stand,
 * keine Stille). Nur für Spiele, die dieses Handy sendet; deshalb immer als gesendetes Spiel gebaut.
 */
export function ownTafel(
  game: Game,
  team: string,
  me: string,
  now: number,
  o: { plannedAt?: number | null; timeZone?: string } = {},
): TafelData {
  const snap = ownSnap(game, team, me, now);
  return tafelOf(snap, { at: snap.sentAt, serverNow: now, own: true, plannedAt: o.plannedAt, timeZone: o.timeZone });
}

/**
 * FR-T30, FR-T34, FR-T35: nicht beendete Spiele dieses Handys, laufende vor noch nicht angepfiffenen, je neuestes
 * zuerst. `sends` nennt die Mannschaft
 * (Kürzel), für die dieses Handy das Spiel sendet, sonst `null` (Eltern: Mannschaft des Eltern-Pakets; Trainer:
 * gekoppelte Mannschaft; nie bei "Nicht live senden"). Abgegebene Spiele zählen nicht. Dazu Spiele im Dienst, die den
 * gemerkten Namen tragen, hier aber fehlen ("lokal verloren", FR-T34).
 */
/**
 * FR-T34: Ein angelegtes, nie angepfiffenes Spiel gilt nur an seinem Spieltag (am Vorabend angelegt zählt zum
 * nächsten Tag, Spec 006 US3-S12), wie unter "Gleich" (026). Danach steht es nicht mehr unter "Dein Spiel".
 */
const stale = (tafel: TafelData, e: BoardEntry, now: number, timeZone?: string): boolean =>
  tafel.mark.kind === 'begins' && dayOf(e, now, timeZone) !== dayKey(now, timeZone);

/** Schlusspfiff (Elfmeterschießen fertig): ohne Aufbereitung erkennbar, die Historie bleibt so billig. */
const finished = (g: Game): boolean => g.status === 'finished' && !(g.shootout && !g.shootout.done);

export function ownGames(
  games: readonly Game[],
  sends: (game: Game) => string | null,
  board: Pick<Board, 'games'>,
  ctx: OwnContext,
): OwnGame[] {
  const planned = (team: string, id: string): number | null => ctx.plannedAt?.(team, id) ?? null;
  const out: OwnGame[] = [];
  for (const game of games) {
    const team = finished(game) || game.liveHandedOver ? null : sends(game);
    if (team === null) continue;
    const self: BoardEntry = { snap: ownSnap(game, team, ctx.me, ctx.now), at: ctx.now };
    const tafel = tafelOf(self.snap, {
      at: ctx.now,
      serverNow: ctx.now,
      own: true,
      plannedAt: planned(team, game.id),
      timeZone: ctx.timeZone,
    });
    // Angepfiffen am Vortag (zählt als beendet, US4-S7) oder angelegt und nie angepfiffen an einem früheren Tag.
    if (tafel.ended || stale(tafel, self, ctx.now, ctx.timeZone)) continue;
    out.push({ kind: 'local', id: game.id, team, createdAt: game.createdAt, game, tafel });
  }
  const local = new Set(games.map((g) => g.id));
  if (ctx.me !== '') {
    for (const entry of board.games) {
      const s = entry.snap;
      if (local.has(s.gameId) || s.by !== ctx.me || s.tr === 1) continue;
      const tafel = tafelOf(s, {
        at: entry.at,
        serverNow: ctx.serverNow,
        own: true,
        plannedAt: planned(s.team, s.gameId),
        timeZone: ctx.timeZone,
      });
      if (tafel.ended || stale(tafel, entry, ctx.serverNow, ctx.timeZone)) continue;
      out.push({ kind: 'lost', id: s.gameId, team: s.team, createdAt: s.createdAt, entry, tafel });
    }
  }
  // FR-T35 (Design-Check #122): laufende vor noch nicht angepfiffenen, in jeder Gruppe neuestes zuerst.
  const waiting = (o: OwnGame): number => (o.tafel.mark.kind === 'begins' ? 1 : 0);
  return out.sort((a, b) => waiting(a) - waiting(b) || b.createdAt - a.createdAt);
}
