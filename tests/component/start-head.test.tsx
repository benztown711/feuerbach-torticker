import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/preact';
import type { StartBoard, StartGame } from '../../src/domain/start-board';
import type { LiveSpieltag } from '../../src/domain/types';
import type { StartView } from '../../src/platform/live-watch';
import { StartHead } from '../../src/ui/components/start-head';
import { Ghosts } from '../../src/ui/components/start-ghosts';

/** Der Hook liefert, was der Test vorgibt (der echte Empfänger ist in tests/unit/live-watch.test.ts geprüft). */
let view: StartView | null = null;
vi.mock('../../src/ui/components/use-start-watch', () => ({
  useStartWatch: () => ({
    watch: { view: () => view },
    localIds: [],
    allIds: [],
    addGame: () => undefined,
  }),
}));

const live = { topic: 't', orgPub: 'o', viewKey: 'k', teams: [] } as unknown as LiveSpieltag;

const game = (over: Partial<StartGame['tafel']> = {}): StartGame => ({
  entry: {
    at: 0,
    snap: { own: 'Feuerbach E2', opp: 'TSV Musterstadt', team: 'E2', gameId: 'spiel-e2' },
  } as StartGame['entry'],
  tafel: {
    team: 'E2',
    gameId: 'spiel-e2',
    home: { name: 'Feuerbach E2', color: 'rot' },
    away: { name: 'TSV Musterstadt', color: 'schwarz' },
    score: '2:1',
    phase: "2. Halbzeit · 14'",
    mark: { kind: 'live' },
    last: null,
    ticker: { before: '', tag: 'Paul', after: ' tickert' },
    freshness: { kind: 'fresh' },
    goals: [],
    updatedAt: 0,
    running: true,
    ended: false,
    ...over,
  },
});

const single = (over?: Partial<StartGame['tafel']>): StartBoard => ({ kind: 'single', game: game(over) });
const group: StartBoard = {
  kind: 'group',
  count: 2,
  rows: ["Feuerbach E1 0:0 FV Zuffenhausen · 6'", "Feuerbach E2 2:1 TSV Musterstadt · 14'"],
  games: [game(), game()],
};

const show = (board: StartBoard, o: Partial<StartView> = {}) => {
  view = { board, offline: false, liveAt: null, ...o };
  return render(
    <>
      <Ghosts />
      <StartHead live={live} />
    </>,
  );
};

beforeEach(() => {
  view = null;
  window.location.hash = '';
});

describe('028 US1-S16 FR-C12 Platzhalter für die feste Höhe', () => {
  it('die Platzhalter sind verborgen und inaktiv und tragen weder id noch data-testid (auch ohne Tafel)', () => {
    const { container } = render(
      <>
        <Ghosts />
        <StartHead live={live} />
      </>,
    );
    const ghost = container.querySelector('.start__ghost');
    expect(ghost?.getAttribute('aria-hidden')).toBe('true');
    expect(ghost?.hasAttribute('inert')).toBe(true);
    // Tafel und Sammeltafel mit dem längsten Beispielinhalt
    expect(ghost?.querySelectorAll('.tafel')).toHaveLength(2);
    expect(ghost?.querySelector('.tafel--sammel')).not.toBeNull();
    expect(ghost?.querySelectorAll('[id], [data-testid], [aria-label]')).toHaveLength(0);
    // der Knopf im Platzhalter ist nicht über Tab erreichbar
    for (const b of ghost?.querySelectorAll('button') ?? []) expect(b.tabIndex).toBe(-1);
  });

  it('ohne Empfang (view null) zeigt der Kopfbereich nur die Platzhalter, keine Tafel', () => {
    render(
      <>
        <Ghosts />
        <StartHead live={live} />
      </>,
    );
    expect(screen.queryByTestId('tafel')).toBeNull();
    expect(screen.queryByTestId('start-sammeltafel')).toBeNull();
  });

  it('keine Tafel, wenn kein Spiel eines anderen Handys läuft', () => {
    const { container } = show({ kind: 'none' });
    expect(container.querySelector('.start__tafel')).toBeNull();
  });
});

