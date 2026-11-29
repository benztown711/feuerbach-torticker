import { describe, expect, it } from 'vitest';
import type { LiveGameSnapshot, LiveGoal, LiveShootout } from '../../src/domain/live-snapshot';
import { tafelLineText, tafelOf, tafelTicker, type TafelContext } from '../../src/domain/tafel';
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

  it('zeigt "Beginnt 12:30 · in 10 Min" bei weniger als 60 Minuten bis zum Anpfiff', () => {
    const t = tafel(snap(), { plannedAt: T0 + min(10) });
    expect(t.mark).toEqual({ kind: 'begins', text: 'Beginnt 12:10 · in 10 Min' });
  });

  it('zeigt "Beginnt 12:30" ab 60 Minuten und nach erreichtem Anstoß', () => {
    expect(tafel(snap(), { plannedAt: T0 + min(60) }).mark).toEqual({ kind: 'begins', text: 'Beginnt 13:00' });
    expect(tafel(snap(), { plannedAt: T0 + min(59) }).mark).toEqual({
      kind: 'begins',
      text: 'Beginnt 12:59 · in 59 Min',
    });
    expect(tafel(snap(), { plannedAt: T0 - min(5) }).mark).toEqual({ kind: 'begins', text: 'Beginnt 11:55' });
    expect(tafel(snap(), { plannedAt: T0 }).mark).toEqual({ kind: 'begins', text: 'Beginnt 12:00' });
  });

  it('zeigt bei 59 Min 30 s keine Minutenangabe (aufgerundet wären es 60)', () => {
    expect(tafel(snap(), { plannedAt: T0 + min(59) + sec(30) }).mark).toEqual({
      kind: 'begins',
      text: 'Beginnt 12:59',
    });
  });

  it('rundet angefangene Minuten auf', () => {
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
