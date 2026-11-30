import { dayKey, formatClockTime, stateOf, type Board, type BoardEntry } from './live-board';
import { plannedAt } from './spieltag';
import { beginsText } from './tafel';
import type { PlanEntry } from './types';

/**
 * Spec 027 US1, US2, US5 (data-model.md): Lage eines Planspiels auf der Spielseite ("Noch niemand tickert"), Fall
 * des Tickern-Blatts und Erkennung eines fast gleichzeitigen fremden Starts. Rein, Zeit als Parameter.
 */

/** FR-T03: `free` mit Hauptknopf, `off`/`offline` mit Hinweis ohne Knopf, `none` ohne Block. */
export type FreeGameState = 'free' | 'off' | 'offline' | 'none';

export function freeGameState(o: {
  /** Planspiel ohne angelegtes Spiel (sonst gibt es einen Stand mit Ticker, FR-T05). */
  plan: PlanEntry | null;
  serverNow: number;
  timeZone?: string;
  trainer: boolean;
  /** Eltern-Tickern für die Mannschaft an (Konfiguration). */
  allowed: boolean;
  /** Verbindung zum Dienst und Eltern-Paket bekannt. */
  online: boolean;
}): FreeGameState {
  const p = o.plan;
  // US1-S8: nicht heute, abgesagt bzw. mit eingetragenem Ergebnis (beendet); FR-T42: nie auf Trainer-Handys.
  if (!p || o.trainer || p.cancelled || p.score || p.date !== dayKey(o.serverNow, o.timeZone)) return 'none';
  if (!o.allowed) return 'off';
  return o.online ? 'free' : 'offline';
}

/** FR-T01, US1-S2: Marke der Tafel eines Planspiels ohne Stand; nach dem Anstoß "Begann 12:30". */
export function freeMark(plan: PlanEntry, serverNow: number, timeZone?: string): string {
  if (plan.cancelled) return 'Abgesagt';
  const at = plannedAt(plan, serverNow, timeZone);
  return at !== null && serverNow >= at
    ? `Begann ${formatClockTime(at, timeZone)}`
    : beginsText(at, serverNow, timeZone);
}

/** Fälle des Tickern-Blatts (data-model.md "StartSheetCase"). */
export type StartSheetCase = 'form' | 'starting' | 'off' | 'busy' | 'gone' | 'offline';

/** Rangfolge `starting` > `gone` > `off` > `busy` > `offline` > `form` (FR-T12, FR-T38). */
export function startSheetCase(o: {
  starting: boolean;
  gone: boolean;
  allowed: boolean;
  busy: boolean;
  online: boolean;
}): StartSheetCase {
  if (o.starting) return 'starting';
  if (o.gone) return 'gone';
  if (!o.allowed) return 'off';
  if (o.busy) return 'busy';
  return o.online ? 'form' : 'offline';
}

/** Server-Zeitpunkt, zu dem das Spiel auf seinem Handy angelegt wurde. */
const createdOf = (e: BoardEntry): number => e.at - (e.snap.sentAt - e.snap.createdAt);
const foreign = (e: BoardEntry, me: string): boolean => e.snap.tr === 1 || e.snap.by !== me;
const ofTeam = (e: BoardEntry, team: string, id: string): boolean => e.snap.team === team && e.snap.gameId === id;

/**
 * FR-T39, research.md R-T5: Hat ein anderes Handy fast gleichzeitig gestartet? Wird am Ende des Wartefensters
 * gefragt, wenn beide Stände beim Dienst sind; alle Handys sehen dann denselben jüngsten Stand je Spiel.
 * - Gleiche Kennung (Planspiel): Zeigt der Spieltag unter der eigenen Kennung einen fremden Ticker, hat das andere
 *   Handy gewonnen (der Spieltag zeigt sein Spiel, genau eine Tafel).
 * - `anyGame` (Weg "Selbst tickern", eigene Kennung): ein anderes laufendes oder angelegtes Spiel der Mannschaft,
 *   das nicht von diesem Handy stammt (`ownIds`; ein gleicher Name zählt hier als fremd) und nicht später angelegt
 *   wurde als das eigene (gleich alt: der kleinere Name gewinnt). Beide Anlegezeiten kommen, sobald der eigene Stand
 *   beim Dienst ist, aus derselben Rechnung über den Spieltag, damit beide Handys dasselbe Ergebnis finden.
 * Grenze: Gleiche Kennung und gleicher Name auf zwei Handys sind nicht unterscheidbar (research.md R-T5).
 * Liefert den Eintrag des anderen Handys (für "<Name> tickert bereits.") oder `null`.
 */
export function foreignStart(o: {
  board: Board;
  team: string;
  gameId: string;
  me: string;
  /** Anlegezeit des eigenen Spiels in Serverzeit (Rückfall, solange der eigene Stand nicht zurück ist). */
  startedAt: number;
  serverNow: number;
  anyGame: boolean;
  /** Spiele, die dieses Handy selbst sendet (außer dem eben angelegten). */
  ownIds?: readonly string[];
  timeZone?: string;
}): BoardEntry | null {
  const today = dayKey(o.serverNow, o.timeZone);
  const mine = o.board.games.find((e) => ofTeam(e, o.team, o.gameId) && !foreign(e, o.me));
  const startedAt = mine ? createdOf(mine) : o.startedAt;
  const rivals = o.board.games.filter((e) => {
    if (e.snap.team !== o.team) return false;
    const st = stateOf(e, o.serverNow, today, o.timeZone);
    if (!st.today || st.group === 'finished') return false;
    if (e.snap.gameId === o.gameId) return foreign(e, o.me);
    if (!o.anyGame || (o.ownIds ?? []).includes(e.snap.gameId)) return false;
    const created = createdOf(e);
    return created < startedAt || (created === startedAt && (e.snap.by ?? '') < o.me);
  });
  return rivals[0] ?? null;
}
