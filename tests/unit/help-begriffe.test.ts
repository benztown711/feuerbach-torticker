import { describe, expect, it } from 'vitest';
import { HELP_ENTRIES, type HelpEntry } from '../../src/domain/help-entries';
import { searchHelp } from '../../src/domain/help-search';

/**
 * Spec 028 US6 (SC-028-05, FR-C53, FR-C55): Für die Sache gibt es in Trainer-Texten nur noch "Spieltag" und "Link
 * für Eltern". Die Eltern-Einträge (`eltern-home`, `letzte-spiele`) ändert Spec 026; der Test wird nach deren Merge
 * auf alle Einträge ausgeweitet.
 */

/** Trainer-Einträge aus der Liste der Spec (Ausgangslage) und die Einträge, die 028 US4/US5 neu schreibt. */
const TRAINER_IDS = [
  'spiel-laeuft-schon',
  'tor-nachtragen',
  'uhr-korrigieren',
  'naechstes-spiel',
  'vorlage-teilen',
  'spiel-korrigieren',
  'andere-spiele',
  'spiele-verfolgen',
  'eltern-tickern-aus',
  'kopplung-beenden',
  'spiel-vorabend',
  'eltern-zuschauen',
  'trainer-kader',
  'eltern-qr',
] as const;

const byId = (id: string): HelpEntry => {
  const e = HELP_ENTRIES.find((x) => x.id === id);
  if (!e) throw new Error(`Eintrag ${id} fehlt`);
  return e;
};

const OLD_WORDS = /dashboard|zuschauer-link/i;

describe('028 US6-S4 SC-028-05 FR-C53 kein "Dashboard" und kein "Zuschauer-Link" in der Trainer-Hilfe', () => {
  for (const id of TRAINER_IDS) {
    it(`${id}: Titel, Antwort und Schritte ohne die alten Wörter`, () => {
      const e = byId(id);
      expect(e.title).not.toMatch(OLD_WORDS);
      expect(e.answer).not.toMatch(OLD_WORDS);
      for (const step of e.steps ?? []) expect(step).not.toMatch(OLD_WORDS);
    });
  }

  it('Antworten bleiben bei höchstens 600 Zeichen (Spec 010 FR-H09)', () => {
    for (const id of TRAINER_IDS) expect(byId(id).answer.length, id).toBeLessThanOrEqual(600);
  });
});

describe('028 US6-S4 FR-C55 Suchbegriffe behalten die alten Wörter', () => {
  const CHANGED = TRAINER_IDS.filter((id) => id !== 'eltern-qr');
  for (const id of CHANGED) {
    it(`${id}: keywords enthalten "dashboard" und "zuschauer-link"`, () => {
      const kw = byId(id).keywords.toLowerCase();
      expect(kw).toContain('dashboard');
      expect(kw).toContain('zuschauer-link');
    });
  }
});

describe('028 US6-S5 Hilfe-Suche nach den alten Wörtern', () => {
  it('028 US3 "Dashboard" findet "Wie verfolge ich die Spiele eines Spieltags?" (Titel seit US3, vorher "…, wenn ein anderer Trainer tickert?")', () => {
    const titles = searchHelp('Dashboard', HELP_ENTRIES)!.entries.map((e) => e.title);
    expect(titles).toContain('Wie verfolge ich die Spiele eines Spieltags?');
  });

  it('"Zuschauer-Link" findet die Einträge zum Link für Eltern', () => {
    const ids = searchHelp('Zuschauer-Link', HELP_ENTRIES)!.entries.map((e) => e.id);
    expect(ids).toContain('eltern-zuschauen');
  });
});

describe('028 US4 US5 Hilfe: neue und geänderte Einträge nennen die Bezeichnungen der App wörtlich', () => {
  it('eltern-qr (neu): Weg, derselbe Link, ohne Netz, Weitergabe', () => {
    const e = byId('eltern-qr');
    expect(e.topic).toBe('live');
    expect(e.title).toBe('Wie zeige ich Eltern den Link als QR-Code?');
    expect(e.sources).toEqual(['028 US4']);
    for (const w of ['„Mehr“', '„Live für Eltern“', '„QR-Code für die Halle“', 'ohne Netz', 'WhatsApp'])
      expect(e.answer, w).toContain(w);
    expect(e.answer).toContain('„Eltern dürfen tickern“');
  });

  it('eltern-zuschauen: Karte "Eltern einladen" mit beiden Knöpfen, Verweis auf eltern-qr', () => {
    const e = byId('eltern-zuschauen');
    expect(e.answer).toContain('„Eltern einladen“');
    expect(e.answer).toContain('„Link für Eltern teilen“');
    expect(e.answer).toContain('„QR-Code für die Halle“');
    expect(e.related).toContain('eltern-qr');
    expect(e.sources).toContain('028 US4');
  });

  it('eltern-tickern-aus: Schalter steht direkt auf "Live für Eltern", Status, "Kader verteilen"', () => {
    const e = byId('eltern-tickern-aus');
    expect(e.answer).not.toContain('„Für Trainer“');
    expect(e.answer).toContain('„Kader verteilen“');
    expect(e.answer).toContain('Ticker sehen den Kader (12) · vor 2 Min verteilt');
    expect(e.answer).toContain('Spieltag');
    expect(e.sources).toEqual(expect.arrayContaining(['024 US4', '028 US5']));
  });

  it('trainer-kader: Eltern, Status auf "Live für Eltern", "Kader verteilen", Hinweis im Blatt', () => {
    const e = byId('trainer-kader');
    expect(e.answer).toContain('„Live für Eltern“');
    expect(e.answer).toContain('„Kader verteilen“');
    expect(e.sources).toEqual(expect.arrayContaining(['016 US1', '024 FR-E22', '028 US5']));
  });

  it('Wortlaut-Einträge tragen die Quelle 028 US6, naechstes-spiel nennt "Live im Spieltag"', () => {
    for (const id of [
      'spiel-laeuft-schon',
      'tor-nachtragen',
      'uhr-korrigieren',
      'naechstes-spiel',
      'vorlage-teilen',
      'spiel-korrigieren',
      'andere-spiele',
      'spiele-verfolgen',
      'kopplung-beenden',
      'spiel-vorabend',
    ])
      expect(byId(id).sources, id).toContain('028 US6');
    expect(byId('naechstes-spiel').answer).toContain('„Live im Spieltag“');
    expect(byId('andere-spiele').answer).toContain('öffnet den Spieltag');
  });
});
