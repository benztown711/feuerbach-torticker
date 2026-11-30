import { describe, expect, it } from 'vitest';
import { parseHash } from '../../src/ui/router';

describe('028 US2-S2 Route der Spielseite "Zuschauen"', () => {
  it('liest Mannschaft, Spiel und Herkunft aus der Adresse', () => {
    expect(parseHash('#/live-spieltag/tore/E2/spiel-e2/start')).toEqual({
      name: 'liveWatch',
      team: 'E2',
      id: 'spiel-e2',
      from: 'start',
    });
    expect(parseHash('#/live-spieltag/tore/E1/abc-123/spieltag')).toEqual({
      name: 'liveWatch',
      team: 'E1',
      id: 'abc-123',
      from: 'spieltag',
    });
  });

  it('dekodiert Kürzel wie "E1 (2)"', () => {
    expect(parseHash(`#/live-spieltag/tore/${encodeURIComponent('E1 (2)')}/g1/start`)).toEqual({
      name: 'liveWatch',
      team: 'E1 (2)',
      id: 'g1',
      from: 'start',
    });
  });

  it('ein unbekannter Ursprung, fehlende Teile oder kaputt kodierte Segmente führen zum Start', () => {
    expect(parseHash('#/live-spieltag/tore/E2/spiel-e2/woanders').name).toBe('start');
    expect(parseHash('#/live-spieltag/tore/E2/spiel-e2').name).toBe('start');
    expect(parseHash('#/live-spieltag/tore/E2/spiel-e2/start/mehr').name).toBe('start');
    expect(parseHash('#/live-spieltag/tore/%E0/g1/start').name).toBe('start');
  });

  it('die übrigen Adressen des Live-Spieltags bleiben', () => {
    expect(parseHash('#/live-spieltag').name).toBe('live');
    expect(parseHash('#/live-spieltag/dashboard').name).toBe('liveDash');
    expect(parseHash('#/live-spieltag/spielplan').name).toBe('plan');
  });
});
