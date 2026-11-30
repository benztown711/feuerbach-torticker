import { describe, expect, it } from 'vitest';
import { createGame, kickoff } from '../../src/domain/game';
import { addGoal, setScorer } from '../../src/domain/goals';
import type { BoardEntry } from '../../src/domain/live-board';
import type { LiveGameSnapshot, LiveGoal } from '../../src/domain/live-snapshot';
import { buildShareText } from '../../src/domain/share-text';
import type { Game, Player, Side } from '../../src/domain/types';
import { watchShareText } from '../../src/domain/watch-share';

/** Sa, 07.11.2026, 12:00 Uhr in Stuttgart. */
const T0 = Date.UTC(2026, 10, 7, 11, 0, 0);
const TZ = 'Europe/Berlin';
const min = (n: number): number => n * 60_000;

const goal = (side: Side, minute: number, who: string | null): LiveGoal => ({
  side,
  minute,
  stoppage: null,
  section: 1,
  who,
  penalty: false,
  ownGoal: false,
});

/** E2 (Heim) führt 2:1 in der 14. Minute; Anpfiff vor 13 Minuten; Paul tickert. */
const snap: LiveGameSnapshot = {
  v: 1,
  kind: 'game',
  state: 'live',
  gameId: 'spiel-e2',
  team: 'E2',
  sentAt: T0,
  h: 0,
  createdAt: T0 - min(20),
  own: 'Feuerbach E2',
  opp: 'TSV Musterstadt',
  venue: 'home',
  ownColor: 'rot',
  oppColor: 'schwarz',
  schema: { sections: 2, sectionMinutes: 25 },
  clock: [['kickoff', T0 - min(13), 1]],
  goals: [goal('own', 4, 'Tom'), goal('opp', 9, null), goal('own', 12, 'Max')],
  shootout: null,
  drawSettled: false,
  by: 'Paul',
};
const entry: BoardEntry = { snap, at: T0 };

/** Der Kader eines Handys, das dasselbe Spiel lokal erfasst hätte. */
const players: Player[] = [
  { id: 'p-tom', name: 'Tom', number: 3, deletedAt: null },
  { id: 'p-max', name: 'Max', number: 7, deletedAt: null },
];

/** Dasselbe Spiel, wie es ein Handy lokal erfasst hätte (Tore zur Mitte der Minute, Torschützen aus dem Kader). */
function localGame(): Game {
  const start = T0 - min(13);
  let g = kickoff(
    createGame(
      {
        ownTeam: 'Feuerbach E2',
        opponent: 'TSV Musterstadt',
        venue: 'home',
        schema: snap.schema,
        ownColor: 'rot',
        oppColor: 'schwarz',
      },
      { id: 'lokal', now: start - min(5) },
    ),
    start,
  );
  let n = 0;
  const put = (side: Side, minute: number, who: string | null): void => {
    const r = addGoal(g, side, start + min(minute - 1) + 30_000, () => `l-${++n}`);
    if (!r.goal) throw new Error('Tor nicht erfasst');
    g = who === null ? r.game : setScorer(r.game, r.goal.id, { kind: 'player', playerId: `p-${who.toLowerCase()}` });
  };
  put('own', 4, 'Tom');
  put('opp', 9, null);
  put('own', 12, 'Max');
  return g;
}

describe('028 US2-S5 FR-C16 Stand als Text teilen', () => {
  const ctx = { ownTeam: 'Feuerbach E2', skew: 0, now: T0, timeZone: TZ };

  it('gleich dem Zwischenstand-Text eines gleichen lokalen Spiels', () => {
    expect(watchShareText(entry, ctx)).toBe(buildShareText(localGame(), players, TZ, T0));
  });

  it('nennt Stand, Minute und die Torschützen der Torliste, nichts darüber hinaus', () => {
    const text = watchShareText(entry, ctx);
    expect(text).toContain('*Feuerbach E2 2:1 TSV Musterstadt*');
    expect(text).toContain("Zwischenstand 14'");
    expect(text).toContain('Tom');
    expect(text).toContain('Max');
    // Weder der Tickende noch Daten vom Dienst gehören in den Text.
    expect(text).not.toContain('Paul');
    expect(text).not.toContain('spiel-e2');
  });

  it('rechnet Uhr und Tore auf die eigene Uhr um (Versatz zur Serverzeit)', () => {
    // Die eigene Uhr geht 2 Minuten nach: Versatz 2 Min, jetzt = T0 - 2 Min.
    const text = watchShareText(entry, { ...ctx, skew: min(2), now: T0 - min(2) });
    expect(text).toContain("Zwischenstand 14'");
  });

  it('gleiche Eingabe, gleicher Text (nichts wird gespeichert, Kennungen sind deterministisch)', () => {
    expect(watchShareText(entry, ctx)).toBe(watchShareText(entry, ctx));
  });
});
