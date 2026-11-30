import { describe, expect, it } from 'vitest';
import { HELP_ENTRIES } from '../../src/domain/help-entries';

describe('026 SC-026-09 Begriffe der Eltern-Hilfe (F22)', () => {
  it('kein Eintrag für Eltern nennt "Dashboard", "Zuschauer-Link" oder "Spiele verfolgen"', () => {
    const found = HELP_ENTRIES.filter((e) => e.parents)
      .filter((e) =>
        /Dashboard|Zuschauer-Link|Spiele verfolgen/.test([e.title, e.answer, ...(e.steps ?? [])].join(' ')),
      )
      .map((e) => e.id);
    expect(found).toEqual([]);
  });

  it('026 US2 neuer Eintrag "alle-tore" für Eltern', () => {
    const e = HELP_ENTRIES.find((x) => x.id === 'alle-tore');
    expect(e?.parents).toBe(true);
    expect(e?.answer).toContain('„Alle Tore“');
    expect(e?.answer).toContain('„‹ Spieltag“');
  });
});
