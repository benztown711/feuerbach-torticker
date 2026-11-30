import { describe, expect, it } from 'vitest';
import { foreignStart, freeGameState, freeMark, startSheetCase } from '../../src/domain/free-game';
import { emptyBoard, type Board, type BoardEntry } from '../../src/domain/live-board';
import type { LiveGameSnapshot } from '../../src/domain/live-snapshot';
import type { PlanEntry } from '../../src/domain/types';

/** Sa, 07.11.2026, 12:20 Uhr in Stuttgart. */
const NOW = Date.UTC(2026, 10, 7, 11, 20, 0);
const TZ = 'Europe/Berlin';
const min = (n: number): number => n * 60_000;

function plan(p: Partial<PlanEntry> = {}): PlanEntry {
  return {
    id: 'p1',
    team: 'E1',
    date: '2026-11-07',
    time: '12:30',
    venue: 'home',
    opponent: 'FV Zuffenhausen',
    competition: '',
    schema: null,
    cancelled: false,
    deleted: false,
    updatedAt: 1,
    ...p,
  };
}

function snap(p: Partial<LiveGameSnapshot> = {}): LiveGameSnapshot {
  return {
    v: 1,
    kind: 'game',
    state: 'live',
    gameId: 'p1',
    team: 'E1',
    sentAt: NOW,
    h: 0,
    createdAt: NOW,
    own: 'Feuerbach E1',
    opp: 'FV Zuffenhausen',
    venue: 'home',
    ownColor: 'rot',
    oppColor: 'schwarz',
    schema: { sections: 2, sectionMinutes: 25 },
    clock: [],
    goals: [],
    shootout: null,
    drawSettled: false,
    by: 'Anna',
    ...p,
  };
}

const entry = (s: LiveGameSnapshot, at = s.sentAt): BoardEntry => ({ snap: s, at });
const board = (...games: BoardEntry[]): Board => ({ ...emptyBoard(), games });

describe('027 US1 freeGameState', () => {
  const base = { plan: plan(), serverNow: NOW, timeZone: TZ, trainer: false, allowed: true, online: true };
  it('027 US1-S1 heute, nicht beendet, niemand tickert, erlaubt, Netz: frei', () => {
    expect(freeGameState(base)).toBe('free');
  });
  it('027 US1-S6 Eltern-Tickern aus', () => {
    expect(freeGameState({ ...base, allowed: false })).toBe('off');
    expect(freeGameState({ ...base, allowed: false, online: false })).toBe('off');
  });
  it('027 US1-S7 kein Netz', () => {
    expect(freeGameState({ ...base, online: false })).toBe('offline');
  });
  it('027 US1-S8 nicht heute, abgesagt, beendet, kein Planspiel: nichts', () => {
    expect(freeGameState({ ...base, plan: plan({ date: '2026-11-08' }) })).toBe('none');
    expect(freeGameState({ ...base, plan: plan({ cancelled: true }) })).toBe('none');
    expect(freeGameState({ ...base, plan: plan({ score: { own: 1, opp: 0 } }) })).toBe('none');
    expect(freeGameState({ ...base, plan: null })).toBe('none');
  });
  it('027 US6 FR-T42 Trainer-Handy: kein Block und kein Hauptknopf', () => {
    expect(freeGameState({ ...base, trainer: true })).toBe('none');
  });
});

describe('027 US1 freeMark', () => {
  it('027 US1-S1 vor dem Anstoß wie 026 FR-W17', () => {
    expect(freeMark(plan(), NOW, TZ)).toBe('Beginnt 12:30 · in 10 Min');
    expect(freeMark(plan({ time: '14:30' }), NOW, TZ)).toBe('Beginnt 14:30');
    expect(freeMark(plan({ time: '12:25' }), NOW, TZ)).toBe('Beginnt 12:25 · in 5 Min');
    expect(freeMark(plan({ time: null }), NOW, TZ)).toBe('Noch nicht angepfiffen');
  });
  it('027 US1-S2 Anstoß vorbei: "Begann 12:30"', () => {
    expect(freeMark(plan(), NOW + min(18), TZ)).toBe('Begann 12:30');
    expect(freeMark(plan({ time: '12:20' }), NOW, TZ)).toBe('Begann 12:20');
  });
  it('abgesagt', () => {
    expect(freeMark(plan({ cancelled: true }), NOW, TZ)).toBe('Abgesagt');
  });
});

