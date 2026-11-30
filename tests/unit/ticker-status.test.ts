import { describe, expect, it } from 'vitest';
import { createGame, endSection, kickoff } from '../../src/domain/game';
import { addGoal, setScorer } from '../../src/domain/goals';
import {
  LOCAL_SENTENCE,
  goalFlash,
  localKind,
  localMarks,
  localSentence,
  scoreLine,
  ackRecord,
  parseAck,
  tickerKey,
  type AckRecord,
  type TickerInput,
} from '../../src/domain/ticker-status';
import { bandText, tickerView } from '../../src/domain/ticker-view';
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

  it('025 US1-S9 US5-S8 "Nur auf diesem Handy lassen" (localOnly) ist bewusst lokal: kein "nur hier", kein Satz', () => {
    const g = { ...running(), localOnly: true as const };
    expect(localKind({ game: g, sends: false })).toBe('localChosen');
    // auch ein Spiel, das dieses Handy sonst senden würde (Eltern-Handy, Mannschaft wieder an)
    expect(localKind({ game: g, sends: true })).toBe('localChosen');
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
    expect(goalFlash(g, g.goals[0]!, players, LOCAL_SENTENCE)).toBe('Tor TSV Musterstadt, 0:1. Nur auf diesem Handy.');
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

/* ---------- PR 2: Ticker-Status in zwei Stufen (US2 bis US4) ---------- */

const key = (g: Game): string => tickerKey(g, 'E1');
/** Bestätigungs-Eintrag für den Stand `g` (wie ihn der Sender schreibt). */
const acked = (g: Game, at: number, extra: Partial<AckRecord> = {}): AckRecord => ({
  ...ackRecord(g, key(g), at, at, null),
  ...extra,
});

const base = (game: Game, extra: Partial<TickerInput> = {}): TickerInput => ({
  game,
  device: 'parent',
  sending: true,
  team: 'E1',
  handedOver: false,
  handedBy: null,
  config: 'allowed',
  rememberedOff: false,
  online: true,
  pending: null,
  ack: null,
  echoAt: null,
  currentKey: key(game),
  tickerName: 'Paul',
  now: T0 + sec(100),
  ...extra,
});

describe('025 US2 FR-F18 tickerKey, ackRecord, parseAck', () => {
  it('der Inhaltsschlüssel ändert sich mit dem Stand, nicht mit gemerkten Signalen oder Lesezeichen', () => {
    const g = goal(running(), 'own', T0 + sec(20));
    expect(tickerKey(g, 'E1')).not.toBe(tickerKey(running(), 'E1'));
    expect(tickerKey({ ...g, signalledThresholds: ['1-0'] }, 'E1')).toBe(tickerKey(g, 'E1'));
    expect(tickerKey({ ...g, sharedAt: 5 }, 'E1')).toBe(tickerKey(g, 'E1'));
    expect(tickerKey(g, 'E2')).not.toBe(tickerKey(g, 'E1'));
  });

  it('ein anderer Torschütze ist ein neuer Inhalt', () => {
    const g = goal(running(), 'own', T0 + sec(20));
    const max = setScorer(g, g.goals[0]!.id, { kind: 'player', playerId: 'p1' });
    const ben = setScorer(g, g.goals[0]!.id, { kind: 'player', playerId: 'p2' });
    expect(tickerKey(max, 'E1')).not.toBe(tickerKey(ben, 'E1'));
  });

  it('der Eintrag hält Tor-Kennungen (ohne entfernte), Stand Heim:Gast und übernimmt gesehene Tore', () => {
    let g = goal(running('away'), 'own', T0 + sec(20));
    g = goal(g, 'own', T0 + sec(30));
    const gone = { ...g, goals: g.goals.map((x, i) => (i === 1 ? { ...x, deletedAt: T0 + sec(40) } : x)) };
    const prev = acked(running('away'), T0, { seenGoals: ['alt'], seenAt: T0 });
    const r = ackRecord(gone, 'k', T0 + sec(50), T0 + sec(51), prev);
    expect(r).toEqual({
      key: 'k',
      firstAt: T0 + sec(50),
      ackAt: T0 + sec(51),
      goals: [gone.goals[0]!.id],
      score: [0, 1],
      seenGoals: ['alt'],
      seenAt: null,
      at: T0 + sec(51),
    });
    expect(ackRecord(running(), 'k', 1, 2, null).seenGoals).toEqual([]);
  });

  it('parseAck nimmt nur vollständige Einträge an', () => {
    const r = acked(goal(running(), 'own', T0 + sec(20)), T0);
    expect(parseAck(JSON.stringify(r))).toEqual(r);
    expect(parseAck(JSON.stringify({ ...r, seenAt: T0 }))).toEqual({ ...r, seenAt: T0 });
    expect(parseAck('kaputt')).toBeNull();
    expect(parseAck(null)).toBeNull();
    expect(parseAck('null')).toBeNull();
    expect(parseAck(JSON.stringify({ ...r, key: 1 }))).toBeNull();
    expect(parseAck(JSON.stringify({ ...r, goals: [1] }))).toBeNull();
    expect(parseAck(JSON.stringify({ ...r, seenGoals: 'x' }))).toBeNull();
    expect(parseAck(JSON.stringify({ ...r, score: [1] }))).toBeNull();
    expect(parseAck(JSON.stringify({ ...r, seenAt: 'x' }))).toBeNull();
    expect(parseAck(JSON.stringify({ ...r, firstAt: 'x' }))).toBeNull();
  });
});

describe('025 US2 FR-F19 FR-F20 tickerView: Ränge 5 bis 7', () => {
  const g1 = goal(running(), 'own', T0 + sec(20));
  const id1 = g1.goals[0]!.id;
  const g0 = running();

  it('US2-S2 Rang 5: erfasst, Bestätigung steht aus; Tor "wartet"', () => {
    const v = tickerView(base(g1, { pending: { key: key(g1), since: T0 + sec(99) }, ack: acked(g0, T0) }));
    expect(v).toMatchObject({
      kind: 'status',
      rank: 5,
      line1: 'Wird gesendet: 1:0',
      line2: 'noch nicht im Spieltag',
      tone: 'neutral',
      sentence: 'Wird gesendet.',
      band: null,
      waiting: 1,
      settled: false,
      announce: 'polite',
      seen: false,
    });
    expect(v.marks).toEqual({ [id1]: 'wartet' });
  });

  it('noch nie gesendet und keine offene Sendung: Rang 5, alle Tore warten', () => {
    const v = tickerView(base(g1));
    expect(v.rank).toBe(5);
    expect(v.waiting).toBe(1);
  });

  it('US2-S3 Rang 6: Dienst hat gespeichert, Echo fehlt; Tor "gesendet"', () => {
    const v = tickerView(base(g1, { ack: acked(g1, T0 + sec(95)) }));
    expect(v).toMatchObject({
      rank: 6,
      line1: 'Gesendet: 1:0',
      line2: 'wird gleich im Spieltag sichtbar',
      sentence: 'Gesendet.',
      tone: 'neutral',
      waiting: 0,
    });
    expect(v.marks).toEqual({ [id1]: 'gesendet' });
  });

  it('US2-S6 nach 20 Sekunden ohne Echo: "noch nicht im Spieltag bestätigt" (Kante 19,9 / 20 s)', () => {
    const ack = acked(g1, T0);
    expect(tickerView(base(g1, { ack, now: T0 + 19_900 })).line2).toBe('wird gleich im Spieltag sichtbar');
    expect(tickerView(base(g1, { ack, now: T0 + 20_000 })).line2).toBe('noch nicht im Spieltag bestätigt');
    expect(tickerView(base(g1, { ack, now: T0 + 20_000 })).tone).toBe('neutral');
  });

  it('US2-S4 Rang 7: Echo gesehen, Konfiguration bekannt; "eben bestätigt" 60 s (Kante 59,9 / 60 s)', () => {
    const ack = acked(g1, T0);
    const v = tickerView(base(g1, { ack, echoAt: T0, now: T0 + sec(1) }));
    expect(v).toMatchObject({
      rank: 7,
      line1: 'Im Spieltag sichtbar: 1:0',
      line2: 'du tickerst als Paul · eben bestätigt',
      sentence: 'Im Spieltag sichtbar.',
      settled: true,
      seen: true,
      short: '',
    });
    expect(v.marks).toEqual({ [id1]: 'sichtbar' });
    const seen = { ...ack, seenAt: T0 + sec(2), seenGoals: [id1] };
    expect(tickerView(base(g1, { ack: seen, echoAt: T0, now: T0 + sec(2) + 59_900 })).line2).toBe(
      'du tickerst als Paul · eben bestätigt',
    );
    expect(tickerView(base(g1, { ack: seen, echoAt: T0, now: T0 + sec(62) })).line2).toBe('du tickerst als Paul');
  });

  it('ohne gespeicherten Namen: "du tickerst"', () => {
    const ack = { ...acked(g1, T0), seenAt: T0 - sec(100) };
    expect(tickerView(base(g1, { ack, echoAt: T0, tickerName: '' })).line2).toBe('du tickerst');
  });

  it('SC-025-02: "sichtbar" nie bei unbekannter Konfiguration, nie mit älterem Echo, nie bei abweichendem Inhalt', () => {
    const ack = acked(g1, T0);
    expect(tickerView(base(g1, { ack, echoAt: T0, config: 'unknown' })).rank).toBe(6);
    expect(tickerView(base(g1, { ack, echoAt: T0 - 1 })).rank).toBe(6);
    expect(tickerView(base(g1, { ack, echoAt: null })).rank).toBe(6);
    const g2 = goal(g1, 'own', T0 + sec(60));
    expect(tickerView(base(g2, { ack, echoAt: T0 })).rank).toBe(5);
  });

  it('F16: eine offene Sendung mit demselben Inhalt (Herzschlag) zählt nicht als wartend', () => {
    const ack = { ...acked(g1, T0), seenAt: T0 };
    const v = tickerView(base(g1, { ack, echoAt: T0 + sec(50), pending: { key: key(g1), since: T0 + sec(50) } }));
    expect(v.rank).toBe(7);
  });

  it('US2-S8 F4: nur das jüngste Tor trägt "sichtbar", frühere keine Marke', () => {
    const g2 = goal(g1, 'opp', T0 + sec(60));
    const ack = acked(g2, T0 + sec(61));
    const v = tickerView(base(g2, { ack, echoAt: T0 + sec(61) }));
    expect(v.marks).toEqual({ [g2.goals[1]!.id]: 'sichtbar' });
    expect(v.line1).toBe('Im Spieltag sichtbar: 1:1');
  });

  it('F4: frühere Tore tragen nur Abweichungen ("gesendet", "wartet"), gesehene keine', () => {
    const g2 = goal(g1, 'opp', T0 + sec(60));
    const g3 = goal(g2, 'own', T0 + sec(70));
    const [a, b, c] = g3.goals.map((x) => x.id) as [string, string, string];
    // b gespeichert, aber nie gesehen; a gesehen; c wartet
    const ack = acked(g2, T0 + sec(61), { seenGoals: [a] });
    const v = tickerView(base(g3, { ack, pending: { key: key(g3), since: T0 + sec(99) } }));
    expect(v.marks).toEqual({ [b]: 'gesendet', [c]: 'wartet' });
  });

  it('das jüngste Tor ist gespeichert, ein anderer Inhalt wartet: "gesendet"', () => {
    const scored = setScorer(g1, id1, { kind: 'player', playerId: 'p1' });
    const v = tickerView(base(scored, { ack: acked(g1, T0), pending: { key: key(scored), since: T0 + sec(99) } }));
    expect(v.rank).toBe(5);
    expect(v.marks).toEqual({ [id1]: 'gesendet' });
  });

  it('US2-S10 zurückgenommene Tore tragen keine Marke; der Stand ohne das Tor durchläuft die Stufen', () => {
    const undone = { ...g1, goals: g1.goals.map((x) => ({ ...x, deletedAt: T0 + sec(25) })) };
    const v = tickerView(base(undone, { ack: acked(g1, T0), pending: { key: key(undone), since: T0 + sec(99) } }));
    expect(v.line1).toBe('Wird gesendet: 0:0');
    expect(v.marks).toEqual({});
  });

  it('US2-S14 FR-F23 Trainer: "du tickerst als Trainer Jonas" bzw. "… als Trainer"; nie Rang 2', () => {
    const ack = acked(g1, T0);
    const t = { device: 'trainer' as const, ack, echoAt: T0, now: T0 + sec(1) };
    expect(tickerView(base(g1, { ...t, tickerName: 'Jonas' })).line2).toBe(
      'du tickerst als Trainer Jonas · eben bestätigt',
    );
    expect(tickerView(base(g1, { ...t, tickerName: '' })).line2).toBe('du tickerst als Trainer · eben bestätigt');
    expect(tickerView(base(g1, { ...t, config: 'off' })).rank).toBe(7);
  });

  it('US2-S15 kein Wortlaut enthält "bei allen", "angekommen" oder "alle sehen"', () => {
    const texts = [
      tickerView(base(g1)),
      tickerView(base(g1, { ack: acked(g1, T0) })),
      tickerView(base(g1, { ack: acked(g1, T0), echoAt: T0 })),
      tickerView(base(g1, { online: false })),
      tickerView(base(g1, { config: 'off' })),
    ].flatMap((v) => [v.line1, v.line2, v.sentence, bandText(v)?.lead ?? '', bandText(v)?.rest ?? '']);
    for (const t of texts) expect(t).not.toMatch(/bei allen|angekommen|alle sehen/);
  });
});

describe('025 US2-S13 F15 beendete Spiele', () => {
  const done = { ...goal(running(), 'own', T0 + sec(20)), status: 'finished' as const };

  it('der Endstand durchläuft die Stufen weiter, solange etwas gesendet wurde oder wartet', () => {
    expect(tickerView(base(done, { pending: { key: key(done), since: T0 + sec(99) } })).rank).toBe(5);
    expect(tickerView(base(done, { ack: acked(done, T0), echoAt: T0 })).rank).toBe(7);
  });

  it('Review #113: beendetes Spiel, Eintrag veraltet, nichts offen (Korrektur geht nicht hinaus): keine Statuszeile', () => {
    const corrected = goal(done, 'opp', T0 + sec(30));
    const v = tickerView(base(corrected, { ack: acked(done, T0), echoAt: T0 }));
    expect(v.kind).toBe('none');
    expect(v.marks).toEqual({});
  });

  it('ein beendetes Spiel ohne Sendung und ohne Eintrag zeigt nichts; lokale beendete Spiele kein Band', () => {
    expect(tickerView(base(done)).kind).toBe('none');
    expect(tickerView(base(done, { sending: false })).kind).toBe('none');
  });

  it('im laufenden Elfmeterschießen gilt das Spiel als nicht beendet', () => {
    const shootout = { ...done, shootout: { first: 'own' as const, shots: [], done: false } };
    expect(tickerView(base(shootout)).rank).toBe(5);
    expect(tickerView(base({ ...shootout, shootout: { ...shootout.shootout, done: true } })).kind).toBe('none');
  });

  it('F4: das jüngste Tor nach Zeitpunkt, auch wenn ein früheres später erfasst wurde', () => {
    const late = goal(goal(running(), 'own', T0 + sec(60)), 'opp', T0 + sec(30));
    const v = tickerView(base(late, { ack: acked(late, T0), echoAt: T0 }));
    expect(v.marks).toEqual({ [late.goals[0]!.id]: 'sichtbar' });
  });
});

describe('025 US3 FR-F26 FR-F27 tickerView: kein Netz und Dienst antwortet nicht', () => {
  const g0 = running();
  const g1 = goal(g0, 'own', T0 + sec(20));
  const g2 = goal(g1, 'own', T0 + sec(30));

  it('US3-S1 Rang 3: "Kein Netz. Im Spieltag steht noch 0:0" / "1 Tor wartet, …", kein Band, Tor "wartet"', () => {
    const v = tickerView(base(g1, { online: false, ack: acked(g0, T0), pending: { key: key(g1), since: T0 } }));
    expect(v).toMatchObject({
      rank: 3,
      line1: 'Kein Netz. Im Spieltag steht noch 0:0',
      line2: '1 Tor wartet, geht automatisch raus',
      tone: 'alert',
      sentence: 'Wartet, kein Netz.',
      band: null,
      waiting: 1,
      short: '· 1 Tor wartet',
    });
    expect(v.marks).toEqual({ [g1.goals[0]!.id]: 'wartet' });
    expect(bandText(v)).toBeNull();
  });

  it('US3-S2 Plural: "2 Tore warten, gehen automatisch raus", einzeilig "· 2 Tore warten"', () => {
    const v = tickerView(base(g2, { online: false, ack: acked(g0, T0), pending: { key: key(g2), since: T0 } }));
    expect(v.line2).toBe('2 Tore warten, gehen automatisch raus');
    expect(v.short).toBe('· 2 Tore warten');
    expect(v.band).toBeNull();
  });

  it('US3-S4 Änderung ohne Tor bei n = 0: "Änderungen warten, …" und kein Band', () => {
    const paused = endSection(g1, T0 + sec(40));
    const v = tickerView(base(paused, { online: false, ack: acked(g1, T0), pending: { key: key(paused), since: T0 } }));
    expect(v.line2).toBe('Änderungen warten, gehen automatisch raus');
    expect(v.band).toBeNull();
    expect(v.short).toBe('· Änderungen warten');
  });

  it('US3-S3 alles zurückgenommen, nichts wartet: wieder der Rang des bestätigten Stands', () => {
    const ack = { ...acked(g0, T0), seenAt: T0 };
    expect(tickerView(base(g0, { online: false, ack, echoAt: T0 })).rank).toBe(7);
  });

  it('US3-S6 Rang 4 nach 30 s ohne Bestätigung bei Netz (Kante 29,9 / 30 s)', () => {
    const p = { ack: acked(g0, T0), pending: { key: key(g1), since: T0 } };
    expect(tickerView(base(g1, { ...p, now: T0 + 29_900 })).rank).toBe(5);
    const v = tickerView(base(g1, { ...p, now: T0 + 30_000 }));
    expect(v).toMatchObject({
      rank: 4,
      line1: 'Senden klappt gerade nicht. Im Spieltag steht noch 0:0',
      line2: '1 Tor wartet, geht automatisch raus',
      tone: 'alert',
      band: null,
      short: '· 1 Tor wartet',
      sentence: 'Senden klappt gerade nicht.',
    });
  });

  it('US3-S7 nie gesendet, ohne Netz: "Kein Netz. Dieses Spiel ist noch nicht im Spieltag"', () => {
    const v = tickerView(base(g1, { online: false }));
    expect(v.line1).toBe('Kein Netz. Dieses Spiel ist noch nicht im Spieltag');
    expect(v.line2).toBe('1 Tor wartet, geht automatisch raus');
    expect(tickerView(base(g1, { pending: { key: key(g1), since: T0 }, now: T0 + sec(30) })).line1).toBe(
      'Senden klappt gerade nicht. Dieses Spiel ist noch nicht im Spieltag',
    );
  });

  it('US3-S10 Trainer ohne Netz: dieselben Texte', () => {
    const v = tickerView(base(g1, { device: 'trainer', online: false, ack: acked(g0, T0) }));
    expect(v.line1).toBe('Kein Netz. Im Spieltag steht noch 0:0');
  });

  it('ohne Netz, aber alles gespeichert: kein Rang 3', () => {
    expect(tickerView(base(g1, { online: false, ack: acked(g1, T0) })).rank).toBe(6);
  });
});

describe('025 US4 FR-F29 bis FR-F31 tickerView: verworfen', () => {
  const g0 = running();
  const g1 = goal(g0, 'own', T0 + sec(20));
  const g2 = goal(g1, 'own', T0 + sec(60));
  const [a, b] = g2.goals.map((x) => x.id) as [string, string];

  it('US4-S1 Rang 2: "Deine Tore erscheinen nicht im Spieltag." / "Eltern-Tickern ist für E1 aus", Warnung', () => {
    const v = tickerView(base(g1, { config: 'off', sending: false, ack: acked(g1, T0), echoAt: T0 }));
    expect(v).toMatchObject({
      kind: 'status',
      rank: 2,
      line1: 'Deine Tore erscheinen nicht im Spieltag.',
      line2: 'Eltern-Tickern ist für E1 aus',
      tone: 'alert',
      band: 'off',
      sentence: 'Nicht im Spieltag.',
      settled: true,
      announce: 'assertive',
    });
    expect(bandText(v)).toEqual({ lead: 'Eltern-Tickern für E1 ist aus.', rest: ' Sprich einen Trainer an.' });
    expect(v.short).toBe('· Eltern-Tickern aus');
  });

  it('US4-S4 F5: Tore, die nicht im Spieltag stehen, tragen "nicht sichtbar"; gesehene behalten ihren Platz', () => {
    const ack = acked(g1, T0, { seenGoals: [a], seenAt: T0 });
    const v = tickerView(base(g2, { config: 'off', sending: false, ack }));
    expect(v.marks).toEqual({ [b]: 'nicht sichtbar' });
    expect(tickerView(base(g2, { config: 'off', sending: false })).marks).toEqual({
      [a]: 'nicht sichtbar',
      [b]: 'nicht sichtbar',
    });
  });

  it('US4-S6 R-04a: gemerktes "aus", Konfiguration unbekannt: Rang 3, weder "sichtbar" noch "verworfen"', () => {
    const v = tickerView(
      base(g2, { config: 'unknown', rememberedOff: true, sending: false, online: false, ack: acked(g1, T0) }),
    );
    expect(v.rank).toBe(3);
    expect(v.line1).toBe('Kein Netz. Im Spieltag steht noch 1:0');
    expect(v.marks).toEqual({ [b]: 'wartet' });
  });

  it('R-04a mit Netz: Konfiguration unbekannt ist kein "Kein Netz", sondern Warten (Rang 5, nach 30 s Rang 4)', () => {
    const p = { config: 'unknown' as const, rememberedOff: true, sending: false, ack: acked(g1, T0) };
    expect(tickerView(base(g2, { ...p, pending: { key: key(g2), since: T0 }, now: T0 + 1000 })).rank).toBe(5);
    expect(tickerView(base(g2, { ...p, pending: { key: key(g2), since: T0 }, now: T0 + 30_000 })).rank).toBe(4);
    // nichts offen und nichts gesendet: Rang 6 mit dem gespeicherten Stand
    expect(tickerView(base(g1, p)).rank).toBe(6);
  });

  it('wieder an (Konfiguration bekannt, sendet nicht von selbst): lokal mit Band', () => {
    expect(tickerView(base(g1, { rememberedOff: true, sending: false })).kind).toBe('local');
  });

  it('US4-S10 "aus" nur für eine andere Mannschaft: keine Wirkung', () => {
    expect(tickerView(base(g1, { config: 'allowed', ack: acked(g1, T0), echoAt: T0 })).rank).toBe(7);
  });

  it('ohne zugeordnete Mannschaft kein Rang 2', () => {
    expect(tickerView(base(g1, { config: 'off', team: null, sending: false })).kind).toBe('local');
  });
});

describe('025 US1 und US2 tickerView: lokal und abgelöst', () => {
  const g1 = goal(running(), 'own', T0 + sec(20));
  const id1 = g1.goals[0]!.id;

  it('lokal: Band, "nur hier", Satz "Nur auf diesem Handy."; bewusst lokal ohne Marke und Satz', () => {
    const v = tickerView(base(g1, { device: 'none', sending: false, team: null }));
    expect(v).toMatchObject({ kind: 'local', rank: null, sentence: 'Nur auf diesem Handy.', band: null });
    expect(v.marks).toEqual({ [id1]: 'nur hier' });
    const chosen = tickerView(base({ ...g1, live: false }, { device: 'trainer', sending: false }));
    expect(chosen).toMatchObject({ kind: 'localChosen', sentence: '', marks: {} });
  });

  it('US1-S12 Rang 1: "Nur noch lokal erfasst" / "<Wer> tickert jetzt <Mannschaft>"; nie gesendete Tore "nur hier"', () => {
    const g2 = goal(g1, 'own', T0 + sec(60));
    const handed = { ...g2, live: false as const, liveHandedOver: true as const };
    const v = tickerView(
      base(handed, {
        sending: false,
        handedOver: true,
        handedBy: { name: 'Anna', trainer: false },
        ack: acked(g1, T0),
      }),
    );
    expect(v).toMatchObject({
      kind: 'status',
      rank: 1,
      line1: 'Nur noch lokal erfasst',
      line2: 'Anna tickert jetzt E1',
      tone: 'alert',
      sentence: 'Nur auf diesem Handy.',
    });
    expect(v.marks).toEqual({ [g2.goals[1]!.id]: 'nur hier' });
    const anon = tickerView(base(handed, { sending: false, handedOver: true, team: null }));
    expect(anon.line2).toBe('Ein anderes Handy tickert jetzt Feuerbach');
    expect(Object.keys(anon.marks)).toHaveLength(2);
  });
});
