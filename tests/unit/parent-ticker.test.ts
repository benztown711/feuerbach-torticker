import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Board } from '../../src/domain/live-board';
import type { Game, Settings, SignedData } from '../../src/domain/types';

/**
 * Spec 025 R-06 (US4): Ein Eltern-Handy übernimmt eine jüngere Konfiguration desselben Spieltags nur, wenn sie
 * Mannschaften ausschaltet; dann sendet es nicht weiter (ohne Grabstein). Nie eine, die nur einschaltet.
 */

const store = vi.hoisted(() => ({ settings: null as unknown as Settings }));
vi.mock('../../src/platform/db', () => ({
  getSettings: vi.fn(async () => store.settings),
  putSettings: vi.fn(async (s: Settings) => void (store.settings = s)),
  updateSettings: vi.fn(async (change: (s: Settings) => Settings | null) => {
    const next = change(store.settings);
    if (next) store.settings = next;
  }),
  getGame: vi.fn(),
  getPlayers: vi.fn(),
  listGames: vi.fn(async () => []),
  putGame: vi.fn(),
}));
vi.mock('../../src/platform/live-sender', () => ({ startLiveSender: vi.fn(async () => undefined) }));

const { adoptTickerConfig, switchLive } = await import('../../src/platform/parent-ticker');
const { getGame, getPlayers, putGame } = await import('../../src/platform/db');
const { onLiveSettings } = await import('../../src/platform/live-events');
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

describe('025 US5 FR-F10 FR-F11 switchLive', () => {
  const view = { topic: 'abcdefghijklmnopqrstuv', viewKey: 'v', orgPub: 'o' };
  const kitSigned: SignedData = { d: 'kit', s: 'k' };
  const board = (x?: string[]) =>
    ({
      config: { title: 'Unser Spieltag', teams: ['E1', 'E2'], iat: T0, m, ...(x ? { x } : {}) },
      signedConfig: cfg(T0, x),
      kit: { kit: { k: { d: 'd', x: 'x', y: 'y' }, c: kitSigned, iat: 1 }, signed: kitSigned },
      games: [],
      removed: [],
      plan: [],
      squads: [],
    }) as unknown as Board;
  const local = {
    id: 'g1',
    ownTeam: 'Feuerbach',
    createdAt: T0 - 60_000,
    clockEvents: [{ type: 'kickoff', at: T0 - 30_000, section: 1 }],
    goals: [
      { id: 'a', side: 'own', scorer: { kind: 'player', playerId: 'max' }, deletedAt: null },
      { id: 'b', side: 'opp', scorer: null, deletedAt: null },
    ],
    status: 'running',
    localOnly: true,
  } as unknown as Game;

  beforeEach(() => {
    store.settings = { live: null } as unknown as Settings;
    vi.mocked(getGame).mockResolvedValue(local);
    vi.mocked(getPlayers).mockResolvedValue([{ id: 'max', name: 'Max', number: 7, deletedAt: null }]);
    vi.mocked(putGame).mockClear();
  });

  it('merkt Namen und Spieltag mit der aktuellen Konfiguration und schaltet dasselbe Spiel live', async () => {
    const listener = vi.fn();
    const off = onLiveSettings(listener);
    expect((await switchLive(view, board(), 'g1', 'E1', '  Paul ')).id).toBe('g1');
    off();
    expect(listener).toHaveBeenCalledWith(store.settings);
    expect(store.settings.tickerName).toBe('Paul');
    expect(store.settings.liveTicker).toEqual({ ...view, kit: kitSigned, config: cfg(T0) });
    expect(startLiveSender).toHaveBeenCalledWith(store.settings);
    const saved = vi.mocked(putGame).mock.calls[0]![0];
    expect(saved).toMatchObject({ id: 'g1', ownTeam: 'Sportvg Feuerbach E1', live: true, createdAt: T0 - 60_000 });
    expect(saved.localOnly).toBeUndefined();
    expect(saved.goals[0]!.scorer).toEqual({ kind: 'text', text: 'Max' });
    expect(saved.clockEvents).toEqual(local.clockEvents);
  });

  it('verlangt canTick, einen gültigen Namen, ein nicht beendetes Spiel und kein Trainer-Handy', async () => {
    await expect(switchLive(view, board(['E1']), 'g1', 'E1', 'Paul')).rejects.toThrow();
    await expect(switchLive(view, board(), 'g1', 'E3', 'Paul')).rejects.toThrow();
    await expect(switchLive(view, board(), 'g1', 'E1', 'P')).rejects.toThrow();
    vi.mocked(getGame).mockResolvedValueOnce(undefined);
    await expect(switchLive(view, board(), 'g1', 'E1', 'Paul')).rejects.toThrow();
    vi.mocked(getGame).mockResolvedValueOnce({ ...local, status: 'finished' });
    await expect(switchLive(view, board(), 'g1', 'E1', 'Paul')).rejects.toThrow();
    store.settings = { live: {} } as unknown as Settings;
    await expect(switchLive(view, board(), 'g1', 'E1', 'Paul')).rejects.toThrow();
    expect(putGame).not.toHaveBeenCalled();
    expect(store.settings.liveTicker).toBeUndefined();
  });
});