describe('028 US1-S16 FR-C12 FR-C02 Bereich "Läuft gerade" und Knopf', () => {
  it('die Tafel ist ein Bereich "Läuft gerade", der Knopf heißt "Zuschauen: …"', () => {
    show(single());
    const region = screen.getByRole('region', { name: 'Läuft gerade' });
    expect(region).toBe(screen.getByTestId('tafel'));
    const btn = within(region).getByRole('button', { name: 'Zuschauen: Feuerbach E2 gegen TSV Musterstadt' });
    expect(btn.textContent).toBe('Zuschauen');
    expect(btn.getAttribute('aria-label')?.startsWith('Zuschauen: ')).toBe(true);
    // Die einzelne Tafel ist kompakt, hat Marke "Live", Phase, Namen und Stand
    expect(region.getAttribute('data-compact')).toBe('1');
    expect(screen.getByTestId('tafel-marke').textContent).toBe('Live');
    expect(screen.getByTestId('tafel-phase').textContent).toBe("2. Halbzeit · 14'");
    expect(screen.getByTestId('tafel-zeile').textContent).toBe('Paul tickert · gerade aktualisiert');
  });

  it('"Zuschauen" öffnet die Spielseite (Mannschaft und Spiel kodiert, Herkunft "start")', () => {
    show(single({ team: 'E1 (2)', gameId: 'g 1' }));
    fireEvent.click(screen.getByTestId('start-zuschauen'));
    expect(window.location.hash).toBe(
      `#/live-spieltag/tore/${encodeURIComponent('E1 (2)')}/${encodeURIComponent('g 1')}/start`,
    );
  });

  it('keine Live-Region und kein Bedienelement im Bedienelement', () => {
    const { container } = show(single());
    expect(container.querySelector('[aria-live], [role="status"], [role="alert"]')).toBeNull();
    for (const b of container.querySelectorAll('button, a')) expect(b.querySelector('button, a')).toBeNull();
    // außerhalb des Platzhalters genau ein Bedienelement
    const outside = [...container.querySelectorAll('button')].filter((b) => !b.closest('.start__ghost'));
    expect(outside).toHaveLength(1);
  });

  it('offline trägt die Tafel die Zeile "Keine Verbindung · Stand von …" an Stelle des Namens, ohne Alter und Warnung', () => {
    show(single({ freshness: { kind: 'silent', minutes: 35 } }), {
      offline: true,
      liveAt: new Date(2026, 10, 7, 12, 4).getTime(),
    });
    const line = screen.getByTestId('tafel-zeile');
    expect(line.textContent).toBe('Keine Verbindung · Stand von 12:04 Uhr');
    expect(line.className).toContain('tafel__line--alert');
    expect(line.textContent).not.toContain('Paul');
    expect(screen.getByTestId('start-zuschauen').hasAttribute('disabled')).toBe(false);
  });

  it('offline ohne bekannte Verbindungszeit steht nur "Keine Verbindung"', () => {
    show(single(), { offline: true, liveAt: null });
    expect(screen.getByTestId('tafel-zeile').textContent).toBe('Keine Verbindung');
  });
});

describe('028 US1-S7 US1-S14 FR-C05 Sammeltafel', () => {
  it('Marke "Live", Kopfzeile, zwei Zeilen und "Zum Spieltag" in einem Bereich "Läuft gerade"', () => {
    show(group);
    const region = screen.getByRole('region', { name: 'Läuft gerade' });
    expect(region).toBe(screen.getByTestId('start-sammeltafel'));
    expect(within(region).getByText('Live')).toBeTruthy();
    expect(screen.getByTestId('start-sammel-kopf').textContent).toBe('2 Spiele laufen');
    const rows = [...screen.getByTestId('start-sammel-zeilen').querySelectorAll('li')].map((li) => li.textContent);
    expect(rows).toEqual(group.kind === 'group' ? group.rows : []);
    const go = within(region).getByRole('button', { name: 'Zum Spieltag' });
    fireEvent.click(go);
    expect(window.location.hash).toBe('#/live-spieltag/dashboard');
  });

  it('offline stehen statt der Stand-Zeilen die Zeile "Keine Verbindung · Stand von …" und weiter "Zum Spieltag"', () => {
    show(group, { offline: true, liveAt: new Date(2026, 10, 7, 12, 4).getTime() });
    expect(screen.queryByTestId('start-sammel-zeilen')).toBeNull();
    expect(screen.getByTestId('tafel-zeile').textContent).toBe('Keine Verbindung · Stand von 12:04 Uhr');
    expect(screen.getByRole('button', { name: 'Zum Spieltag' })).toBeTruthy();
  });

  it('die Platzhalter der Sammeltafel tragen keine Kennungen, die der Tests finden', () => {
    const { container } = show(group);
    expect(container.querySelectorAll('.start__ghost [data-testid]')).toHaveLength(0);
    expect(screen.getAllByTestId('start-zum-spieltag')).toHaveLength(1);
  });
});
