import { takeoverOffers, type Board, type BoardEntry } from './live-board';
import { tafelOf, type TafelData } from './tafel';

/**
 * Spec 028 US1 (FR-C01, FR-C05, FR-C06, FR-C08, FR-C11): Was der Kopfbereich des Starts eines gekoppelten
 * Trainer-Handys zeigt. Abgeleitet aus dem Stand des Spieltags, keine gespeicherten Daten.
 */

export interface StartGame {
  entry: BoardEntry;
  tafel: TafelData;
}

export type StartBoard =
  | { kind: 'none' }
  /** Genau ein laufendes Spiel eines anderen Handys: normale (kompakte) Tafel mit "Zuschauen". */
  | { kind: 'single'; game: StartGame }
  /** Ab zwei: `count` zählt alle, `rows` sind höchstens zwei Zeilen "<Heim> <Stand> <Gast> · <Minute>". */
  | { kind: 'group'; count: number; rows: string[]; games: StartGame[] };

/** Anzahl der Zeilen der Sammeltafel (FR-C05). */
const MAX_ROWS = 2;

/**
 * Laufende Spiele anderer Handys in der Reihenfolge des Spieltags (Spec 006 FR-L14). `localIds` sind die Spiele,
 * die dieses Handy selbst sendet (ohne `liveHandedOver`): sie fehlen (FR-C06). Alle Mannschaften des Spieltags
 * zählen, auch die, für die das Handy nicht senden darf (Festlegung 3).
 */
export function startBoard(board: Board, localIds: string[], serverNow: number, timeZone?: string): StartBoard {
  if (board.config?.retired) return { kind: 'none' };
  const teams = board.config?.teams ?? [...new Set(board.games.map((e) => e.snap.team))];
  const offers = takeoverOffers(board, teams, localIds, serverNow, timeZone);
  const games = offers.map(({ entry }): StartGame => {
    const tafel = tafelOf(entry.snap, { at: entry.at, serverNow, own: false, timeZone });
    return { entry, tafel };
  });
  const [first] = games;
  if (!first) return { kind: 'none' };
  if (games.length === 1) return { kind: 'single', game: first };
  const rows = offers
    .slice(0, MAX_ROWS)
    .map(({ card }) => `${card.home.name} ${card.score} ${card.away.name} · ${card.phase}`);
  return { kind: 'group', count: games.length, rows, games };
}

/** FR-C11: "· 1 läuft" bzw. "· 2 laufen" für die Unterzeile von "Spiele verfolgen"; ohne laufendes Spiel leer. */
export function followCount(sb: StartBoard): string {
  if (sb.kind === 'none') return '';
  return sb.kind === 'single' ? ' · 1 läuft' : ` · ${sb.count} laufen`;
}
