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

const view = (b: Board, now = NOW, own: string[] = [], filter?: string) =>
  spieltagView(b, now, { own, timeZone: TZ, filter });

describe('026 US1 Kopf', () => {
  it('026 US1-S1 Datum "Sa, 07.11." ohne Standardtitel, mit geändertem Titel', () => {
    expect(view(board()).head).toEqual({ date: 'Sa, 07.11.', title: null });
    expect(view(board({ config: config({ title: 'Hallenturnier' }) })).head).toEqual({
      date: 'Sa, 07.11.',
      title: 'Hallenturnier',
    });
    expect(view(board({ config: null })).head.title).toBeNull();
  });

  it('026 FR-W03 US5-S9 Wochentage immer deutsch', () => {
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

  it('Planspiele ohne Gegner, gelöschte, andere Tage und entfernte Spiele erscheinen nicht unter "Gleich"', () => {
    const v = view(
      board({
        plan: [plan({ id: 'x', opponent: '' }), plan({ id: 'y', deleted: true }), plan({ id: 'r', gameId: 'weg' })],
        removed: [['E1/weg', 1, 0]],
      }),
    );
    expect(v.soon).toEqual([]);
    expect(v.empty).toEqual({
      title: 'Heute kein Spiel',
      text: 'Sobald ein Trainer ein Spiel von E1 oder E2 anlegt, erscheint es hier.',
      next: null,
      nextMatch: null,
    });
    // andere Tage: nicht unter "Gleich", aber als "Nächstes Spiel" (US5)
    const tomorrow = view(board({ plan: [plan({ id: 'z', date: '2026-11-08' })] }));
    expect(tomorrow.soon).toEqual([]);
    expect(tomorrow.empty?.next).toBe('Nächstes Spiel: So, 08.11. · 12:30');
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

  it('026 US1-S9 US5-S5 leere Abschnitte; frühere Spiele stehen mit Datum unter "Vorbei", nicht unter "Jetzt"', () => {
    const old = entry(snap({ clock: ended(95 + 2 * 24 * 60), createdAt: NOW - 3 * DAY }), NOW - 2 * DAY);
    const v = view(board({ games: [old] }));
    expect([v.now, v.soon]).toEqual([[], []]);
    expect(v.past.map((r) => [r.lead, r.today])).toEqual([['03.11.', false]]);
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

/* ---------- PR 3: US4 Filter, US5 unter der Woche ---------- */

/** Mi, 11.11.2026, 10:00 Uhr in Stuttgart. */
const WED = Date.UTC(2026, 10, 11, 9, 0, 0);
const e2Running = (p: Partial<LiveGameSnapshot> = {}) =>
  entry(snap({ gameId: 'e2', clock: running(14), goals: [goal('own', 12, { who: 'Max' })], ...p }));
const e1Running = (p: Partial<LiveGameSnapshot> = {}) =>
  entry(snap({ gameId: 'e1', team: 'E1', own: 'Feuerbach E1', clock: running(6), goals: [goal('own', 2)], ...p }));

describe('026 US4 Filter je Mannschaft', () => {
  const both = board({
    games: [
      e2Running(),
      e1Running(),
      entry(snap({ gameId: 'e2-alt', clock: ended(150), goals: [goal('own', 3)], opp: 'SV Zuffenhausen' })),
      entry(
        snap({ gameId: 'e1-alt', team: 'E1', own: 'Feuerbach E1', clock: ended(95), goals: [], opp: 'TSV Weilimdorf' }),
      ),
    ],
    plan: [
      plan({ id: 'p-e1', team: 'E1', time: '13:15' }),
      plan({ id: 'p-e2', team: 'E2', time: '13:20', opponent: 'SKV Rutesheim' }),
      plan({ id: 'f-e1', team: 'E1', date: '2026-11-14', time: '10:00' }),
      plan({ id: 'f-e2', team: 'E2', date: '2026-11-14', time: '11:00', opponent: 'SKV Rutesheim' }),
    ],
  });

  it('026 US4-S2 Jetzt, Gleich, Vorbei, Spielplan und Tor-Hinweise zeigen nur die gewählte Mannschaft', () => {
    const all = view(both);
    expect(all.filter).toBe('all');
    expect(all.now.map((n) => n.tafel.team)).toEqual(['E1', 'E2']);
    expect(all.soon.map((r) => r.team)).toEqual(['E1', 'E2']);
    expect(all.past.map((r) => r.team)).toEqual(['E1', 'E2']);
    expect(all.spielplan.days[0]?.rows.map((r) => r.id)).toEqual(['f-e1', 'f-e2']);
    expect(all.alerts.map((a) => a.gameId).sort()).toEqual(['e1', 'e1-alt', 'e2', 'e2-alt']);
    const e2 = view(both, NOW, [], 'E2');
    expect(e2.filter).toBe('E2');
    expect(e2.now.map((n) => n.tafel.team)).toEqual(['E2']);
    expect(e2.soon.map((r) => r.planId)).toEqual(['p-e2']);
    expect(e2.past.map((r) => r.gameId)).toEqual(['e2-alt']);
    expect(e2.spielplan.days[0]?.rows.map((r) => r.id)).toEqual(['f-e2']);
    expect(e2.alerts.map((a) => a.gameId).sort()).toEqual(['e2', 'e2-alt']);
    // die Mannschaften für die Leiste bleiben vollständig, in der Reihenfolge des Spieltags
    expect(e2.teams).toEqual(['E1', 'E2']);
  });

  it('026 US4-S2 "Nächstes Spiel" folgt dem Filter', () => {
    const e = (f?: string) => view(board({ plan: both.plan.filter((p) => p.date > '2026-11-07') }), WED, [], f).empty;
    expect(e()?.nextMatch).toBe('Feuerbach E1 gegen FV Zuffenhausen · Heimspiel');
    expect(e('E2')?.nextMatch).toBe('Feuerbach E2 gegen SKV Rutesheim · Heimspiel');
  });

  it('026 US4-S4 unbekannte Mannschaft: "Alle"', () => {
    const v = view(both, NOW, [], 'E9');
    expect(v.filter).toBe('all');
    expect(v.now).toHaveLength(2);
    expect(v.pastTitle).toBe('Vorbei');
  });

  it('026 US4-S5 F20 genau eine Mannschaft: kein Filter, "Vorbei" wie bei "Alle"', () => {
    const one = board({ config: config({ teams: ['E2'] }), games: [e2Running()] });
    const v = view(one, NOW, [], 'E2');
    expect(v.filter).toBe('all');
    expect(v.teams).toEqual(['E2']);
    expect(v.pastTitle).toBe('Vorbei');
  });

  it('026 US4-S6 kompakt und Tor-Hinweise zählen nach dem Filter (F11, F12)', () => {
    expect(view(both).compact).toBe(true);
    const e2 = view(both, NOW, [], 'E2');
    expect(e2.compact).toBe(false);
    expect(e2.alerts.some((a) => a.gameId === 'e1')).toBe(false);
  });
});

describe('026 US5 Unter der Woche, "Nächstes Spiel", frühere Spiele', () => {
  const next = (p: Partial<PlanEntry> = {}) =>
    plan({ id: 'n', team: 'E2', date: '2026-11-14', time: '10:00', opponent: 'SKV Rutesheim', ...p });
  /** Spiel `ago` Minuten vor NOW angepfiffen (3000 Minuten: 05.11.), am 11.11. also "früher". */
  const earlier = (id: string, ago: number, p: Partial<LiveGameSnapshot> = {}) =>
    entry(
      snap({
        gameId: id,
        clock: ended(ago),
        createdAt: NOW - min(ago + 60),
        goals: [goal('own', 3)],
        opp: 'SKV Rutesheim',
        ...p,
      }),
    );

  it('026 US5-S1 Mittwoch, Filter E2: "Heute kein Spiel für E2", "Nächstes Spiel", Heimspiel', () => {
    const v = view(board({ plan: [next(), plan({ id: 'x', team: 'E1', date: '2026-11-13' })] }), WED, [], 'E2');
    expect(v.head.date).toBe('Mi, 11.11.');
    expect([v.now, v.soon]).toEqual([[], []]);
    expect(v.empty).toEqual({
      title: 'Heute kein Spiel für E2',
      text: null,
      next: 'Nächstes Spiel: Sa, 14.11. · 10:00',
      nextMatch: 'Feuerbach E2 gegen SKV Rutesheim · Heimspiel',
    });
  });

  it('026 US5-S2 Auswärtsspiel, ohne Anstoß, ohne weiteres Spiel im Plan', () => {
    const e = (p: Partial<PlanEntry>, g: BoardEntry[] = []) =>
      view(board({ plan: [next(p)], games: g }), WED, [], 'E2').empty;
    expect(e({ venue: 'away' })?.nextMatch).toBe('Feuerbach E2 bei SKV Rutesheim · Auswärtsspiel');
    expect(e({ time: null })?.next).toBe('Nächstes Spiel: Sa, 14.11.');
    // abgesagte Spiele sind nicht das nächste Spiel
    expect(e({ cancelled: true }, [earlier('a', 3000)])).toEqual({
      title: 'Heute kein Spiel für E2',
      text: 'Kein weiteres Spiel im Spielplan.',
      next: null,
      nextMatch: null,
    });
  });

  it('026 US5-S3 Filter "Alle": das früheste nächste Spiel aller Mannschaften', () => {
    const b = board({
      plan: [next(), plan({ id: 'e1', team: 'E1', date: '2026-11-13', time: '18:00' })],
    });
    expect(view(b, WED).empty).toEqual({
      title: 'Heute kein Spiel',
      text: null,
      next: 'Nächstes Spiel: Fr, 13.11. · 18:00',
      nextMatch: 'Feuerbach E1 gegen FV Zuffenhausen · Heimspiel',
    });
  });

  it('026 US5-S4 heute beendet, nichts mehr offen: "Heute kein weiteres Spiel", Vorbei zeigt die heutigen', () => {
    const done = entry(snap({ gameId: 'a', clock: ended(95), goals: [goal('own', 3)] }));
    const b = board({ games: [done], plan: [next()] });
    const e2 = view(b, NOW, [], 'E2');
    expect(e2.empty).toMatchObject({
      title: 'Heute kein weiteres Spiel für E2',
      next: 'Nächstes Spiel: Sa, 14.11. · 10:00',
    });
    expect(e2.past).toHaveLength(1);
    expect(view(b, NOW).empty?.title).toBe('Heute kein weiteres Spiel');
  });

  it('026 US5-S4 mit laufendem oder anstehendem Spiel kein Block', () => {
    expect(view(board({ games: [e2Running()] })).empty).toBeNull();
    expect(view(board({ plan: [plan()] })).empty).toBeNull();
  });

  it('026 US5-S5 frühere Spiele mit Datum, Titel je Filter, Ergebnis aus Sicht der Mannschaft, neueste zuerst', () => {
    const b = board({
      games: [
        earlier('a', 3000, { goals: [goal('own', 3), goal('opp', 5), goal('opp', 7), goal('own', 9)] }),
        earlier('b', 3100, { opp: 'TSV Musterstadt', venue: 'away', goals: [goal('opp', 3)] }),
      ],
    });
    const all = view(b, WED);
    expect(all.past).toEqual([
      {
        team: 'E2',
        gameId: 'a',
        lead: '05.11.',
        title: 'Feuerbach E2',
        detail: 'gegen SKV Rutesheim · Ende',
        result: '2:2',
        today: false,
      },
      expect.objectContaining({
        gameId: 'b',
        title: 'Feuerbach E2',
        detail: 'bei TSV Musterstadt · Ende',
        result: '0:1',
      }),
    ]);
    expect(all.pastTitle).toBe('Vorbei');
    const e2 = view(b, WED, [], 'E2');
    expect(e2.pastTitle).toBe('Vorbei · E2 · letzte 10');
    expect(e2.past.map((r) => [r.lead, r.title, r.detail, r.result])).toEqual([
      ['05.11.', 'gegen SKV Rutesheim', 'Ende', '2:2'],
      ['05.11.', 'bei TSV Musterstadt', 'Ende', '0:1'],
    ]);
  });

  it('026 US5-S5 "Ende i. E." bei früheren Spielen', () => {
    const shots = {
      first: 'own' as const,
      done: true,
      shots: [
        ['own', true, null],
        ['opp', false, null],
      ] as never,
    };
    const v = view(board({ games: [earlier('a', 3000, { shootout: shots })] }), WED);
    expect(v.past[0]?.detail).toBe('gegen SKV Rutesheim · Ende i. E. 1:0');
  });

  it('026 US5-S6 zwölf frühere und zwei heutige Spiele: zwei heutige und die acht neuesten früheren', () => {
    const old = Array.from({ length: 12 }, (_, i) => earlier(`o${i}`, 3000 + i * 10));
    const today = [
      entry(snap({ gameId: 't1', clock: ended(95), goals: [goal('own', 3)] })),
      entry(snap({ gameId: 't2', clock: ended(140), goals: [goal('own', 3)] })),
    ];
    const v = view(board({ games: [...old, ...today] }), NOW, [], 'E2');
    expect(v.past).toHaveLength(10);
    expect(v.past.map((r) => r.gameId)).toEqual(['t1', 't2', 'o0', 'o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7']);
    expect(v.past.map((r) => r.today)).toEqual([true, true, ...Array<boolean>(8).fill(false)]);
  });

  it('026 US5-S6 bei "Alle" gilt die Grenze für alle Mannschaften zusammen; heutige immer vollständig', () => {
    const e1Old = Array.from({ length: 8 }, (_, i) =>
      earlier(`a${i}`, 3000 + i * 10, { team: 'E1', own: 'Feuerbach E1' }),
    );
    const e2Old = Array.from({ length: 8 }, (_, i) => earlier(`b${i}`, 3005 + i * 10));
    expect(view(board({ games: [...e1Old, ...e2Old] }), WED).past).toHaveLength(10);
    const twelve = Array.from({ length: 12 }, (_, i) =>
      entry(snap({ gameId: `t${i}`, clock: ended(95 + i), goals: [goal('own', 3)] })),
    );
    expect(view(board({ games: [...twelve, ...e1Old] }), NOW).past).toHaveLength(12);
  });

  it('026 US5-S7 Spielplan ab morgen, gefiltert, "abgesagt", ohne Vergangene Spiele', () => {
    const b = board({
      plan: [
        plan({ id: 'old', date: '2026-11-06' }),
        plan({ id: 'a', team: 'E2', date: '2026-11-14', time: '10:00', opponent: 'SKV Rutesheim' }),
        plan({ id: 'c', team: 'E2', date: '2026-11-14', time: '11:00', cancelled: true }),
        plan({ id: 'b', team: 'E1', date: '2026-11-21', time: null, competition: 'Hallenturnier' }),
      ],
    });
    expect(view(b, WED, [], 'E2').spielplan).toEqual({
      days: [
        {
          date: '2026-11-14',
          head: 'Sa 14.11.',
          rows: [
            { id: 'a', lead: '10:00', title: 'E2 gegen SKV Rutesheim', detail: '', state: '', cancelled: false },
            {
              id: 'c',
              lead: '11:00',
              title: 'E2 gegen FV Zuffenhausen',
              detail: '',
              state: 'abgesagt',
              cancelled: true,
            },
          ],
        },
      ],
    });
    expect(view(b, WED).spielplan.days.map((d) => d.date)).toEqual(['2026-11-14', '2026-11-21']);
    expect(view(b, WED).spielplan.days[1]?.rows[0]).toMatchObject({ lead: '–', detail: 'Hallenturnier' });
    expect(view(board(), WED).spielplan.days).toEqual([]);
  });

  it('026 US5-S8 Planspiele ohne Gegner und gelöschte stehen nirgends', () => {
    const b = board({ plan: [next({ opponent: '' }), next({ id: 'd', deleted: true })] });
    expect(view(b, WED).spielplan.days).toEqual([]);
    expect(view(b, WED).empty?.next).toBeNull();
  });
});

describe('026 US5 Nur im Spielplan stehende Ergebnisse und Absagen (Review)', () => {
  const old = (p: Partial<PlanEntry> = {}) =>
    plan({ id: 'alt', team: 'E1', date: '2026-10-31', time: '10:00', venue: 'away', opponent: 'FC Kirchberg', ...p });

  it('026 US5-S10 vergangenes Planspiel mit Ergebnis oder "abgesagt" ohne angelegtes Spiel steht unter "Vorbei"', () => {
    const b = board({
      plan: [
        old({ score: { own: 3, opp: 1 } }),
        old({ id: 'ab', date: '2026-11-01', time: '12:00', opponent: 'SV Regen', cancelled: true, venue: 'home' }),
        old({ id: 'leer', date: '2026-11-02' }),
      ],
    });
    const v = view(b, WED);
    expect(v.past).toEqual([
      {
        team: 'E1',
        gameId: null,
        planId: 'ab',
        lead: '01.11.',
        title: 'Feuerbach E1',
        detail: 'gegen SV Regen · abgesagt',
        result: '–',
        today: false,
      },
      {
        team: 'E1',
        gameId: null,
        planId: 'alt',
        lead: '31.10.',
        title: 'Feuerbach E1',
        detail: 'bei FC Kirchberg · Ende',
        result: '3:1',
        today: false,
      },
    ]);
    const e1 = view(b, WED, [], 'E1');
    expect(e1.past.map((r) => [r.title, r.detail])).toEqual([
      ['gegen SV Regen', 'abgesagt'],
      ['bei FC Kirchberg', 'Ende'],
    ]);
    expect(view(b, WED, [], 'E2').past).toEqual([]);
  });

  it('026 US5-S10 verknüpftes oder entferntes Spiel nicht doppelt; neueste zuerst mit Spielen, höchstens 10 Zeilen', () => {
    const game = entry(
      snap({
        gameId: 'g1',
        team: 'E1',
        own: 'Feuerbach E1',
        clock: ended(3000),
        goals: [goal('own', 3)],
        createdAt: NOW - min(3100),
      }),
    );
    const linked = old({ id: 'l', gameId: 'g1', score: { own: 9, opp: 9 } });
    const gone = old({ id: 'w', gameId: 'weg', date: '2026-10-30', score: { own: 1, opp: 0 } });
    const v = view(board({ games: [game], plan: [linked, gone], removed: [['E1/weg', 1, 0]] }), WED);
    expect(v.past.map((r) => r.gameId)).toEqual(['g1']);
    const many = Array.from({ length: 12 }, (_, i) =>
      old({
        id: `p${i}`,
        date: `2026-10-${String(10 + i).padStart(2, '0')}`,
        time: i === 0 ? null : '10:00',
        score: { own: 1, opp: 0 },
      }),
    );
    const w = view(board({ games: [game], plan: many }), WED);
    expect(w.past).toHaveLength(10);
    // das Spiel vom 05.11. vor den Planspielen, danach das jüngste (21.10.)
    expect(w.past[0]?.gameId).toBe('g1');
    expect(w.past[1]?.planId).toBe('p11');
    // heutige immer vollständig
    const today = Array.from({ length: 11 }, (_, i) =>
      entry(snap({ gameId: `t${i}`, clock: ended(95 + i), goals: [goal('own', 3)] })),
    );
    expect(view(board({ games: today, plan: many }), NOW).past).toHaveLength(11);
  });

  it('026 US5-S2 Leertext: auch Plan-Einträge (abgesagt, vergangen) zählen, dann nicht "Sobald ein Trainer …"', () => {
    const e = (p: PlanEntry) => view(board({ plan: [p] }), WED).empty;
    expect(e(plan({ id: 'c', date: '2026-11-14', cancelled: true }))?.text).toBe('Kein weiteres Spiel im Spielplan.');
    expect(e(old({ cancelled: true }))?.text).toBe('Kein weiteres Spiel im Spielplan.');
    expect(e(old({ score: { own: 1, opp: 0 } }))?.text).toBe('Kein weiteres Spiel im Spielplan.');
    expect(view(board(), WED).empty?.text).toMatch(/^Sobald ein Trainer/);
  });
});

describe('026 US4 FR-W25 Spielseite offen: Tor-Hinweise für dieses Spiel trotz Filter', () => {
  it('026 FR-W25 US4-S6 angeheftetes Spiel meldet auch bei anderem Filter, andere Spiele nicht', () => {
    const b = board({ games: [e2Running(), e1Running(), e1Running({ gameId: 'e1b' })] });
    const ids = (pin?: { team: string; gameId: string }) =>
      spieltagView(b, NOW, { own: [], timeZone: TZ, filter: 'E2', pinned: pin })
        .alerts.map((a) => a.gameId)
        .sort();
    expect(ids()).toEqual(['e2']);
    expect(ids({ team: 'E1', gameId: 'e1' })).toEqual(['e1', 'e2']);
    // schon im Filter: nicht doppelt; unbekanntes Spiel: nichts
    expect(ids({ team: 'E2', gameId: 'e2' })).toEqual(['e2']);
    expect(ids({ team: 'E1', gameId: 'unbekannt' })).toEqual(['e2']);
  });
});

describe('027 US4 "Dein Spiel": eigene Spiele nicht zusätzlich unter "Jetzt" und "Gleich" (FR-T31)', () => {
  const mineView = (b: Board, mine: string[]) => spieltagView(b, NOW, { own: mine, mine, timeZone: TZ });

  it('027 US4-S3 laufendes eigenes Spiel fehlt unter "Jetzt", die anderen bleiben; Tor-Hinweise unberührt', () => {
    const b = board({
      games: [
        entry(snap({ gameId: 'mein', team: 'E1', own: 'Feuerbach E1', clock: running(4), by: 'Paul' })),
        entry(snap({ gameId: 'fremd', clock: running(6) })),
      ],
    });
    const v = mineView(b, ['mein']);
    expect(v.now.map((g) => g.tafel.gameId)).toEqual(['fremd']);
    expect(v.compact).toBe(false);
    expect(v.alerts.map((a) => a.gameId).sort()).toEqual(['fremd', 'mein']);
  });

  it('027 US4-S3 angelegtes eigenes Spiel und sein Planspiel fehlen unter "Gleich"', () => {
    const b = board({
      plan: [plan({ id: 'p1' }), plan({ id: 'p2', team: 'E2', time: '12:40' })],
      games: [entry(snap({ gameId: 'g7', team: 'E2', clock: [] }))],
    });
    expect(mineView(b, []).soon.map((r) => r.key)).toEqual(['E1/p1', 'E2/p2', 'E2/g7']);
    // Lokal angelegt, im Dienst noch nicht angekommen (Kennung des Planspiels), und angelegtes Spiel im Dienst.
    expect(mineView(b, ['p1', 'g7']).soon.map((r) => r.key)).toEqual(['E2/p2']);
    // Planspiel mit einem verknüpften eigenen Spiel anderer Kennung, das der Dienst noch nicht kennt
    const linked = board({
      plan: [plan({ id: 'p1', gameId: 'lokal' }), plan({ id: 'p2', team: 'E2', time: '12:40' })],
    });
    expect(mineView(linked, ['lokal']).soon.map((r) => r.key)).toEqual(['E2/p2']);
  });

  it('027 US4-S3 026 F15 das eigene Planspiel nimmt dem nächsten Spiel derselben Mannschaft den Knopf nicht', () => {
    const b = board({
      plan: [plan({ id: 'p1', time: '12:25' }), plan({ id: 'p2', time: '12:40', opponent: 'SV Beispielstadt' })],
    });
    expect(mineView(b, []).soon.map((r) => [r.key, r.tickable])).toEqual([
      ['E1/p1', true],
      ['E1/p2', false],
    ]);
    expect(mineView(b, ['p1']).soon.map((r) => [r.key, r.tickable])).toEqual([['E1/p2', true]]);
  });

  it('027 US4-S2 nur das eigene Spiel: kein Zustand "leer"', () => {
    expect(mineView(board(), []).empty).not.toBeNull();
    expect(mineView(board(), ['mein']).empty).toBeNull();
  });
});
