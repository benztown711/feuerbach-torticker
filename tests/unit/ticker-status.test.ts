import { describe, expect, it } from 'vitest';
import { createGame, kickoff } from '../../src/domain/game';
import { addGoal, setScorer } from '../../src/domain/goals';
import {
  LOCAL_SENTENCE,
  goalFlash,
  localKind,
  localMarks,
  localSentence,
  scoreLine,
} from '../../src/domain/ticker-status';
import type { Game, NewGameInput, Player } from '../../src/domain/types';

const T0 = Date.UTC(2026, 10, 29, 10, 0, 0);
const sec = (n: number): number => n * 1000;
const input: NewGameInput = {
  ownTeam: 'Sportvg Feuerbach',
  opponent: 'TSV Musterstadt',
  venue: 'home',
  schema: { sections: 2, sectionMinutes: 25 },
  ownColor: 'rot',
  oppColor: 'schwarz',
};
let n = 0;
const ids = () => `goal-${++n}`;
const fresh = (venue: 'home' | 'away' = 'home'): Game => createGame({ ...input, venue }, { id: 'g', now: T0 });
const running = (venue: 'home' | 'away' = 'home'): Game => kickoff(fresh(venue), T0);
const goal = (game: Game, side: 'own' | 'opp', at: number): Game => addGoal(game, side, at, ids).game;
const players: Player[] = [{ id: 'p1', name: 'Max', number: 7, deletedAt: null }];

describe('025 US1 FR-F01 FR-F04 localKind', () => {
  it('Handy ohne Kopplung: jedes nicht beendete Spiel ist lokal (vor dem Anpfiff, laufend, Pause)', () => {
    expect(localKind({ game: fresh(), sends: false })).toBe('local');
    expect(localKind({ game: running(), sends: false })).toBe('local');
    expect(localKind({ game: { ...running(), status: 'break' }, sends: false })).toBe('local');
    expect(localKind({ game: { ...running(), status: 'paused' }, sends: false })).toBe('local');
  });

  it('ein gesendetes Spiel ist nicht lokal (Trainer mit Mannschaft im Spieltag, Eltern-Spiel das gesendet wird)', () => {
    expect(localKind({ game: running(), sends: true })).toBe('none');
    expect(localKind({ game: fresh(), sends: true })).toBe('none');
  });

  it('Trainer: Mannschaft nicht im Spieltag oder Kopplung neu ausgestellt = sendet nicht = lokal', () => {
    expect(localKind({ game: { ...running(), ownTeam: 'Sportvg Feuerbach E3' }, sends: false })).toBe('local');
  });

  it('"Nicht live senden" und "Live aufs Dashboard" aus beim Anlegen sind bewusst lokal', () => {
    expect(localKind({ game: { ...running(), live: false }, sends: false })).toBe('localChosen');
    expect(localKind({ game: { ...running(), live: false, livePrivate: true }, sends: false })).toBe('localChosen');
  });

  it('ein von einem anderen Handy übernommenes Spiel ist nicht lokal (dort gilt der Hinweis "tickert jetzt")', () => {
    expect(localKind({ game: { ...running(), live: false, liveHandedOver: true }, sends: false })).toBe('none');
  });

  it('beendete Spiele tragen kein Band, ein laufendes Elfmeterschießen schon', () => {
    const done = { ...running(), status: 'finished' as const };
    expect(localKind({ game: done, sends: false })).toBe('none');
    const shootout = { first: 'own' as const, shots: [], done: false };
    expect(localKind({ game: { ...done, shootout }, sends: false })).toBe('local');
    expect(localKind({ game: { ...done, shootout: { ...shootout, done: true } }, sends: false })).toBe('none');
  });
});

describe('025 US1 FR-F05 FR-F17 scoreLine und goalFlash', () => {
  it('Stand in Heim:Gast nach dem Tor, auch bei Auswärtsspiel', () => {
    let g = running('away');
    g = goal(g, 'own', T0 + sec(20));
    expect(scoreLine(g)).toBe('0:1');
    g = goal(g, 'opp', T0 + sec(40));
    expect(scoreLine(g)).toBe('1:1');
    const first = g.goals[0]!;
    expect(scoreLine(g, first)).toBe('0:1');
  });

  it('entfernte Tore zählen nicht', () => {
    let g = running();
    g = goal(g, 'own', T0 + sec(20));
    g = goal(g, 'own', T0 + sec(40));
    const gone = { ...g, goals: g.goals.map((x, i) => (i === 1 ? { ...x, deletedAt: T0 + sec(50) } : x)) };
    expect(scoreLine(gone)).toBe('1:0');
  });

  it('eigenes Tor ohne Torschütze: "Tor Feuerbach, 1:0. Nur auf diesem Handy."', () => {
    const g = goal(running(), 'own', T0 + sec(20));
    expect(goalFlash(g, g.goals[0]!, players, LOCAL_SENTENCE)).toBe('Tor Feuerbach, 1:0. Nur auf diesem Handy.');
  });

  it('Torschütze: "Tor Max, 1:0. …"', () => {
    let g = goal(running(), 'own', T0 + sec(20));
    g = setScorer(g, g.goals[0]!.id, { kind: 'player', playerId: 'p1' });
    expect(goalFlash(g, g.goals[0]!, players, LOCAL_SENTENCE)).toBe('Tor Max, 1:0. Nur auf diesem Handy.');
  });

  it('Gegentor: "Tor TSV Musterstadt, 0:1. …" und Stand Heim:Gast bei Auswärtsspiel', () => {
    const g = goal(running(), 'opp', T0 + sec(20));
    expect(goalFlash(g, g.goals[0]!, players, LOCAL_SENTENCE)).toBe(
      'Tor TSV Musterstadt, 0:1. Nur auf diesem Handy.',
    );
    const away = goal(running('away'), 'opp', T0 + sec(20));
    expect(goalFlash(away, away.goals[0]!, players, LOCAL_SENTENCE)).toBe(
      'Tor TSV Musterstadt, 1:0. Nur auf diesem Handy.',
    );
  });

  it('bewusst lokal bzw. ohne Satz: kein Satz hinter dem Stand', () => {
    const g = goal(running(), 'own', T0 + sec(20));
    expect(goalFlash(g, g.goals[0]!, players, '')).toBe('Tor Feuerbach, 1:0.');
  });
});

describe('025 US1 FR-F05 localSentence und localMarks', () => {
  it('Satz nur bei lokalem, nicht bewusst lokalem Spiel', () => {
    expect(localSentence('local')).toBe('Nur auf diesem Handy.');
    expect(localSentence('localChosen')).toBe('');
    expect(localSentence('none')).toBe('');
  });

  it('jedes nicht entfernte Tor eines lokalen Spiels trägt die Marke "nur hier"', () => {
    let g = running();
    g = goal(g, 'own', T0 + sec(20));
    g = goal(g, 'opp', T0 + sec(40));
    const [a, b] = g.goals as [Game['goals'][number], Game['goals'][number]];
    const gone = { ...g, goals: [a, { ...b, deletedAt: T0 + sec(50) }] };
    expect(localMarks(g, 'local')).toEqual({ [a.id]: 'nur hier', [b.id]: 'nur hier' });
    expect(localMarks(gone, 'local')).toEqual({ [a.id]: 'nur hier' });
  });

  it('keine Marken bei bewusst lokal und bei gesendeten Spielen', () => {
    const g = goal(running(), 'own', T0 + sec(20));
    expect(localMarks(g, 'localChosen')).toEqual({});
    expect(localMarks(g, 'none')).toEqual({});
  });
});
