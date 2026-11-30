import { describe, expect, it } from 'vitest';
import {
  OTHER_PHONE,
  cardSubtitle,
  cardTitle,
  handedOverHint,
  keepsWith,
  newGameRunning,
  planAfter,
  plain,
  startSentence,
  watchDescription,
  type Part,
} from '../../src/domain/takeover-text';

const tags = (parts: Part[]): string[] =>
  parts.filter((p): p is { tag: string } => typeof p !== 'string').map((p) => p.tag);

/** Alle Wortlaute der Tabelle FR-F35, mit und ohne Namen. */
const all = (): string[] => [
  plain(startSentence('Paul')),
  plain(startSentence('Trainer Jonas')),
  plain(startSentence('Trainer')),
  plain(startSentence(null)),
  plain(cardTitle('Paul', "1:0, 12'", null)),
  plain(cardTitle(null, "1:0, 12'", null)),
  plain(cardTitle('Paul', "1:0, 12'", 7)),
  plain(cardTitle(null, "1:0, 12'", 7)),
  plain(cardSubtitle('Paul', 'Anna', 'E2')),
  plain(cardSubtitle(null, 'Anna', 'E2')),
  plain(newGameRunning('Paul', 'E2')),
  plain(newGameRunning(null, 'E2')),
  plain(keepsWith('Paul')),
  plain(keepsWith(null)),
  plain(planAfter('Paul')),
  plain(planAfter(null)),
  plain(handedOverHint('Anna', 'E2')),
  plain(handedOverHint('Trainer Jonas', 'E2')),
  plain(handedOverHint(null, 'E2')),
  plain(watchDescription('Paul', 'Trainer Jonas', null)),
  plain(watchDescription('Trainer Kai', 'Trainer', null)),
  plain(watchDescription(null, 'Trainer Jonas', null)),
  plain(watchDescription('Paul', 'Trainer Jonas', 7)),
  plain(watchDescription(null, 'Trainer Jonas', 7)),
];

describe('025 US6 FR-F35 Zeile 1: Start-Rückfrage', () => {
  it('US6-S1 mit Name, der Name ist hervorgehoben', () => {
    const p = startSentence('Paul');
    expect(plain(p)).toBe('Paul erfasst nur noch für sich.');
    expect(tags(p)).toEqual(['Paul']);
  });

  it('US6-S2 Trainer mit und ohne hinterlegten Namen', () => {
    expect(plain(startSentence('Trainer Jonas'))).toBe('Trainer Jonas erfasst nur noch für sich.');
    expect(plain(startSentence('Trainer'))).toBe('Trainer erfasst nur noch für sich.');
  });

  it('US6-S3 ohne Namen: "Ein anderes Handy", nicht hervorgehoben', () => {
    const p = startSentence(null);
    expect(plain(p)).toBe('Ein anderes Handy erfasst nur noch für sich.');
    expect(tags(p)).toEqual([]);
    expect(OTHER_PHONE).toBe('Ein anderes Handy');
  });
});

describe('025 US6 FR-F35 Zeile 2: Rückfrage auf der Karte (bis 026)', () => {
  it('mit Name: Titel mit Stand, Untertitel mit "Bei Paul steht danach …"', () => {
    expect(plain(cardTitle('Paul', "1:0, 12'", null))).toBe("Paul tickert bereits (1:0, 12'). Übernehmen?");
    expect(plain(cardSubtitle('Paul', 'Anna', 'E2'))).toBe(
      'Bei Paul steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.',
    );
    expect(tags(cardTitle('Paul', "1:0, 12'", null))).toEqual(['Paul']);
    expect(tags(cardSubtitle('Paul', 'Anna', 'E2'))).toEqual(['Paul']);
  });

  it('nach 5 Minuten ohne Meldung: "Von Paul kommt seit 7 Min nichts."', () => {
    expect(plain(cardTitle('Paul', "1:0, 12'", 7))).toBe('Von Paul kommt seit 7 Min nichts. Übernehmen?');
    expect(plain(cardTitle('Trainer Jonas', "1:0, 12'", 5))).toBe(
      'Von Trainer Jonas kommt seit 5 Min nichts. Übernehmen?',
    );
  });

  it('ohne Name: "Ein anderes Handy …", "Dort steht danach …", "Von einem anderen Handy …"', () => {
    expect(plain(cardTitle(null, "1:0, 12'", null))).toBe("Ein anderes Handy tickert bereits (1:0, 12'). Übernehmen?");
    expect(plain(cardTitle(null, "1:0, 12'", 7))).toBe('Von einem anderen Handy kommt seit 7 Min nichts. Übernehmen?');
    expect(plain(cardSubtitle(null, 'Anna', 'E2'))).toBe(
      'Dort steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.',
    );
    expect(tags(cardTitle(null, "1:0, 12'", 7))).toEqual([]);
    expect(tags(cardSubtitle(null, 'Anna', 'E2'))).toEqual([]);
  });
});

