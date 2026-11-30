import { describe, expect, it } from 'vitest';
import { emptyBoard, type Board, type BoardEntry } from '../../src/domain/live-board';
import type { LiveGameSnapshot, LiveGoal } from '../../src/domain/live-snapshot';
import { formatShortDay, parseViewerSub, plannedAt, spielRef, spieltagView } from '../../src/domain/spieltag';
import type { ClockEventType, LiveConfig, PlanEntry } from '../../src/domain/types';

/** Sa, 07.11.2026, 12:20 Uhr in Stuttgart. */
const NOW = Date.UTC(2026, 10, 7, 11, 20, 0);
const TZ = 'Europe/Berlin';
const min = (n: number): number => n * 60_000;
const DAY = 24 * 60 * min(1);

type Clock = [ClockEventType, number, number][];

function snap(p: Partial<LiveGameSnapshot> = {}): LiveGameSnapshot {
  return {
    v: 1,
    kind: 'game',
    state: 'live',
    gameId: 'g1',
    team: 'E2',
    sentAt: NOW,
    h: 0,
    createdAt: NOW - min(60),
    own: 'Feuerbach E2',
    opp: 'TSV Musterstadt',
    venue: 'home',
    ownColor: 'rot',
    oppColor: 'schwarz',
    schema: { sections: 2, sectionMinutes: 25 },
    clock: [],
    goals: [],
    shootout: null,
    drawSettled: false,
    ...p,
  };
}

const goal = (side: 'own' | 'opp', minute: number, p: Partial<LiveGoal> = {}): LiveGoal => ({
  side,
  minute,
  stoppage: null,
  section: 1,
  who: null,
  penalty: false,
  ownGoal: false,
  ...p,
});

const entry = (s: LiveGameSnapshot, at = s.sentAt): BoardEntry => ({ snap: s, at });

const running = (ago: number): Clock => [['kickoff', NOW - min(ago), 1]];
const ended = (ago: number): Clock => [
  ['kickoff', NOW - min(ago), 1],
  ['sectionEnd', NOW - min(ago - 25), 1],
  ['kickoff', NOW - min(ago - 30), 2],
  ['fullTime', NOW - min(ago - 55), 2],
];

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

const config = (p: Partial<LiveConfig> = {}): LiveConfig => ({
  title: 'Unser Spieltag',
  teams: ['E1', 'E2'],
  iat: 1,
  m: [
    ['E1', 'Sportvg Feuerbach E1', 'rot', 'weiss'],
    ['E2', 'Sportvg Feuerbach E2', 'rot', 'weiss'],
  ],
  ...p,
});

function board(p: Partial<Board> = {}): Board {
  return { ...emptyBoard(), config: config(), ...p };
}

const view = (b: Board, now = NOW, own: string[] = []) => spieltagView(b, now, { own, timeZone: TZ });

describe('026 US1 Kopf', () => {
  it('026 US1-S1 Datum "Sa, 07.11." ohne Standardtitel, mit geändertem Titel', () => {
    expect(view(board()).head).toEqual({ date: 'Sa, 07.11.', title: null });
    expect(view(board({ config: config({ title: 'Hallenturnier' }) })).head).toEqual({
      date: 'Sa, 07.11.',
      title: 'Hallenturnier',
    });
    expect(view(board({ config: null })).head.title).toBeNull();
  });

  it('026 FR-W03 Wochentage immer deutsch (vorab für US5-S9)', () => {
    const days = [0, 1, 2, 3, 4, 5, 6].map((d) => formatShortDay(NOW + d * DAY, TZ));
    expect(days).toEqual([
      'Sa, 07.11.',
      'So, 08.11.',
      'Mo, 09.11.',
      'Di, 10.11.',
      'Mi, 11.11.',
      'Do, 12.11.',
      'Fr, 13.11.',
    ]);
  });
});

