import { describe, expect, it } from 'vitest';
import { emptyBoard, type Board, type BoardEntry } from '../../src/domain/live-board';
import type { LiveGameSnapshot } from '../../src/domain/live-snapshot';
import { followCount, startBoard } from '../../src/domain/start-board';

/** Sa, 07.11.2026, 12:00 Uhr in Stuttgart. */
const T0 = Date.UTC(2026, 10, 7, 11, 0, 0);
const TZ = 'Europe/Berlin';
const min = (n: number): number => n * 60_000;

function snap(team: string, p: Partial<LiveGameSnapshot> = {}): LiveGameSnapshot {
  return {
    v: 1,
    kind: 'game',
    state: 'live',
    gameId: `g-${team}`,
    team,
    sentAt: T0,
    h: 0,
    createdAt: T0 - min(10),
    own: `Feuerbach ${team}`,
    opp: 'TSV Musterstadt',
    venue: 'home',
    ownColor: 'rot',
    oppColor: 'schwarz',
    schema: { sections: 2, sectionMinutes: 25 },
    clock: [['kickoff', T0 - min(5), 1]],
    goals: [],
    shootout: null,
    drawSettled: false,
    ...p,
  };
}

const entry = (s: LiveGameSnapshot, at = T0): BoardEntry => ({ snap: s, at });

function board(entries: BoardEntry[], teams = ['E1', 'E2', 'E3']): Board {
  return {
    ...emptyBoard(),
    config: { title: 'Unser Spieltag', teams, iat: T0 },
    games: entries,
  };
}

const own = (n: number) =>
  Array.from({ length: n }, () => ({
    side: 'own' as const,
    minute: 1,
    stoppage: null,
    section: 1,
    who: null,
    penalty: false,
    ownGoal: false,
  }));
const opp = (n: number) => own(n).map((g) => ({ ...g, side: 'opp' as const }));

/** E1 0:0 gegen FV Zuffenhausen, 6. Minute; E2 2:1 gegen TSV Musterstadt, 14. Minute. */
const e1 = (p: Partial<LiveGameSnapshot> = {}) =>
  snap('E1', { opp: 'FV Zuffenhausen', clock: [['kickoff', T0 - min(5), 1]], ...p });
const e2 = (p: Partial<LiveGameSnapshot> = {}) =>
  snap('E2', { clock: [['kickoff', T0 - min(13), 1]], goals: [...own(2), ...opp(1)], ...p });
const e3 = (p: Partial<LiveGameSnapshot> = {}) =>
  snap('E3', { opp: 'SV Beispielhausen', venue: 'away', clock: [['kickoff', T0 - min(2), 1]], ...p });

const sb = (b: Board, localIds: string[] = [], serverNow = T0) => startBoard(b, localIds, serverNow, TZ);

describe('028 US1-S1 US1-S2 FR-C01 Tafel des Starts', () => {
  it('ohne laufendes Spiel steht keine Tafel', () => {
    expect(sb(board([])).kind).toBe('none');
    expect(followCount(sb(board([])))).toBe('');
  });

  it('ein laufendes Spiel eines anderen Handys ergibt die einzelne Tafel mit Stand, Phase und Tickendem', () => {
    const r = sb(board([entry(e2({ by: 'Paul' }))]));
    expect(r.kind).toBe('single');
    if (r.kind !== 'single') return;
    expect(r.game.entry.snap.gameId).toBe('g-E2');
    expect(r.game.tafel.score).toBe('2:1');
    expect(r.game.tafel.phase).toBe("1. Halbzeit · 14'");
    expect(r.game.tafel.mark).toEqual({ kind: 'live' });
    expect(r.game.tafel.ticker).toEqual({ before: '', tag: 'Paul', after: ' tickert' });
    expect(r.game.tafel.home.name).toBe('Feuerbach E2');
    expect(r.game.tafel.away.name).toBe('TSV Musterstadt');
    expect(followCount(r)).toBe(' · 1 läuft');
  });

  it('die Tafel nimmt die Serverzeit der Meldung und die Jetzt-Zeit (Aktualität)', () => {
    const r = sb(board([entry(e2({ by: 'Paul' }), T0 - min(7))]), [], T0);
    if (r.kind !== 'single') throw new Error('single erwartet');
    expect(r.game.tafel.freshness).toEqual({ kind: 'silent', minutes: 7 });
  });
});

