import type { BoardEntry } from './live-board';
import { takeoverGame } from './live-takeover';
import { buildShareText } from './share-text';

/**
 * Spec 028 US2-S5 (FR-C16): "Stand als Text teilen" beim Zuschauen. Der Zwischenstand-Text eines fremden Spiels wird
 * aus dem Live-Stand wie der eines eigenen Spiels gebaut (Spec 001 FR-042, Spec 005 US4). Das Spiel entsteht nur im
 * Speicher und wird nie gespeichert; Torschützen stehen als Text wie in der Torliste der Spielseite, ohne Kader.
 */
export function watchShareText(
  entry: BoardEntry,
  ctx: {
    /** Name der eigenen Mannschaft ("Sportvg Feuerbach E2"). */
    ownTeam: string;
    /** Serverzeit minus eigene Uhrzeit (R-L4). */
    skew: number;
    /** Jetzt auf der eigenen Uhr. */
    now: number;
    timeZone?: string;
  },
): string {
  let n = 0;
  const game = takeoverGame({
    entry,
    ownTeam: ctx.ownTeam,
    players: [],
    skew: ctx.skew,
    now: ctx.now,
    newId: () => `watch-${++n}`,
    textScorers: true,
  });
  return buildShareText(game, [], ctx.timeZone, ctx.now);
}
