import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/preact';
import { createGame, kickoff } from '../../src/domain/game';
import { addGoal } from '../../src/domain/goals';
import type { GoalMark } from '../../src/domain/ticker-status';
import type { Game } from '../../src/domain/types';
import { GoalList } from '../../src/ui/components/goal-list';

const T0 = Date.UTC(2026, 10, 30, 10, 0, 0);
let n = 0;
function withGoals(count: number): Game {
  let g = kickoff(
    createGame(
      {
        ownTeam: 'Sportvg Feuerbach E2',
        opponent: 'TSV Musterstadt',
        venue: 'home',
        schema: { sections: 2, sectionMinutes: 25 },
        ownColor: 'rot',
        oppColor: 'schwarz',
      },
      { id: 'g', now: T0 },
    ),
    T0,
  );
  for (let i = 0; i < count; i++) g = addGoal(g, 'own', T0 + (i + 1) * 60_000, () => `t${++n}`).game;
  return g;
}

describe('025 FR-F21 FR-F38 Marken je Tor: Symbol und Wort, im zugänglichen Namen der Torzeile', () => {
  const words: GoalMark[] = ['gesendet', 'sichtbar', 'wartet', 'nicht sichtbar', 'nur hier'];

  it('jedes Zustandswort steht im zugänglichen Namen, mit eigenem Symbol', () => {
    const game = withGoals(words.length);
    const marks = Object.fromEntries(game.goals.map((g, i) => [g.id, words[i] as GoalMark]));
    render(<GoalList game={game} players={[]} onOpen={() => undefined} marks={marks} />);
    for (const [i, g] of game.goals.entries()) {
      const row = screen.getByTestId(`goal-row-${g.id}`);
      // zugänglicher Name: ohne für Screenreader verborgene Teile (das sichtbare Wort ist aria-hidden)
      const copy = row.cloneNode(true) as HTMLElement;
      for (const h of copy.querySelectorAll('[aria-hidden="true"]')) h.remove();
      const name = copy.textContent ?? '';
      const word = words[i] as GoalMark;
      expect(name, word).toContain(word === 'nur hier' ? 'nur auf diesem Handy' : word);
      const mark = screen.getByTestId(`goal-mark-${g.id}`);
      expect(mark.getAttribute('data-mark')).toBe(word);
      expect(mark.querySelectorAll('svg')).toHaveLength(1);
    }
  });

  it('Abweichungen ("wartet", "nicht sichtbar", "nur hier") rot, "gesendet" und "sichtbar" ruhig', () => {
    const game = withGoals(words.length);
    const marks = Object.fromEntries(game.goals.map((g, i) => [g.id, words[i] as GoalMark]));
    render(<GoalList game={game} players={[]} onOpen={() => undefined} marks={marks} />);
    for (const [i, g] of game.goals.entries()) {
      const quiet = screen.getByTestId(`goal-mark-${g.id}`).classList.contains('goal-mark--quiet');
      expect(quiet, words[i]).toBe(words[i] === 'gesendet' || words[i] === 'sichtbar');
    }
  });
});
