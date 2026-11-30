import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Settings, SignedData } from '../../src/domain/types';

/**
 * Spec 025 R-06 (US4): Ein Eltern-Handy übernimmt eine jüngere Konfiguration desselben Spieltags nur, wenn sie
 * Mannschaften ausschaltet; dann sendet es nicht weiter (ohne Grabstein). Nie eine, die nur einschaltet.
 */

const store = vi.hoisted(() => ({ settings: null as unknown as Settings }));
vi.mock('../../src/platform/db', () => ({
  getSettings: vi.fn(async () => store.settings),
  putSettings: vi.fn(async (s: Settings) => void (store.settings = s)),
  getGame: vi.fn(),
  getPlayers: vi.fn(),
  listGames: vi.fn(async () => []),
  putGame: vi.fn(),
}));
vi.mock('../../src/platform/live-sender', () => ({ startLiveSender: vi.fn(async () => undefined) }));

const { adoptTickerConfig } = await import('../../src/platform/parent-ticker');
const { startLiveSender } = await import('../../src/platform/live-sender');

const T0 = Date.UTC(2026, 10, 30, 10, 0, 0);
const m = [
  ['E1', 'Sportvg Feuerbach E1', 'rot', 'weiss'],
  ['E2', 'Sportvg Feuerbach E2', 'rot', 'weiss'],
];
const cfg = (iat: number, x?: string[], title = 'Unser Spieltag'): SignedData => ({
  d: JSON.stringify({ title, teams: ['E1', 'E2'], iat, m, ...(x ? { x } : {}) }),
  s: `sig-${iat}`,
});
const ticker = (config: SignedData): Settings =>
  ({
    live: null,
    liveTicker: { topic: 'abcdefghijklmnopqrstuv', viewKey: 'v', orgPub: 'o', kit: { d: 'k', s: 's' }, config },
  }) as unknown as Settings;

beforeEach(() => {
  vi.mocked(startLiveSender).mockClear();
});

describe('025 US4 R-06 adoptTickerConfig', () => {
  it('übernimmt eine jüngere Konfiguration, die eine Mannschaft ausschaltet, und startet den Sender neu', async () => {
    store.settings = ticker(cfg(T0));
    const next = cfg(T0 + 1000, ['E1']);
    expect(await adoptTickerConfig(next)).toBe(true);
    expect(store.settings.liveTicker?.config).toEqual(next);
    expect(startLiveSender).toHaveBeenCalledWith(store.settings);
  });

  it('nie eine, die nur einschaltet, nie eine ältere oder gleich alte, nie eine ohne Änderung', async () => {
    store.settings = ticker(cfg(T0, ['E1']));
    expect(await adoptTickerConfig(cfg(T0 + 1000))).toBe(false);
    expect(await adoptTickerConfig(cfg(T0 - 1000, ['E1', 'E2']))).toBe(false);
    expect(await adoptTickerConfig(cfg(T0, ['E1', 'E2']))).toBe(false);
    expect(await adoptTickerConfig(cfg(T0 + 1000, ['E1']))).toBe(false);
    expect(store.settings.liveTicker?.config).toEqual(cfg(T0, ['E1']));
    expect(startLiveSender).not.toHaveBeenCalled();
  });

  it('nicht auf Trainer-Handys, nicht ohne Eltern-Daten, nicht bei unlesbarer Konfiguration', async () => {
    store.settings = { ...ticker(cfg(T0)), live: {} } as unknown as Settings;
    expect(await adoptTickerConfig(cfg(T0 + 1000, ['E1']))).toBe(false);
    store.settings = { live: null } as unknown as Settings;
    expect(await adoptTickerConfig(cfg(T0 + 1000, ['E1']))).toBe(false);
    store.settings = ticker(cfg(T0));
    expect(await adoptTickerConfig({ d: '{', s: 's' })).toBe(false);
    store.settings = ticker({ d: '{', s: 's' });
    expect(await adoptTickerConfig(cfg(T0 + 1000, ['E1']))).toBe(false);
    expect(startLiveSender).not.toHaveBeenCalled();
  });
});
