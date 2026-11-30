import { describe, expect, it } from 'vitest';
import type { LiveGameSnapshot, LiveGoal, LiveShootout } from '../../src/domain/live-snapshot';
import { tafelLineText, tafelOf, tafelTicker, torliste, type TafelContext } from '../../src/domain/tafel';
import type { ClockEventType } from '../../src/domain/types';

/** Sa, 07.11.2026, 12:00 Uhr in Stuttgart. */
const T0 = Date.UTC(2026, 10, 7, 11, 0, 0);
const TZ = 'Europe/Berlin';
const min = (n: number): number => n * 60_000;
const sec = (n: number): number => n * 1000;

type Clock = [ClockEventType, number, number][];

function snap(p: Partial<LiveGameSnapshot> = {}): LiveGameSnapshot {
  return {
    v: 1,
    kind: 'game',
    state: 'live',
    gameId: 'g1',
    team: 'E2',
    sentAt: T0,
    h: 0,
    createdAt: T0 - min(10),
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

/** Anpfiff vor `ago` Minuten im ersten Abschnitt. */
const firstHalf = (ago: number): Clock => [['kickoff', T0 - min(ago), 1]];
/** Zweiter Abschnitt läuft seit `ago` Minuten (erster Abschnitt 25 Minuten). */
const secondHalf = (ago: number): Clock => [
  ['kickoff', T0 - min(ago + 30), 1],
  ['sectionEnd', T0 - min(ago + 5), 1],
  ['kickoff', T0 - min(ago), 2],
];

function ctx(p: Partial<TafelContext> = {}): TafelContext {
  return { at: T0, serverNow: T0, own: false, timeZone: TZ, ...p };
}

const tafel = (s: LiveGameSnapshot, c: Partial<TafelContext> = {}) => tafelOf(s, ctx(c));

describe('026 FR-W06 Phase der Tafel (F7)', () => {
  it('zeigt "2. Halbzeit · 14\'" bei zwei Abschnitten', () => {
    // Die Minute zählt fortlaufend über die Abschnitte: 10 + 4.
    const t = tafel(snap({ schema: { sections: 2, sectionMinutes: 10 }, clock: secondHalf(3) }));
    expect(t.phase).toBe("2. Halbzeit · 14'");
    expect(t.running).toBe(true);
    expect(t.ended).toBe(false);
  });

  it('zeigt "1. Halbzeit · 6\'" im ersten Abschnitt', () => {
    expect(tafel(snap({ clock: firstHalf(5) })).phase).toBe("1. Halbzeit · 6'");
  });

  it('zeigt "<n>. Abschnitt" bei drei Abschnitten und bei einem Abschnitt', () => {
    expect(tafel(snap({ schema: { sections: 3, sectionMinutes: 15 }, clock: firstHalf(5) })).phase).toBe(
      "1. Abschnitt · 6'",
    );
    expect(tafel(snap({ schema: { sections: 1, sectionMinutes: 40 }, clock: firstHalf(5) })).phase).toBe(
      "1. Abschnitt · 6'",
    );
  });

  it('zeigt die Nachspielzeit-Minute', () => {
    expect(tafel(snap({ clock: firstHalf(27) })).phase).toBe("1. Halbzeit · 25+3'");
  });

  it('zeigt "Halbzeit" zwischen zwei Abschnitten und "Pause" sonst', () => {
    const half: Clock = [
      ['kickoff', T0 - min(30), 1],
      ['sectionEnd', T0 - min(5), 1],
    ];
    expect(tafel(snap({ clock: half })).phase).toBe('Halbzeit');
    const three: Clock = [
      ['kickoff', T0 - min(30), 1],
      ['sectionEnd', T0 - min(5), 1],
    ];
    expect(tafel(snap({ schema: { sections: 3, sectionMinutes: 15 }, clock: three })).phase).toBe('Pause');
  });

  it('zeigt "Verlängerung" vor und "Verlängerung · 96\'" in der Verlängerung', () => {
    const schema = { sections: 2, sectionMinutes: 25, extraMinutes: 5 };
    const before: Clock = [
      ['kickoff', T0 - min(60), 1],
      ['sectionEnd', T0 - min(35), 1],
      ['kickoff', T0 - min(30), 2],
      ['sectionEnd', T0 - min(5), 2],
      ['extraTime', T0 - min(4), 2],
    ];
    expect(tafel(snap({ schema, clock: before })).phase).toBe('Verlängerung');
    const during: Clock = [...before, ['kickoff', T0 - min(1), 3]];
    expect(tafel(snap({ schema, clock: during })).phase).toBe("Verlängerung · 52'");
  });

  it('zeigt "Elfmeterschießen" bis das Schießen beendet ist', () => {
    const clock: Clock = [...secondHalf(26), ['fullTime', T0 - min(1), 2]];
    const t = tafel(snap({ clock, shootout: { first: 'own', shots: [], done: false } }));
    expect(t.phase).toBe('Elfmeterschießen');
    expect(t.running).toBe(true);
    expect(t.ended).toBe(false);
    expect(t.mark).toEqual({ kind: 'live' });
  });

  it('zeigt "Uhr angehalten" statt der Minute', () => {
    const clock: Clock = [...firstHalf(8), ['pause', T0 - min(2), 1]];
    const t = tafel(snap({ clock }));
    expect(t.phase).toBe('Uhr angehalten');
    expect(t.running).toBe(true);
    expect(t.freshness).toEqual({ kind: 'fresh' });
  });

  it('rechnet die Minute über die Serverzeit der Meldung (R-L4)', () => {
    // Jetzt auf der Uhr des Lead-Handys = serverNow + (sentAt - at) = T0 + 4 Min; Anpfiff T0 - 5 Min: 9 Min gespielt.
    const s = snap({ clock: firstHalf(5), sentAt: T0 + min(1) });
    expect(tafelOf(s, ctx({ at: T0 - min(2), serverNow: T0 + min(1) })).phase).toBe("1. Halbzeit · 10'");
  });
});

describe('026 FR-W06 FR-W17 Marke', () => {
  it('zeigt "Live" bei laufendem Spiel', () => {
    expect(tafel(snap({ clock: firstHalf(5) })).mark).toEqual({ kind: 'live' });
  });

  it('zeigt "Ende", "Ende n. V." und "Ende i. E." und keine Phase', () => {
    const schema = { sections: 2, sectionMinutes: 25, extraMinutes: 5 };
    const normal: Clock = [...secondHalf(26), ['fullTime', T0 - min(1), 2]];
    const t = tafel(snap({ clock: normal }));
    expect(t.mark).toEqual({ kind: 'end', text: 'Ende' });
    expect(t.phase).toBeNull();
    expect(t.ended).toBe(true);
    expect(t.running).toBe(false);
    const extra: Clock = [
      ['kickoff', T0 - min(60), 1],
      ['sectionEnd', T0 - min(35), 1],
      ['kickoff', T0 - min(30), 2],
      ['sectionEnd', T0 - min(5), 2],
      ['extraTime', T0 - min(4), 2],
      ['kickoff', T0 - min(3), 3],
      ['sectionEnd', T0 - min(2), 3],
      ['kickoff', T0 - min(1), 4],
      ['fullTime', T0, 4],
    ];
    expect(tafel(snap({ schema, clock: extra })).mark).toEqual({ kind: 'end', text: 'Ende n. V.' });
    const shootout: LiveShootout = { first: 'own', shots: [], done: true };
    expect(tafel(snap({ clock: normal, shootout })).mark).toEqual({ kind: 'end', text: 'Ende i. E.' });
  });

  it('zeigt "Beginnt 12:10 · in 10 Min" bei 10 Minuten bis zum Anpfiff (unter 60 Minuten)', () => {
    const t = tafel(snap(), { plannedAt: T0 + min(10) });
    expect(t.mark).toEqual({ kind: 'begins', text: 'Beginnt 12:10 · in 10 Min' });
  });

  it('zeigt "Beginnt 13:00" bei genau 60 Minuten und "Beginnt 12:59 · in 59 Min" bei 59 Minuten', () => {
    expect(tafel(snap(), { plannedAt: T0 + min(60) }).mark).toEqual({ kind: 'begins', text: 'Beginnt 13:00' });
    expect(tafel(snap(), { plannedAt: T0 + min(59) }).mark).toEqual({
      kind: 'begins',
      text: 'Beginnt 12:59 · in 59 Min',
    });
  });

  it('zeigt "Anstoß vor 5 Min" nach erreichtem Anstoß (FR-W14), in der ersten Minute "Beginnt 12:00"', () => {
    expect(tafel(snap(), { plannedAt: T0 - min(5) }).mark).toEqual({ kind: 'begins', text: 'Anstoß vor 5 Min' });
    expect(tafel(snap(), { plannedAt: T0 - min(1) - sec(30) }).mark).toEqual({
      kind: 'begins',
      text: 'Anstoß vor 1 Min',
    });
    expect(tafel(snap(), { plannedAt: T0 }).mark).toEqual({ kind: 'begins', text: 'Beginnt 12:00' });
    expect(tafel(snap(), { plannedAt: T0 - sec(30) }).mark).toEqual({ kind: 'begins', text: 'Beginnt 11:59' });
  });

  it('zeigt bei 59 Min 30 s "Beginnt 12:59" ohne Minutenangabe (aufgerundet wären es 60)', () => {
    expect(tafel(snap(), { plannedAt: T0 + min(59) + sec(30) }).mark).toEqual({
      kind: 'begins',
      text: 'Beginnt 12:59',
    });
  });

  it('zeigt bei 30 s bis zum Anpfiff "Beginnt 12:00 · in 1 Min" (angefangene Minute)', () => {
    expect(tafel(snap(), { plannedAt: T0 + sec(30) }).mark).toEqual({
      kind: 'begins',
      text: 'Beginnt 12:00 · in 1 Min',
    });
  });

  it('zeigt "Noch nicht angepfiffen" ohne Planzeit', () => {
    expect(tafel(snap()).mark).toEqual({ kind: 'begins', text: 'Noch nicht angepfiffen' });
    expect(tafel(snap(), { plannedAt: null }).mark).toEqual({ kind: 'begins', text: 'Noch nicht angepfiffen' });
  });

  it('nutzt ohne Zeitzone die der Umgebung', () => {
    const t = tafelOf(snap(), { at: T0, serverNow: T0, own: false, plannedAt: T0 + min(90) });
    expect(t.mark.kind).toBe('begins');
  });

  it('vor dem Anpfiff: Stand null, keine Phase, kein "Zuletzt", keine Aktualität', () => {
    const t = tafel(snap({ goals: [goal('own', 3)] }), { plannedAt: T0 + min(5) });
    expect(t.score).toBeNull();
    expect(t.phase).toBeNull();
    expect(t.last).toBeNull();
    expect(t.freshness).toBeNull();
    expect(t.running).toBe(false);
    expect(t.ended).toBe(false);
  });
});

describe('026 FR-W06 Stand und Mannschaften', () => {
  it('zeigt den Stand Heim:Gast bei Heimspiel', () => {
    const t = tafel(snap({ clock: firstHalf(5), goals: [goal('own', 1), goal('own', 3), goal('opp', 4)] }));
    expect(t.score).toBe('2:1');
    expect(t.home).toEqual({ name: 'Feuerbach E2', color: 'rot' });
    expect(t.away).toEqual({ name: 'TSV Musterstadt', color: 'schwarz' });
  });

  it('zeigt den Stand Heim:Gast bei Auswärtsspiel mit der Heimmannschaft zuerst', () => {
    const t = tafel(
      snap({ venue: 'away', clock: firstHalf(5), goals: [goal('own', 1), goal('opp', 2), goal('opp', 4)] }),
    );
    expect(t.score).toBe('2:1');
    expect(t.home).toEqual({ name: 'TSV Musterstadt', color: 'schwarz' });
    expect(t.away).toEqual({ name: 'Feuerbach E2', color: 'rot' });
  });

  it('reicht Kürzel, Spiel, Tore und Meldezeit weiter', () => {
    const s = snap({ clock: firstHalf(5), goals: [goal('own', 1)] });
    const t = tafel(s, { at: T0 - sec(20) });
    expect(t.team).toBe('E2');
    expect(t.gameId).toBe('g1');
    expect(t.updatedAt).toBe(T0 - sec(20));
    expect(t.goals).toHaveLength(1);
    expect(t.goals[0]?.side).toBe('own');
  });
});

describe('026 FR-W06 Spiel vom Vortag ohne Schlusspfiff (Spec 006 FR-L16, Edge Case Mitternacht)', () => {
  /** Anpfiff Fr, 06.11.2026 um 23:30 Uhr; Meldung kurz danach; jetzt Sa 12:00 Uhr. */
  const kickoff = Date.UTC(2026, 10, 6, 22, 30, 0);
  const yesterday = (p: Partial<LiveGameSnapshot> = {}): LiveGameSnapshot =>
    snap({ sentAt: kickoff + min(5), createdAt: kickoff - min(10), clock: [['kickoff', kickoff, 1]], ...p });

  it('zeigt "Ende" statt "Live", keine Phase und keine Aktualität', () => {
    const t = tafel(yesterday({ goals: [goal('own', 3, { who: 'Max' })], by: 'Paul' }), { at: kickoff + min(5) });
    expect(t.mark).toEqual({ kind: 'end', text: 'Ende' });
    expect(t.phase).toBeNull();
    expect(t.freshness).toBeNull();
    expect(t.running).toBe(false);
    expect(t.ended).toBe(true);
    expect(t.score).toBe('1:0');
    expect(t.last).toBe("Tor Max (3')");
    expect(t.ticker).toEqual({ before: 'Getickert von ', tag: 'Paul', after: '' });
  });

  it('zeigt auch ein Elfmeterschießen vom Vortag als "Ende i. E."', () => {
    const shootout: LiveShootout = { first: 'own', shots: [], done: false };
    const clock: Clock = [
      ['kickoff', kickoff, 1],
      ['fullTime', kickoff + min(50), 2],
    ];
    expect(tafel(yesterday({ clock, shootout, sentAt: kickoff + min(5) }), { at: kickoff + min(5) }).mark).toEqual({
      kind: 'end',
      text: 'Ende i. E.',
    });
  });

  it('lässt ein Spiel von heute laufen, auch wenn es nach Mitternacht läuft', () => {
    // Anpfiff 00:05 Uhr (Ortszeit) am Samstag, jetzt 00:10 Uhr: gleicher Tag, das Spiel läuft.
    const late = Date.UTC(2026, 10, 6, 23, 5, 0);
    const s = snap({ sentAt: late, clock: [['kickoff', late, 1]] });
    const t = tafelOf(s, { at: late, serverNow: late + min(5), own: false, timeZone: TZ });
    expect(t.running).toBe(true);
    expect(t.mark).toEqual({ kind: 'live' });
  });

  it('nutzt ohne Zeitzone die der Umgebung', () => {
    const t = tafelOf(yesterday(), { at: kickoff + min(5), serverNow: T0, own: false });
    expect(t.ended).toBe(true);
  });
});

describe('026 FR-W10 eigenes Handy ohne Aktualität', () => {
  it('hat bei `own` nie eine Aktualität, auch nach langer Stille', () => {
    const t = tafel(snap({ clock: firstHalf(20) }), { own: true, at: T0 - min(7) });
    expect(t.freshness).toBeNull();
    expect(t.running).toBe(true);
    expect(t.ticker?.tag).toBe('Du');
  });
});

describe('026 FR-W09 "Zuletzt" (F18)', () => {
  const live = (goals: LiveGoal[], extra: Partial<LiveGameSnapshot> = {}): string | null =>
    tafel(snap({ clock: secondHalf(13), goals, ...extra })).last;

  it('nennt das neueste Tor mit Torschütze und Vorlage', () => {
    expect(live([goal('opp', 3), goal('own', 12, { who: 'Max', assist: 'Ben' })])).toBe("Tor Max (12'), Vorlage Ben");
  });

  it('lässt die Vorlage weg, wenn es keine gibt', () => {
    expect(live([goal('own', 12, { who: 'Max' })])).toBe("Tor Max (12')");
  });

  it('nennt ohne Torschütze die eigene Mannschaft', () => {
    expect(live([goal('own', 12)])).toBe("Tor Feuerbach E2 (12')");
  });

  it('nennt bei Gegentoren den Mannschaftsnamen ohne Freitext des Gegners', () => {
    expect(live([goal('opp', 9)])).toBe("Tor TSV Musterstadt (9')");
    expect(live([goal('opp', 9, { who: 'Nummer 7' })])).toBe("Tor TSV Musterstadt (9')");
  });

  it('nennt Elfmeter, Eigentor und Tor vor Tickerbeginn', () => {
    expect(live([goal('own', 12, { who: 'Max', penalty: true })])).toBe("Tor Max (12', Elfmeter)");
    expect(live([goal('own', 12, { ownGoal: true })])).toBe("Eigentor (12')");
    expect(live([goal('own', 0, { who: 'Max', pre: true })])).toBe('Tor Max (vor Tickerbeginn)');
    expect(live([goal('own', 0, { who: 'Max', pre: true, penalty: true })])).toBe(
      'Tor Max (vor Tickerbeginn, Elfmeter)',
    );
  });

  it('nennt die Nachspielzeit', () => {
    expect(live([goal('own', 25, { who: 'Max', stoppage: 2 })])).toBe("Tor Max (25+2')");
  });

  it('hat ohne Tore keine Zeile', () => {
    expect(live([])).toBeNull();
  });

  it('nimmt das neueste Tor, nicht das zuletzt eingegebene (Korrektur nachgetragen)', () => {
    // Zuletzt eingegeben: ein Tor aus der 3. Minute; das neueste ist das aus der 12. Minute.
    expect(live([goal('own', 12, { who: 'Max' }), goal('own', 3, { who: 'Ben' })])).toBe("Tor Max (12')");
  });

  it('wählt nach Abschnitt, Minute und Nachspielzeit', () => {
    const first = goal('own', 25, { who: 'Max', stoppage: 3, section: 1 });
    const second = goal('own', 25, { who: 'Ben', stoppage: 1, section: 1 });
    expect(live([second, first])).toBe("Tor Max (25+3')");
    expect(live([first, second])).toBe("Tor Max (25+3')");
    const nextSection = goal('opp', 26, { section: 2 });
    expect(live([nextSection, first])).toBe("Tor TSV Musterstadt (26')");
    // Gleicher Abschnitt, Nachspielzeit gegen reguläre Minute.
    expect(live([goal('own', 25, { who: 'Max', stoppage: 1 }), goal('own', 25, { who: 'Ben' })])).toBe(
      "Tor Max (25+1')",
    );
    expect(live([goal('own', 25, { who: 'Ben' }), goal('own', 25, { who: 'Max', stoppage: 1 })])).toBe(
      "Tor Max (25+1')",
    );
  });

  it('nimmt bei gleichem Zeitpunkt das später eingegebene Tor', () => {
    expect(live([goal('own', 12, { who: 'Max' }), goal('own', 12, { who: 'Ben' })])).toBe("Tor Ben (12')");
  });

  it('zählt Tore vor Tickerbeginn nur, wenn es kein Tor im Spiel gibt', () => {
    const pre = goal('own', 0, { who: 'Max', pre: true });
    expect(live([goal('own', 5, { who: 'Ben' }), pre])).toBe("Tor Ben (5')");
    expect(live([pre, goal('own', 5, { who: 'Ben' })])).toBe("Tor Ben (5')");
    expect(live([pre, goal('opp', 0, { pre: true })])).toBe('Tor TSV Musterstadt (vor Tickerbeginn)');
  });

  it('bleibt nach dem Ende erhalten', () => {
    const clock: Clock = [...secondHalf(26), ['fullTime', T0 - min(1), 2]];
    expect(tafel(snap({ clock, goals: [goal('own', 12, { who: 'Max' })] })).last).toBe("Tor Max (12')");
  });
});

describe('026 FR-W10 Zeile "<Name> tickert" (F8)', () => {
  const at = { own: false, ended: false };

  it('zeigt "<Name> tickert" mit hervorgehobenem Namen', () => {
    expect(tafelTicker({ name: 'Paul', trainer: false }, at)).toEqual({ before: '', tag: 'Paul', after: ' tickert' });
  });

  it('zeigt "Trainer <Name> tickert" und "Trainer tickert" ohne Namen', () => {
    expect(tafelTicker({ name: 'Jonas', trainer: true }, at)).toEqual({
      before: '',
      tag: 'Trainer Jonas',
      after: ' tickert',
    });
    expect(tafelTicker({ name: null, trainer: true }, at)).toEqual({ before: '', tag: 'Trainer', after: ' tickert' });
  });

  it('zeigt auf dem eigenen Handy "Du tickerst"', () => {
    expect(tafelTicker({ name: 'Paul', trainer: false }, { own: true, ended: false })).toEqual({
      before: '',
      tag: 'Du',
      after: ' tickerst',
    });
    expect(tafelTicker(null, { own: true, ended: false })).toEqual({ before: '', tag: 'Du', after: ' tickerst' });
  });

  it('zeigt nach dem Ende "Getickert von <Name>"', () => {
    const ended = { own: false, ended: true };
    expect(tafelTicker({ name: 'Paul', trainer: false }, ended)).toEqual({
      before: 'Getickert von ',
      tag: 'Paul',
      after: '',
    });
    expect(tafelTicker({ name: 'Jonas', trainer: true }, ended)).toEqual({
      before: 'Getickert von ',
      tag: 'Trainer Jonas',
      after: '',
    });
    expect(tafelTicker({ name: 'Paul', trainer: false }, { own: true, ended: true })).toEqual({
      before: 'Getickert von ',
      tag: 'dir',
      after: '',
    });
  });

  it('hat ohne Angabe keine Zeile', () => {
    expect(tafelTicker(null, at)).toBeNull();
    expect(tafelTicker({ name: null, trainer: false }, at)).toBeNull();
  });

  it('tafelOf liest den Tickernden aus dem Stand', () => {
    expect(tafel(snap({ clock: firstHalf(5), by: 'Paul' })).ticker).toEqual({
      before: '',
      tag: 'Paul',
      after: ' tickert',
    });
    expect(tafel(snap({ clock: firstHalf(5), by: 'Jonas', tr: 1 })).ticker?.tag).toBe('Trainer Jonas');
    expect(tafel(snap({ clock: firstHalf(5), tr: 1 })).ticker?.tag).toBe('Trainer');
    expect(tafel(snap({ clock: firstHalf(5) })).ticker).toBeNull();
    expect(tafel(snap({ clock: firstHalf(5), by: 'Paul' }), { own: true }).ticker?.tag).toBe('Du');
    const done: Clock = [...secondHalf(26), ['fullTime', T0 - min(1), 2]];
    expect(tafel(snap({ clock: done, by: 'Paul' })).ticker).toEqual({
      before: 'Getickert von ',
      tag: 'Paul',
      after: '',
    });
  });

  it('zeigt vor dem Anpfiff "<Name> tickert", wenn das Spiel angelegt ist', () => {
    expect(tafel(snap({ by: 'Paul' })).ticker).toEqual({ before: '', tag: 'Paul', after: ' tickert' });
  });
});

describe('026 FR-W10 Aktualität (Spec 020 FR-E30 bis FR-E32)', () => {
  const fresh = (silent: number, p: Partial<LiveGameSnapshot> = {}) =>
    tafel(snap({ clock: firstHalf(20), ...p }), { at: T0 - silent, serverNow: T0 }).freshness;

  it('ist frisch unter 60 Sekunden', () => {
    expect(fresh(sec(20))).toEqual({ kind: 'fresh' });
    expect(fresh(sec(59))).toEqual({ kind: 'fresh' });
  });

  it('zeigt das Alter ab 60 Sekunden bis unter 5 Minuten', () => {
    expect(fresh(sec(60))).toEqual({ kind: 'age', minutes: 1 });
    expect(fresh(min(3))).toEqual({ kind: 'age', minutes: 3 });
    expect(fresh(min(5) - 1)).toEqual({ kind: 'age', minutes: 4 });
  });

  it('warnt ab 5 Minuten', () => {
    expect(fresh(min(5))).toEqual({ kind: 'silent', minutes: 5 });
    expect(fresh(min(7))).toEqual({ kind: 'silent', minutes: 7 });
  });

  it('hat keine Aktualität in Halbzeit und Pause', () => {
    const half: Clock = [
      ['kickoff', T0 - min(30), 1],
      ['sectionEnd', T0 - min(5), 1],
    ];
    expect(fresh(min(7), { clock: half })).toBeNull();
  });

  it('hat keine Aktualität nach dem Ende und vor dem Anpfiff', () => {
    expect(fresh(min(7), { clock: [...secondHalf(26), ['fullTime', T0 - min(1), 2]] })).toBeNull();
    expect(fresh(min(7), { clock: [] })).toBeNull();
  });

  it('hat bei angehaltener Uhr eine Aktualität', () => {
    expect(fresh(min(7), { clock: [...firstHalf(20), ['pause', T0 - min(10), 1]] })).toEqual({
      kind: 'silent',
      minutes: 7,
    });
  });
});

describe('026 FR-W10 tafelLineText (F9)', () => {
  const paul = { before: '', tag: 'Paul', after: ' tickert' };

  it('hängt das Alter hinter "·" an', () => {
    expect(tafelLineText(paul, { kind: 'fresh' })).toEqual({
      before: '',
      tag: 'Paul',
      after: ' tickert · gerade aktualisiert',
    });
    expect(tafelLineText(paul, { kind: 'age', minutes: 3 })?.after).toBe(' tickert · vor 3 Min aktualisiert');
  });

  it('hängt die Warnung ab 5 Minuten an', () => {
    expect(tafelLineText(paul, { kind: 'silent', minutes: 7 })?.after).toBe(
      ' tickert · Seit 7 Min keine Meldung vom Spielfeld',
    );
  });

  it('lässt ohne Aktualität nur die Tickerzeile stehen', () => {
    expect(tafelLineText(paul, null)).toEqual(paul);
    const ended = { before: 'Getickert von ', tag: 'Paul', after: '' };
    expect(tafelLineText(ended, null)).toEqual(ended);
  });

  it('zeigt ohne Tickernden nur den Teil nach "·"', () => {
    expect(tafelLineText(null, { kind: 'fresh' })).toEqual({ before: '', tag: '', after: 'gerade aktualisiert' });
    expect(tafelLineText(null, { kind: 'age', minutes: 2 })).toEqual({
      before: '',
      tag: '',
      after: 'vor 2 Min aktualisiert',
    });
  });

  it('hat ohne beides keine Zeile', () => {
    expect(tafelLineText(null, null)).toBeNull();
  });
});

describe('026 US2 Torliste der Spielseite', () => {
  const tore = (s: LiveGameSnapshot) => torliste(s).rows;

  it('026 US2-S2 neueste zuerst mit Trenner "Halbzeit 1:0" und festen Feldern', () => {
    const s = snap({
      clock: secondHalf(3),
      goals: [
        goal('own', 4, { who: 'Tom', assist: 'Leo' }),
        goal('opp', 9, { section: 2 }),
        goal('own', 12, { section: 2, who: 'Max', assist: 'Ben' }),
      ],
    });
    expect(tore(s)).toEqual([
      { kind: 'tor', minute: "12'", who: 'Max', detail: 'Vorlage Ben', score: '2:1', side: 'own' },
      { kind: 'tor', minute: "9'", who: 'TSV Musterstadt', detail: null, score: '1:1', side: 'opp' },
      { kind: 'trenner', text: 'Halbzeit 1:0' },
      { kind: 'tor', minute: "4'", who: 'Tom', detail: 'Vorlage Leo', score: '1:0', side: 'own' },
    ]);
    expect(torliste(s).shootout).toBeNull();
  });

  it('026 US2-S2 Stand Heim:Gast bei einem Auswärtsspiel', () => {
    const s = snap({ venue: 'away', clock: firstHalf(10), goals: [goal('own', 4, { who: 'Tom' })] });
    expect(tore(s)).toEqual([{ kind: 'tor', minute: "4'", who: 'Tom', detail: null, score: '0:1', side: 'own' }]);
  });

  it('026 US2-S3 Gegner mit Namen, Eigentor, Elfmeter, vor Tickerbeginn, ohne Torschütze', () => {
    const s = snap({
      clock: firstHalf(20),
      goals: [
        goal('own', 0, { who: 'Leo', pre: true }),
        goal('opp', 3, { who: 'Nr. 7' }),
        goal('own', 5, { ownGoal: true }),
        goal('own', 8, { who: 'Max', penalty: true }),
        goal('own', 11),
      ],
    });
    expect(tore(s).map((r) => (r.kind === 'tor' ? [r.minute, r.who, r.detail] : r.text))).toEqual([
      ["11'", 'Feuerbach E2', null],
      ["8'", 'Max (Elfmeter)', null],
      ["5'", 'Eigentor', null],
      ["3'", 'Nr. 7 (Gegner)', null],
      ['–', 'Leo', 'vor Tickerbeginn'],
    ]);
  });

  it('026 US2-S3 Elfmeterschießen unter der Liste (Heim:Gast)', () => {
    const shootout: LiveShootout = {
      first: 'own',
      done: true,
      shots: [
        ['own', true, null],
        ['opp', false, null],
        ['own', true, null],
      ],
    };
    expect(torliste(snap({ venue: 'away', shootout })).shootout).toBe('Elfmeterschießen 0:2');
    expect(torliste(snap({ shootout })).shootout).toBe('Elfmeterschießen 2:0');
  });

  it('026 US2-S4 kein Trenner in der ersten Halbzeit, "Abschnitt <n>" bei mehr Abschnitten', () => {
    expect(tore(snap({ clock: firstHalf(5), goals: [goal('own', 3)] }))).toHaveLength(1);
    const three = snap({
      schema: { sections: 3, sectionMinutes: 10 },
      clock: [
        ['kickoff', T0 - min(40), 1],
        ['sectionEnd', T0 - min(30), 1],
        ['kickoff', T0 - min(28), 2],
        ['sectionEnd', T0 - min(18), 2],
        ['kickoff', T0 - min(16), 3],
        ['sectionEnd', T0 - min(6), 3],
      ],
      goals: [goal('own', 2), goal('own', 12, { section: 2 }), goal('opp', 15, { section: 2 })],
    });
    expect(tore(three).map((r) => (r.kind === 'tor' ? r.minute : r.text))).toEqual([
      'Abschnitt 2 2:1',
      "15'",
      "12'",
      'Abschnitt 1 1:0',
      "2'",
    ]);
  });

  it('026 US2-S5 ohne Tore eine leere Liste, auch in der Halbzeit', () => {
    expect(torliste(snap()).rows).toEqual([]);
    expect(torliste(snap({ clock: secondHalf(0).slice(0, 2) })).rows).toEqual([]);
  });
});