describe('025 US6 FR-F35 Zeile 5: "Neues Spiel"', () => {
  it('US6-S6 mit Namen', () => {
    const p = newGameRunning('Paul', 'E2');
    expect(plain(p)).toBe('Paul tickert bereits das Spiel der E2: ');
    expect(tags(p)).toEqual(['Paul']);
    expect(plain(keepsWith('Paul'))).toBe('bei Paul');
    expect(tags(keepsWith('Paul'))).toEqual(['Paul']);
  });

  it('US6-S6 ohne Namen', () => {
    expect(plain(newGameRunning(null, 'E2'))).toBe('Ein anderes Handy überträgt bereits das Spiel der E2: ');
    expect(plain(keepsWith(null))).toBe('auf dem anderen Handy');
    expect(tags(keepsWith(null))).toEqual([]);
  });
});

describe('025 US6 FR-F35 Zeile 6: Vormerkung im Spielplan', () => {
  it('US6-S7 mit und ohne Namen', () => {
    expect(plain(planAfter('Paul'))).toBe('Paul sieht danach, dass du tickerst.');
    expect(tags(planAfter('Paul'))).toEqual(['Paul']);
    expect(plain(planAfter(null))).toBe('Ein anderes Handy sieht danach, dass du tickerst.');
    expect(tags(planAfter(null))).toEqual([]);
  });
});

describe('025 US6 FR-F35 Zeile 7: Hinweis auf dem abgelösten Handy', () => {
  it('US6-S8 mit Namen, Trainer und ohne Namen', () => {
    expect(plain(handedOverHint('Anna', 'E2'))).toBe('Anna tickert jetzt E2. Hier wird nur noch lokal erfasst.');
    expect(tags(handedOverHint('Anna', 'E2'))).toEqual(['Anna']);
    expect(plain(handedOverHint('Trainer Jonas', 'E2'))).toBe(
      'Trainer Jonas tickert jetzt E2. Hier wird nur noch lokal erfasst.',
    );
    expect(plain(handedOverHint(null, 'E2'))).toBe(
      'Ein anderes Handy tickert jetzt E2. Hier wird nur noch lokal erfasst.',
    );
    expect(tags(handedOverHint(null, 'E2'))).toEqual([]);
  });
});

describe('025 US6-S10 geschlechtsneutral, nie "Das andere Handy"', () => {
  it('kein Wortlaut enthält "Das andere Handy", " er " oder " sie "', () => {
    for (const text of all()) {
      expect(text).not.toContain('Das andere Handy');
      expect(text).not.toMatch(/ er | sie /);
    }
  });
});

describe('028 US2-S4 FR-F35 Zeile 3: Beschreibung im Spielmenü der Trainer', () => {
  const tail = 'Für einen falschen Torschützen reicht das Korrigieren nach dem Schlusspfiff.';

  it('mit Name: "Paul tickert gerade. Bei Paul steht danach „Trainer Jonas tickert jetzt“, …"', () => {
    const p = watchDescription('Paul', 'Trainer Jonas', null);
    expect(plain(p)).toBe(
      `Paul tickert gerade. Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. ${tail}`,
    );
    expect(tags(p)).toEqual(['Paul', 'Paul']);
  });

  it('tickert ein Trainer, steht "Trainer Kai"; ohne hinterlegten Namen dieses Handys "Trainer tickert jetzt"', () => {
    expect(plain(watchDescription('Trainer Kai', 'Trainer', null))).toBe(
      `Trainer Kai tickert gerade. Bei Trainer Kai steht danach „Trainer tickert jetzt“, von dort kommt nichts mehr. ${tail}`,
    );
  });

  it('ohne bekannten Tickernden: "Ein anderes Handy tickert gerade. Dort steht danach …"', () => {
    const p = watchDescription(null, 'Trainer Jonas', null);
    expect(plain(p)).toBe(
      `Ein anderes Handy tickert gerade. Dort steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. ${tail}`,
    );
    expect(tags(p)).toEqual([]);
  });

  it('nach 5 Minuten ohne Meldung beginnt sie mit "Von Paul kommt seit 7 Min nichts."', () => {
    expect(plain(watchDescription('Paul', 'Trainer Jonas', 7))).toBe(
      `Von Paul kommt seit 7 Min nichts. Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. ${tail}`,
    );
    expect(plain(watchDescription(null, 'Trainer Jonas', 7))).toBe(
      `Von einem anderen Handy kommt seit 7 Min nichts. Dort steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. ${tail}`,
    );
  });
});