describe('027 US2 startSheetCase', () => {
  const base = { starting: false, gone: false, allowed: true, busy: false, online: true };
  it('027 US2-S1 Formular', () => {
    expect(startSheetCase(base)).toBe('form');
  });
  it('027 US2-S7 bis S10, US5-S1 alle Fälle in der Rangfolge', () => {
    const all = { starting: true, gone: true, allowed: false, busy: true, online: false };
    expect(startSheetCase(all)).toBe('starting');
    expect(startSheetCase({ ...all, starting: false })).toBe('gone');
    expect(startSheetCase({ ...all, starting: false, gone: false })).toBe('off');
    expect(startSheetCase({ ...all, starting: false, gone: false, allowed: true })).toBe('busy');
    expect(startSheetCase({ ...base, online: false })).toBe('offline');
  });
});

describe('027 US5 foreignStart', () => {
  const base = {
    team: 'E1',
    gameId: 'p1',
    me: 'Paul',
    startedAt: NOW,
    serverNow: NOW + 3000,
    anyGame: false,
    timeZone: TZ,
  };
  it('027 US5-S2 gleiche Kennung mit fremdem Ticker: das andere Handy hat gewonnen', () => {
    const anna = entry(snap({ sentAt: NOW + 500 }));
    expect(foreignStart({ ...base, board: board(anna) })).toBe(anna);
  });
  it('eigener Stand bzw. gleicher Name: kein Konflikt', () => {
    expect(foreignStart({ ...base, board: board(entry(snap({ by: 'Paul' }))) })).toBeNull();
    expect(foreignStart({ ...base, board: emptyBoard() })).toBeNull();
  });
  it('Trainer-Handy (ohne Namen) gilt als fremd', () => {
    const t = entry(snap({ by: undefined, tr: 1 }));
    expect(foreignStart({ ...base, board: board(t) })).toBe(t);
    const named = entry(snap({ by: 'Paul', tr: 1 }));
    expect(foreignStart({ ...base, board: board(named) })).toBe(named);
  });
  it('andere Mannschaft, beendetes oder gestriges Spiel: kein Konflikt', () => {
    expect(foreignStart({ ...base, board: board(entry(snap({ team: 'E2' }))) })).toBeNull();
    const finished = snap({
      clock: [
        ['kickoff', NOW - min(60), 1],
        ['sectionEnd', NOW - min(35), 1],
        ['kickoff', NOW - min(30), 2],
        ['fullTime', NOW - min(5), 2],
      ],
    });
    expect(foreignStart({ ...base, board: board(entry(finished)) })).toBeNull();
    const old = snap({ clock: [['kickoff', NOW - min(24 * 60), 1]] });
    expect(foreignStart({ ...base, board: board(entry(old)) })).toBeNull();
  });
  it('anderes Spiel derselben Mannschaft zählt nur auf dem Weg "Selbst tickern"', () => {
    const other = entry(snap({ gameId: 'g2', createdAt: NOW - 1000, sentAt: NOW - 900 }));
    expect(foreignStart({ ...base, gameId: 'g9', board: board(other) })).toBeNull();
    expect(foreignStart({ ...base, gameId: 'g9', anyGame: true, board: board(other) })).toBe(other);
  });
  it('"Selbst tickern": später angelegtes fremdes Spiel verliert, bei Gleichstand der kleinere Name', () => {
    const later = entry(snap({ gameId: 'g2', createdAt: NOW + 1000, sentAt: NOW + 1000 }));
    expect(foreignStart({ ...base, gameId: 'g9', anyGame: true, board: board(later) })).toBeNull();
    const same = entry(snap({ gameId: 'g2', createdAt: NOW, sentAt: NOW }));
    expect(foreignStart({ ...base, gameId: 'g9', anyGame: true, board: board(same) })).toBe(same);
    expect(foreignStart({ ...base, me: 'Aaron', gameId: 'g9', anyGame: true, board: board(same) })).toBeNull();
    const nameless = entry(snap({ gameId: 'g2', createdAt: NOW, sentAt: NOW, by: undefined, tr: 1 }));
    expect(foreignStart({ ...base, gameId: 'g9', anyGame: true, board: board(nameless) })).toBe(nameless);
  });
  it('code-review: eigene Anlegezeit aus dem Spieltag, gleicher Name auf anderem Spiel zählt, eigene Spiele nicht', () => {
    // eigener Stand zurück: Anlegezeit NOW + 2000 aus dem Spieltag statt des späteren Rückfalls NOW + 5000
    const mine = entry(snap({ gameId: 'g9', by: 'Paul', createdAt: NOW + 2000, sentAt: NOW + 2000 }));
    const other = entry(snap({ gameId: 'g2', by: 'Paul', createdAt: NOW + 3000, sentAt: NOW + 3000 }));
    const opts = { ...base, gameId: 'g9', anyGame: true, startedAt: NOW + 5000 };
    expect(foreignStart({ ...opts, board: board(mine, other) })).toBeNull();
    expect(foreignStart({ ...opts, board: board(other) })).toBe(other);
    expect(foreignStart({ ...opts, ownIds: ['g2'], board: board(other) })).toBeNull();
  });
});