describe('026 US1 Jetzt', () => {
  it('026 US1-S2 US1-S6 laufende Spiele nach Mannschaften, kompakt ab zwei, Tafel und Stille', () => {
    const e2 = entry(snap({ gameId: 'a', clock: running(14), goals: [goal('own', 12, { who: 'Max' })], by: 'Paul' }));
    const e1 = entry(
      snap({ gameId: 'b', team: 'E1', own: 'Feuerbach E1', clock: running(6), tr: 1, by: 'Jonas' }),
      NOW - min(7),
    );
    const one = view(board({ games: [e2] }));
    expect(one.now.map((n) => n.tafel.gameId)).toEqual(['a']);
    expect(one.compact).toBe(false);
    expect(one.now[0]?.staleMinutes).toBeNull();
    const two = view(board({ games: [e2, e1] }));
    expect(two.now.map((n) => n.tafel.team)).toEqual(['E1', 'E2']);
    expect(two.compact).toBe(true);
    expect(two.now[0]?.staleMinutes).toBe(7);
    expect(two.empty).toBeNull();
  });

  it('026 Edge Case zwei Handys derselben Mannschaft: beide Tafeln, früherer Anpfiff zuerst', () => {
    const a = entry(snap({ gameId: 'a', clock: running(5) }));
    const b = entry(snap({ gameId: 'b', clock: running(9) }));
    expect(view(board({ games: [a, b] })).now.map((n) => n.tafel.gameId)).toEqual(['b', 'a']);
  });

  it('026 US1-S11 eigenes Spiel: "Du tickerst"', () => {
    const e2 = entry(snap({ gameId: 'a', clock: running(14), by: 'Paul' }));
    expect(view(board({ games: [e2] }), NOW, ['a']).now[0]?.tafel.ticker).toEqual({
      before: '',
      tag: 'Du',
      after: ' tickerst',
    });
  });

  it('ohne Konfiguration gelten die Mannschaften der Meldungen und Planspiele', () => {
    const v = view(board({ config: null, games: [entry(snap({ clock: running(3) }))], plan: [plan()] }));
    expect(v.teams).toEqual(['E1', 'E2']);
    expect(v.soon[0]).toMatchObject({ teamName: 'E1', color: null });
  });

  it('Spiele fremder Mannschaften erscheinen nicht', () => {
    expect(view(board({ games: [entry(snap({ team: 'E3', clock: running(3) }))] })).now).toEqual([]);
  });
});

