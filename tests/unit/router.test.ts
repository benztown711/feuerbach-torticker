import { describe, expect, it } from 'vitest';
import { parseWatchSub } from '../../src/domain/watch-route';
import { parseHash } from '../../src/ui/router';

describe('028 US2-S2 Route der Spielseite "Zuschauen"', () => {
  it('der Router reicht die Unteradresse durch, die übrigen Adressen des Live-Spieltags bleiben', () => {
    expect(parseHash('#/live-spieltag/tore/E2/spiel-e2/start')).toEqual({
      name: 'liveWatch',
      sub: 'E2/spiel-e2/start',
    });
    expect(parseHash('#/live-spieltag').name).toBe('live');
    expect(parseHash('#/live-spieltag/dashboard').name).toBe('liveDash');
    expect(parseHash('#/live-spieltag/spielplan').name).toBe('plan');
  });

  it('liest Mannschaft, Spiel und Herkunft', () => {
    expect(parseWatchSub('E2/spiel-e2/start')).toEqual({ team: 'E2', id: 'spiel-e2', from: 'start' });
    expect(parseWatchSub('E1/abc-123/spieltag')).toEqual({ team: 'E1', id: 'abc-123', from: 'spieltag' });
  });

  it('dekodiert Kürzel wie "E1 (2)"', () => {
    expect(parseWatchSub(`${encodeURIComponent('E1 (2)')}/g1/start`)).toEqual({
      team: 'E1 (2)',
      id: 'g1',
      from: 'start',
    });
  });

  it('ein unbekannter Ursprung, fehlende Teile oder kaputt kodierte Segmente sind keine Adresse', () => {
    expect(parseWatchSub('E2/spiel-e2/woanders')).toBeNull();
    expect(parseWatchSub('E2/spiel-e2')).toBeNull();
    expect(parseWatchSub('E2/spiel-e2/start/mehr')).toBeNull();
    expect(parseWatchSub('%E0/g1/start')).toBeNull();
    expect(parseWatchSub('E2/%E0/start')).toBeNull();
  });
});