describe('028 US1-S7 US1-S8 FR-C05 Sammeltafel', () => {
  it('zwei Spiele: Zählung, Zeilen in der Reihenfolge des Spieltags, "· 2 laufen"', () => {
    // Reihenfolge der Meldungen ist umgekehrt: der Spieltag nennt E1 vor E2.
    const r = sb(board([entry(e2()), entry(e1())]));
    expect(r.kind).toBe('group');
    if (r.kind !== 'group') return;
    expect(r.count).toBe(2);
    expect(r.rows).toEqual(["Feuerbach E1 0:0 FV Zuffenhausen · 6'", "Feuerbach E2 2:1 TSV Musterstadt · 14'"]);
    expect(r.games.map((g) => g.entry.snap.team)).toEqual(['E1', 'E2']);
    expect(followCount(r)).toBe(' · 2 laufen');
  });

  it('drei Spiele: Zählung 3, nur zwei Zeilen, auswärts mit dem Gegner zuerst', () => {
    const r = sb(board([entry(e3()), entry(e2()), entry(e1())]));
    if (r.kind !== 'group') throw new Error('group erwartet');
    expect(r.count).toBe(3);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[1]).toBe("Feuerbach E2 2:1 TSV Musterstadt · 14'");
    expect(r.games).toHaveLength(3);
    expect(followCount(r)).toBe(' · 3 laufen');
    const away = sb(board([entry(e3()), entry(e2())]));
    if (away.kind !== 'group') throw new Error('group erwartet');
    expect(away.rows[1]).toBe("SV Beispielhausen 0:0 Feuerbach E3 · 3'");
  });
});

describe('028 US1-S9 FR-C06 eigene Spiele', () => {
  it('ein Spiel, das dieses Handy sendet, steht nie in der Tafel', () => {
    expect(sb(board([entry(e2())]), ['g-E2']).kind).toBe('none');
  });

  it('läuft zusätzlich ein Spiel eines anderen Handys, zeigt die Tafel nur dieses', () => {
    const r = sb(board([entry(e2()), entry(e1())]), ['g-E2']);
    expect(r.kind).toBe('single');
    if (r.kind === 'single') expect(r.game.entry.snap.team).toBe('E1');
  });

  it('ein abgegebenes eigenes Spiel zählt als Spiel eines anderen Handys (nicht in localIds)', () => {
    expect(sb(board([entry(e2())]), []).kind).toBe('single');
  });
});

describe('028 US1-S10 FR-C08 Spiele, die nicht laufen', () => {
  it('nicht angepfiffene, beendete und Spiele vom Vortag zählen nicht', () => {
    const created = e1({ clock: [] });
    const ended = e2({
      clock: [
        ['kickoff', T0 - min(60), 1],
        ['sectionEnd', T0 - min(35), 1],
        ['kickoff', T0 - min(30), 2],
        ['fullTime', T0 - min(5), 2],
      ],
    });
    const yesterday = e3({ clock: [['kickoff', T0 - 26 * 60 * min(1), 1]] });
    expect(sb(board([entry(created), entry(ended), entry(yesterday, T0 - 26 * 60 * min(1))])).kind).toBe('none');
  });

  it('endet das Spiel, wechselt die Sammeltafel zur einzelnen Tafel und dann zu keiner', () => {
    const ended = e1({
      clock: [
        ['kickoff', T0 - min(60), 1],
        ['sectionEnd', T0 - min(35), 1],
        ['kickoff', T0 - min(30), 2],
        ['fullTime', T0 - min(5), 2],
      ],
    });
    expect(sb(board([entry(e2()), entry(ended)])).kind).toBe('single');
    expect(sb(board([entry(ended)])).kind).toBe('none');
  });

  it('ein neu ausgestelltes (zurückgezogenes) Live-Spieltag zeigt keine Tafel', () => {
    const b = board([entry(e2())]);
    expect(sb({ ...b, config: { ...b.config!, retired: true } }).kind).toBe('none');
  });
});

describe('028 US1-S2 Festlegung 3 alle Mannschaften des Spieltags', () => {
  it('Spiele aller Mannschaften der Konfiguration erscheinen, auch ohne Senderecht (keine Filterung nach Mannschaft)', () => {
    const r = sb(board([entry(e3())], ['E1', 'E2', 'E3']));
    expect(r.kind).toBe('single');
  });

  it('ohne Konfiguration gelten die Mannschaften der Meldungen', () => {
    const b: Board = { ...emptyBoard(), games: [entry(e2())] };
    expect(sb(b).kind).toBe('single');
  });
});