describe('026 US1 Gleich', () => {
  it('026 US1-S7 Reihenfolge nach Anstoß, "in 10 Min", über 59 Min ohne Zeit, ohne Anstoß "–:–" am Ende', () => {
    const v = view(
      board({
        plan: [
          plan({ id: 'c', team: 'E2', time: null, opponent: 'SV Zuffenhausen' }),
          plan({ id: 'b', team: 'E2', time: '13:20', opponent: 'SKV Rutesheim', venue: 'away' }),
          plan({ id: 'a' }),
        ],
      }),
    );
    expect(v.soon.map((r) => [r.time, r.teamName, r.detail])).toEqual([
      ['12:30', 'Feuerbach E1', 'gegen FV Zuffenhausen · in 10 Min'],
      ['13:20', 'Feuerbach E2', 'bei SKV Rutesheim'],
      ['–:–', 'Feuerbach E2', 'gegen SV Zuffenhausen'],
    ]);
    expect(v.soon[1]?.color).toBe('weiss');
  });

  it('026 US1-S7 bei 59 Minuten noch mit Zeit, bei 60 ohne', () => {
    const at = (time: string) => view(board({ plan: [plan({ time })] })).soon[0]?.detail;
    expect(at('13:19')).toBe('gegen FV Zuffenhausen · in 59 Min');
    expect(at('13:20')).toBe('gegen FV Zuffenhausen');
    expect(at('12:20')).toBe('gegen FV Zuffenhausen');
  });

  it('026 US1-S7 gleiche Anstoßzeit: Reihenfolge der Mannschaften', () => {
    const v = view(board({ plan: [plan({ id: 'b', team: 'E2' }), plan({ id: 'a' })] }));
    expect(v.soon.map((r) => r.team)).toEqual(['E1', 'E2']);
  });

  it('026 US1-S7 angelegtes Spiel: "<Name> tickert" statt Zeitangabe, eine Zeile mit dem Planspiel', () => {
    const g = entry(snap({ gameId: 'g9', team: 'E1', own: 'Feuerbach E1', opp: 'FV Zuffenhausen', by: 'Paul' }));
    const v = view(board({ games: [g], plan: [plan({ gameId: 'g9' })] }));
    expect(v.soon).toHaveLength(1);
    expect(v.soon[0]).toMatchObject({
      gameId: 'g9',
      planId: null,
      time: '12:30',
      detail: 'gegen FV Zuffenhausen',
      ticker: { before: '', tag: 'Paul', after: ' tickert' },
      tickable: false,
    });
  });

  it('026 US1-S7 angelegtes Spiel ohne Tickernden und ohne Plan: Zeit "–:–", Spiel mit der Kennung des Planspiels', () => {
    const lone = entry(snap({ gameId: 'g9', venue: 'away' }));
    expect(view(board({ games: [lone] })).soon[0]).toMatchObject({ time: '–:–', detail: 'bei TSV Musterstadt' });
    const byPlanId = entry(snap({ gameId: 'p1', team: 'E1', own: 'Feuerbach E1', opp: 'FV Zuffenhausen' }));
    expect(view(board({ games: [byPlanId], plan: [plan()] })).soon).toEqual([
      expect.objectContaining({ gameId: 'p1', detail: 'gegen FV Zuffenhausen · in 10 Min', ticker: null }),
    ]);
  });

  it('026 US1-S7 abgesagt: "abgesagt", kein Knopf', () => {
    expect(view(board({ plan: [plan({ cancelled: true })] })).soon[0]).toMatchObject({
      detail: 'gegen FV Zuffenhausen · abgesagt',
      tickable: false,
      cancelled: true,
    });
  });

  it('026 US3-S3 Anstoß schon vorbei: "Anstoß vor 10 Min"', () => {
    expect(view(board({ plan: [plan({ time: '12:10' })] })).soon[0]?.detail).toBe(
      'gegen FV Zuffenhausen · Anstoß vor 10 Min',
    );
  });

  it('Planspiele ohne Gegner, gelöschte, andere Tage und entfernte Spiele erscheinen nicht', () => {
    const v = view(
      board({
        plan: [
          plan({ id: 'x', opponent: '' }),
          plan({ id: 'y', deleted: true }),
          plan({ id: 'z', date: '2026-11-08' }),
          plan({ id: 'r', gameId: 'weg' }),
        ],
        removed: [['E1/weg', 1, 0]],
      }),
    );
    expect(v.soon).toEqual([]);
    expect(v.empty).toEqual({
      title: 'Heute kein Spiel',
      text: 'Sobald ein Trainer ein Spiel von E1 oder E2 anlegt, erscheint es hier.',
    });
  });

  it('026 Edge Case Mitternacht: am Vortag angelegt zählt zu heute, älter nicht', () => {
    const yesterday = entry(snap({ createdAt: NOW - DAY }));
    expect(view(board({ games: [yesterday] })).soon).toHaveLength(1);
    const older = entry(snap({ createdAt: NOW - 3 * DAY }));
    expect(view(board({ games: [older] })).soon).toHaveLength(0);
  });
});

describe('026 US3 Ticker-Regel F15', () => {
  const tickable = (p: Partial<PlanEntry>, now = NOW) => view(board({ plan: [plan(p)] }), now).soon[0]?.tickable;

  it('026 US3-S2 31 Minuten vorher kein Knopf, 30 Minuten vorher Knopf', () => {
    expect(tickable({}, NOW - min(21))).toBe(false);
    expect(tickable({}, NOW - min(20))).toBe(true);
  });

  it('026 US3-S3 überfällig: Knopf', () => {
    expect(tickable({ time: '11:50' })).toBe(true);
  });

  it('026 US3-S4 ohne Anstoßzeit: Knopf', () => {
    expect(tickable({ time: null })).toBe(true);
  });

  it('026 US3-S5 je Mannschaft nur das früheste', () => {
    const v = view(
      board({
        plan: [plan({ id: 'b', time: '12:40' }), plan({ id: 'a', time: '12:25' }), plan({ id: 'c', team: 'E2' })],
      }),
    );
    expect(v.soon.map((r) => [r.planId, r.tickable])).toEqual([
      ['a', true],
      ['c', true],
      ['b', false],
    ]);
  });

  it('026 US3-S6 abgesagt oder angelegt: nie', () => {
    expect(tickable({ cancelled: true })).toBe(false);
    const g = entry(snap({ gameId: 'g9', team: 'E1' }));
    expect(view(board({ games: [g], plan: [plan({ gameId: 'g9' })] })).soon[0]?.tickable).toBe(false);
  });
});

