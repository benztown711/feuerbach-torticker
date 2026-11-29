import { describe, expect, it } from 'vitest';
import tokens from '../../design/tokens.json' with { type: 'json' };
import type { DesignTokens } from '../../scripts/tokens-to-css';
import { PAIRS, contrastRatio, checkContrast, type Pair } from '../../scripts/check-contrast';

describe('T011 SC-006 Kontrastmatrix', () => {
  it('berechnet Kontraste nach WCAG 2.x', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it('enthält die Paare des Spielbildschirms aus design/README.md', () => {
    const names = PAIRS.map((p) => `${p.fg}/${p.bg}`);
    expect(names).toEqual(
      expect.arrayContaining([
        'on-rot/vereinsrot',
        'surface/ink',
        'ink/surface',
        'ink/surface-alt',
        'ink-muted/surface',
        'rot-text/surface',
        'on-rot/rot-tief',
      ]),
    );
  });

  it('026 FR-W13 enthält alle Paare der Tafel, hell und dunkel mit 4,5:1', () => {
    const pair = (fg: string, bg: string): Pair | undefined => PAIRS.find((p) => p.fg === fg && p.bg === bg);
    const needed = [
      ['ink', 'card'],
      ['ink', 'surface'],
      ['ink-muted', 'card'],
      ['on-rot', 'rot-tief'],
      ['ink', 'rot-hell'],
      ['ink-muted', 'rot-hell'],
      ['rot-text', 'rot-hell'],
    ] as const;
    for (const [fg, bg] of needed) expect(pair(fg, bg)?.min, `${fg}/${bg}`).toBe(4.5);
    for (const theme of ['light', 'dark'] as const) {
      const results = checkContrast(tokens as DesignTokens, theme);
      for (const [fg, bg] of needed)
        expect(results.find((r) => r.fg === fg && r.bg === bg)?.ok, `${theme} ${fg}/${bg}`).toBe(true);
    }
  });

  it('019 FR-A05 enthält die Paare des Meldebands (Text, Knopf, Fläche gegen Torliste und Grund)', () => {
    const band = (fg: string, bg: string): Pair | undefined =>
      PAIRS.find((p) => p.fg === fg && p.bg === bg && p.where.includes('Meldeband'));
    expect(band('surface', 'ink')?.min).toBe(4.5);
    expect(band('ink', 'surface')?.min).toBe(4.5);
    expect(band('ink', 'surface-alt')?.min).toBeGreaterThanOrEqual(3);
  });

  it('Spec 011 SC-G01 enthält die Paare der Karten, Grundfläche, ruhigen Knöpfe und Felder', () => {
    const names = PAIRS.map((p) => `${p.fg}/${p.bg}`);
    expect(names).toEqual(
      expect.arrayContaining([
        'ink/card',
        'ink-muted/card',
        'rot-text/card',
        'ink/canvas',
        'ink-muted/canvas',
        'ink/tonal',
        'ink/field',
        'ink-muted/field',
      ]),
    );
  });

  for (const theme of ['light', 'dark'] as const) {
    it(`SC-006 alle Paare erfüllen ihre Schwelle im Theme ${theme}`, () => {
      const results = checkContrast(tokens as DesignTokens, theme);
      const failures = results.filter((r) => !r.ok).map((r) => `${r.fg}/${r.bg} ${r.ratio.toFixed(2)} < ${r.min}`);
      expect(failures).toEqual([]);
    });
  }
});
