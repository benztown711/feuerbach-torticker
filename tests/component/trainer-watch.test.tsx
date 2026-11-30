import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import type { Board } from '../../src/domain/live-board';
import type { LiveGameSnapshot } from '../../src/domain/live-snapshot';
import type { Game, LiveSpieltag } from '../../src/domain/types';
import { TrainerWatchScreen } from '../../src/ui/screens/spieltag/trainer-watch';

/**
 * Spec 028 US2: Spielseite "Zuschauen". Speicher und Empfänger sind nachgebildet; geprüft werden die Zustände, die im
 * Browser kaum herzustellen sind (eigene Spiele noch nicht geladen, Teilen schlägt fehl).
 */

const min = (n: number): number => n * 60_000;

let listed: Promise<Game[]> = Promise.resolve([]);
vi.mock('../../src/platform/db', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/platform/db')>()),
  getSettings: async () => ({ live, trainerName: 'Jonas' }),
  listGames: () => listed,
}));

const live = {
  v: 1,
  topic: 'abcdefghijklmnopqrstuv',
  viewKey: 'k',
  orgPub: 'o',
  config: { d: '{}', s: 's' },
  teams: [{ key: 'E2', name: 'Sportvg Feuerbach E2', sends: true }],
  createdAt: 0,
} as unknown as LiveSpieltag;

const snapAt = (now: number): LiveGameSnapshot => ({
  v: 1,
  kind: 'game',
  state: 'live',
  gameId: 'spiel-e2',
  team: 'E2',
  sentAt: now,
  h: 0,
  createdAt: now - min(20),
  own: 'Feuerbach E2',
  opp: 'TSV Musterstadt',
  venue: 'home',
  ownColor: 'rot',
  oppColor: 'schwarz',
  schema: { sections: 2, sectionMinutes: 25 },
  clock: [['kickoff', now - min(2), 1]],
  goals: [],
  shootout: null,
  drawSettled: false,
  by: 'Paul',
});

vi.mock('../../src/platform/live-watch', () => ({
  receiverFor: () => {
    const now = Date.now();
    const board = {
      config: { title: 'Unser Spieltag', teams: ['E2'], iat: now },
      games: [{ snap: snapAt(now), at: now }],
      removed: [],
      plan: [],
      signedConfig: null,
      kit: null,
      squads: [],
    } as Board;
    const state = { board, relay: 'live', skew: 0, liveAt: now, loaded: true };
    return { get: () => state, onChange: () => () => undefined, start: () => undefined, stop: () => undefined };
  },
}));

const shareText = vi.fn();
vi.mock('../../src/platform/share', () => ({ shareText: (t: string) => shareText(t) }));

let shareFails = false;
vi.mock('../../src/domain/watch-share', () => ({
  watchShareText: () => {
    if (shareFails) throw new Error('kaputt');
    return 'Zwischenstand';
  },
}));

const show = () => render(<TrainerWatchScreen sub="E2/spiel-e2/start" />);

beforeEach(() => {
  listed = Promise.resolve([]);
  shareFails = false;
  shareText.mockReset().mockResolvedValue('shared');
  window.location.hash = '';
});

describe('028 US2-S1 US2-S11 FR-C13 eigene Spiele sind erst nach dem Laden bekannt', () => {
  it('bis die Spiele dieses Handys geladen sind, stehen weder Menü noch Satz; danach beides', async () => {
    let done: (g: Game[]) => void = () => undefined;
    listed = new Promise((resolve) => (done = resolve));
    show();
    await screen.findByTestId('spielseite');
    // eigenes Spiel noch unbekannt: "Spiel übernehmen" darf nicht wählbar sein
    expect(screen.queryByTestId('spielmenue')).toBeNull();
    expect(screen.queryByTestId('spielseite-hinweis')).toBeNull();
    await act(async () => done([]));
    await screen.findByTestId('spielmenue');
    expect(screen.getByTestId('spielseite-hinweis').textContent).toBe('Du schaust zu. Eingreifen nur über „…“.');
  });

  it('ist das Spiel eines dieser Handys, bleibt die Seite ohne Menü und ohne Satz', async () => {
    listed = Promise.resolve([{ id: 'spiel-e2' } as Game]);
    show();
    await screen.findByTestId('spielseite');
    await act(async () => undefined);
    await waitFor(() => expect(screen.queryByTestId('spielmenue')).toBeNull());
    expect(screen.queryByTestId('spielseite-hinweis')).toBeNull();
  });
});

describe('028 US2-S5 Teilen schlägt fehl', () => {
  it('ein Fehler beim Teilen wird als Meldung "Teilen nicht möglich." gezeigt', async () => {
    shareFails = true;
    show();
    fireEvent.click(await screen.findByTestId('spielmenue'));
    fireEvent.click(await screen.findByTestId('spielmenue-teilen'));
    expect((await screen.findByTestId('watch-msg')).textContent).toBe('Teilen nicht möglich.');
    expect(shareText).not.toHaveBeenCalled();
  });

  it('meldet der Dienst des Handys ein Scheitern, steht dieselbe Meldung', async () => {
    shareText.mockResolvedValue('failed');
    show();
    fireEvent.click(await screen.findByTestId('spielmenue'));
    fireEvent.click(await screen.findByTestId('spielmenue-teilen'));
    expect((await screen.findByTestId('watch-msg')).textContent).toBe('Teilen nicht möglich.');
  });
});

describe('028 US2-S2 unbekannte Adresse', () => {
  it('führt zum Start', async () => {
    window.location.hash = '#/live-spieltag/tore/E2/spiel-e2/woanders';
    render(<TrainerWatchScreen sub="E2/spiel-e2/woanders" />);
    await waitFor(() => expect(window.location.hash).toBe('#/'));
  });
});