describe('026 US1 Vorbei', () => {
  it('026 US1-S8 heute beendete Spiele, neueste zuerst, Ergebnis aus Sicht der Mannschaft', () => {
    const a = entry(
      snap({
        gameId: 'a',
        team: 'E1',
        own: 'Feuerbach E1',
        opp: 'TSV Weilimdorf',
        clock: ended(95),
        goals: [goal('own', 3)],
      }),
    );
    const b = entry(
      snap({ gameId: 'b', opp: 'SV Zuffenhausen', venue: 'away', clock: ended(140), goals: [goal('opp', 3)] }),
    );
    const v = view(board({ games: [b, a] }));
    expect(v.past).toEqual([
      {
        team: 'E1',
        gameId: 'a',
        lead: '10:45',
        title: 'Feuerbach E1',
        detail: 'gegen TSV Weilimdorf · Ende',
        result: '1:0',
        today: true,
      },
      {
        team: 'E2',
        gameId: 'b',
        lead: '10:00',
        title: 'Feuerbach E2',
        detail: 'bei SV Zuffenhausen · Ende',
        result: '0:1',
        today: true,
      },
    ]);
  });

  it('026 US1-S8 "Ende n. V." und "Ende i. E. 4:3" (eigene zuerst)', () => {
    const extra: Clock = [...ended(120), ['kickoff', NOW - min(60), 3], ['fullTime', NOW - min(50), 3]];
    const nv = entry(snap({ gameId: 'nv', clock: extra.filter(([t, , s]) => !(t === 'fullTime' && s === 2)) }));
    const ie = entry(
      snap({
        gameId: 'ie',
        team: 'E1',
        clock: ended(95),
        shootout: {
          first: 'own',
          done: true,
          shots: [
            ['own', true, null],
            ['opp', true, null],
            ['own', true, null],
            ['opp', false, null],
          ],
        },
      }),
    );
    const v = view(board({ games: [nv, ie] }));
    expect(v.past.map((r) => r.detail)).toEqual([
      'gegen TSV Musterstadt · Ende i. E. 2:1',
      'gegen TSV Musterstadt · Ende n. V.',
    ]);
  });

  it('026 US1-S9 leere Abschnitte; frühere Spiele zählen nicht zu "Vorbei"', () => {
    const old = entry(snap({ clock: ended(95 + 2 * 24 * 60), createdAt: NOW - 3 * DAY }), NOW - 2 * DAY);
    const v = view(board({ games: [old] }));
    expect([v.now, v.soon, v.past]).toEqual([[], [], []]);
    expect(v.empty?.title).toBe('Heute kein Spiel');
    expect(view(board({ config: config({ teams: [] }) })).empty?.text).toBe(
      'Sobald ein Trainer ein Spiel anlegt, erscheint es hier.',
    );
  });
});

describe('026 US1 Hinweise und Zustand', () => {
  it('026 US1-S14 Tor-Hinweise für alle heutigen Spiele mit Stand', () => {
    const e2 = entry(snap({ gameId: 'a', clock: running(14), goals: [goal('own', 12, { who: 'Max' })] }));
    const old = entry(snap({ gameId: 'o', clock: ended(95 + 2 * 24 * 60), createdAt: NOW - 3 * DAY }), NOW - 2 * DAY);
    const v = view(board({ games: [e2, old] }));
    expect(v.alerts.map((a) => [a.gameId, a.goals.length])).toEqual([['a', 1]]);
  });

  it('026 US1-S18 neu ausgestellt', () => {
    expect(view(board({ config: config({ retired: true }) })).retired).toBe(true);
    expect(view(board()).retired).toBe(false);
  });
});

describe('026 US2 Spielseite: Spiel zur Adresse (R-W5)', () => {
  const g = entry(snap({ gameId: 'g9', team: 'E1', clock: running(5) }));

  it('026 US2-S1 angelegtes Spiel über Spiel-ID oder Planspiel-Kennung', () => {
    const b = board({ games: [g], plan: [plan({ gameId: 'g9' })] });
    expect(spielRef(b, 'E1', 'g9', NOW, TZ)).toMatchObject({ kind: 'game', entry: g, plannedAt: NOW + min(10) });
    expect(spielRef(b, 'E1', 'p1', NOW, TZ)).toMatchObject({ kind: 'game', entry: g });
    expect(spielRef(board({ games: [g] }), 'E1', 'g9', NOW, TZ)).toMatchObject({ kind: 'game', plannedAt: null });
  });

  it('026 US2-S11 unbekannt oder entfernt: null', () => {
    expect(spielRef(board({ games: [g] }), 'E2', 'g9', NOW, TZ)).toBeNull();
    expect(
      spielRef(board({ plan: [plan({ gameId: 'weg' })], removed: [['E1/weg', 1, 0]] }), 'E1', 'p1', NOW, TZ),
    ).toBeNull();
  });

  it('Spec 027 A-04 Planspiel ohne angelegtes Spiel: Mannschaften und Marke', () => {
    expect(spielRef(board({ plan: [plan()] }), 'E1', 'p1', NOW, TZ)).toEqual({
      kind: 'plan',
      entry: plan(),
      home: { name: 'Feuerbach E1', color: 'rot' },
      away: { name: 'FV Zuffenhausen', color: null },
      mark: 'Beginnt 12:30 · in 10 Min',
    });
    const away = spielRef(board({ plan: [plan({ venue: 'away', cancelled: true })] }), 'E1', 'p1', NOW, TZ);
    expect(away).toMatchObject({
      home: { name: 'FV Zuffenhausen' },
      away: { name: 'Feuerbach E1', color: 'weiss' },
      mark: 'Abgesagt',
    });
  });

  it('Anstoß eines Planspiels nur heute und mit Uhrzeit', () => {
    expect(plannedAt({ date: '2026-11-07', time: '12:30' }, NOW + 15_000, TZ)).toBe(NOW + min(10));
    expect(plannedAt({ date: '2026-11-08', time: '12:30' }, NOW, TZ)).toBeNull();
    expect(plannedAt({ date: '2026-11-07', time: null }, NOW, TZ)).toBeNull();
  });
});

describe('026 US2-S10 Adresse der Spielseite und der Eltern-Hilfe (R-W5)', () => {
  it('Spieltag ohne Unteradresse, Eltern-Hilfe mit und ohne Eintrag', () => {
    expect(parseViewerSub('')).toEqual({ help: false, entry: null, goals: null });
    expect(parseViewerSub('/hilfe')).toEqual({ help: true, entry: null, goals: null });
    expect(parseViewerSub('/hilfe/alle-tore')).toEqual({ help: true, entry: 'alle-tore', goals: null });
  });

  it('Spielseite mit kodierten Kürzeln wie "E1 (2)" und "E1 Mädchen"', () => {
    expect(parseViewerSub('/tore/E1%20(2)/e1b').goals).toEqual({ team: 'E1 (2)', id: 'e1b' });
    expect(parseViewerSub('/tore/E1%20M%C3%A4dchen/spiel-1').goals).toEqual({ team: 'E1 Mädchen', id: 'spiel-1' });
  });

  it('kaputt kodiertes Segment oder unbekannte Adresse: Spieltag, kein Absturz', () => {
    expect(parseViewerSub('/tore/E1%/x')).toEqual({ help: false, entry: null, goals: null });
    expect(parseViewerSub('/tore/E1/%E0%A4%A')).toEqual({ help: false, entry: null, goals: null });
    expect(parseViewerSub('/tore/E1')).toEqual({ help: false, entry: null, goals: null });
    expect(parseViewerSub('/irgendwas')).toEqual({ help: false, entry: null, goals: null });
  });
});
