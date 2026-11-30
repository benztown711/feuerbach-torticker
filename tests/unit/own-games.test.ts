import { describe, expect, it, vi } from 'vitest';
import { createGame } from '../../src/domain/game';
import type { BoardEntry } from '../../src/domain/live-board';
import type { LiveGameSnapshot } from '../../src/domain/live-snapshot';
import { ownGames, ownTafel } from '../../src/domain/own-games';
import type { ClockEventType, Game } from '../../src/domain/types';

/** Spec 027 US4 (FR-T30 bis FR-T35): "Dein Spiel". Sa, 07.11.2026, 12:20 Uhr in Stuttgart. Fiktive Namen. */
const NOW = Date.UTC(2026, 10, 7, 11, 20, 0);
const TZ = 'Europe/Berlin';
const min = (n: number): number => n * 60_000;

function game(p: Partial<Game> = {}): Game {
  return {
    ...createGame(
      {
        ownTeam: 'Sportvg Feuerbach E1',
        opponent: 'FV Zuffenhausen',
        venue: 'home',
        schema: { sections: 2, sectionMinutes: 25 },
        ownColor: 'rot',
        oppColor: 'schwarz',
      },
      { id: 'g1', now: NOW - min(10) },
    ),
    live: true,
    ...p,
  };
}

const kicked = (ago: number): Partial<Game> => ({
  status: 'running',
  clockEvents: [{ type: 'kickoff', at: NOW - min(ago), section: 1 }],
});

const goal = (id: string, side: 'own' | 'opp'): Game['goals'][number] => ({
  id,
  side,
  at: NOW - min(1),
  minute: 3,
  stoppage: null,
  section: 1,
  scorer: null,
  deletedAt: null,
});

function snap(p: Partial<LiveGameSnapshot> = {}): LiveGameSnapshot {
  return {
    v: 1,
    kind: 'game',
    state: 'live',
    gameId: 'x1',
    team: 'E2',
    sentAt: NOW,
    h: 0,
    createdAt: NOW - min(30),
    own: 'Feuerbach E2',
    opp: 'TSV Musterstadt',
    venue: 'home',
    ownColor: 'rot',
    oppColor: 'schwarz',
    schema: { sections: 2, sectionMinutes: 25 },
    clock: [['kickoff', NOW - min(7.5), 1] as [ClockEventType, number, number]],
    goals: [],
    shootout: null,
    drawSettled: false,
    ...p,
  };
}

const entry = (s: LiveGameSnapshot): BoardEntry => ({ snap: s, at: s.sentAt });
const e1 = (): string => 'E1';
const ctx = { me: 'Paul', now: NOW, serverNow: NOW, timeZone: TZ };

describe('ownTafel (FR-T30, FR-T32)', () => {
  it('027 US4-S2 Stand und Phase vom Handy, ohne Alter', () => {
    const t = ownTafel(game({ ...kicked(3.5), goals: [goal('a', 'own')] }), 'E1', 'Paul', NOW, { timeZone: TZ });
    expect(t.phase).toBe("1. Halbzeit · 4'"); // angefangene Minute
    expect(t.score).toBe('1:0');
    expect(t.home.name).toBe('Feuerbach E1');
    expect(t.away.name).toBe('FV Zuffenhausen');
    expect(t.mark).toEqual({ kind: 'live' });
    expect(t.freshness).toBeNull();
    expect(Object.values(t.ticker ?? {}).join('')).toBe('Du tickerst');
  });

  it('027 US4-S5 vor dem Anpfiff nach 026 FR-W17: "Beginnt", "–:–", keine Phase', () => {
    const t = ownTafel(game(), 'E1', 'Paul', NOW, { plannedAt: NOW + min(10), timeZone: TZ });
    expect(t.score).toBeNull();
    expect(t.phase).toBeNull();
    expect(t.mark).toEqual({ kind: 'begins', text: 'Beginnt 12:30 · in 10 Min' });
    expect(ownTafel(game(), 'E1', 'Paul', NOW).mark).toEqual({ kind: 'begins', text: 'Noch nicht angepfiffen' });
  });

  it('auch ein Spiel mit "Nicht live senden" baut eine Tafel (nur gesendete kommen hierher)', () => {
    expect(ownTafel(game({ ...kicked(2), live: false }), 'E1', '', NOW, { timeZone: TZ }).running).toBe(true);
  });
});

describe('ownGames (FR-T30, FR-T34, FR-T35)', () => {
  it('027 US4-S2 laufendes Spiel, das dieses Handy sendet', () => {
    const list = ownGames([game(kicked(4))], e1, { games: [] }, ctx);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: 'local', id: 'g1', team: 'E1' });
    expect(list[0]?.tafel.running).toBe(true);
  });

  it('027 US4-S7 beendet: entfällt; Elfmeterschießen läuft: bleibt', () => {
    const fin: Partial<Game> = {
      status: 'finished',
      clockEvents: [
        { type: 'kickoff', at: NOW - min(60), section: 1 },
        { type: 'sectionEnd', at: NOW - min(35), section: 1 },
        { type: 'kickoff', at: NOW - min(30), section: 2 },
        { type: 'fullTime', at: NOW - min(5), section: 2 },
      ],
    };
    expect(ownGames([game(fin)], e1, { games: [] }, ctx)).toEqual([]);
    const shootout = game({ ...fin, shootout: { first: 'own', shots: [], done: false } });
    const list = ownGames([shootout], e1, { games: [] }, ctx);
    expect(list).toHaveLength(1);
    expect(list[0]?.tafel.phase).toBe('Elfmeterschießen');
  });

  it('angepfiffen am Vortag ohne Schlusspfiff zählt als beendet (Spec 006 FR-L16)', () => {
    expect(ownGames([game(kicked(24 * 60))], e1, { games: [] }, ctx)).toEqual([]);
  });

  it('027 FR-T34 angelegt, nie angepfiffen: nur am Spieltag (am Vorabend angelegt zählt), danach nicht mehr', () => {
    const DAY = 24 * 60 * min(1);
    const ids = (games: Game[], c = ctx) => ownGames(games, e1, { games: [] }, c).map((o) => o.id);
    // Am Vorabend angelegt: gilt heute (Spec 006 US3-S12)
    expect(ids([game({ id: 'vorabend', createdAt: NOW - min(15 * 60) })])).toEqual(['vorabend']);
    // Vor zwei Tagen angelegt und nie angepfiffen: steht nicht mehr da
    expect(ids([game({ id: 'alt', createdAt: NOW - 2 * DAY })])).toEqual([]);
    // Heute angelegt, am nächsten Tag ohne Anpfiff: weg
    expect(ids([game({ id: 'gestern' })], { ...ctx, now: NOW + 2 * DAY, serverNow: NOW + 2 * DAY })).toEqual([]);
    // Lokal verloren, angelegt vor zwei Tagen: ebenso nicht
    const old = entry(snap({ gameId: 'x9', by: 'Paul', clock: [], createdAt: NOW - 2 * DAY }));
    expect(ownGames([], e1, { games: [old] }, ctx)).toEqual([]);
  });

  it('beendete Spiele der Historie werden gar nicht erst aufbereitet (keine Tafel)', () => {
    const sends = vi.fn(e1);
    const fin = game({ status: 'finished', clockEvents: [{ type: 'kickoff', at: NOW - min(60), section: 1 }] });
    expect(ownGames([fin], sends, { games: [] }, ctx)).toEqual([]);
    expect(sends).not.toHaveBeenCalled();
  });

  it('übergeben, nicht sendend (andere Mannschaft, "Nicht live senden"): kein "Dein Spiel"', () => {
    const sends = (g: Game): string | null => (g.live === false || g.ownTeam.endsWith('E3') ? null : 'E1');
    const games = [
      game({ id: 'a', liveHandedOver: true }),
      game({ id: 'b', live: false }),
      game({ id: 'c', ownTeam: 'Sportvg Feuerbach E3' }),
    ];
    expect(ownGames(games, sends, { games: [] }, ctx)).toEqual([]);
  });

  it('027 US4-S10 zwei Spiele: neuestes zuerst', () => {
    const older = game({ id: 'old', createdAt: NOW - min(40) });
    const newer = game({ id: 'new', createdAt: NOW - min(2) });
    expect(ownGames([older, newer], e1, { games: [] }, ctx).map((o) => o.id)).toEqual(['new', 'old']);
  });

  it('027 US4-S10 FR-T35 laufende vor noch nicht angepfiffenen, je neuestes zuerst', () => {
    const games = [
      game({ id: 'laeuft-alt', createdAt: NOW - min(50), ...kicked(20) }),
      game({ id: 'wartet-neu', createdAt: NOW - min(1) }),
      game({ id: 'laeuft-neu', createdAt: NOW - min(30), ...kicked(5) }),
      game({ id: 'wartet-alt', createdAt: NOW - min(20) }),
    ];
    expect(ownGames(games, e1, { games: [] }, ctx).map((o) => o.id)).toEqual([
      'laeuft-neu',
      'laeuft-alt',
      'wartet-neu',
      'wartet-alt',
    ]);
  });

  it('027 US4-S5 vor dem Anpfiff mit Planzeit (Planspiel mit derselben Kennung)', () => {
    const plannedAt = (team: string, id: string): number | null =>
      team === 'E1' && id === 'g1' ? NOW + min(10) : null;
    const [own] = ownGames([game()], e1, { games: [] }, { ...ctx, plannedAt });
    expect(own?.tafel.mark).toEqual({ kind: 'begins', text: 'Beginnt 12:30 · in 10 Min' });
  });

  it('027 US4-S8 FR-T34 lokal verloren: Stand im Dienst mit gemerktem Namen', () => {
    const lost = entry(snap({ gameId: 'x1', by: 'Paul', goals: [] }));
    const list = ownGames([], e1, { games: [lost] }, ctx);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: 'lost', id: 'x1', team: 'E2' });
    expect(list[0]?.kind === 'lost' && list[0].entry).toBe(lost);
    expect(list[0]?.tafel.phase).toBe("1. Halbzeit · 8'");
  });

  it('lokal verloren: angelegt zählt, mit Planzeit', () => {
    const created = entry(snap({ gameId: 'x2', by: 'Paul', clock: [] }));
    const plannedAt = (): number => NOW + min(30);
    const [own] = ownGames([], e1, { games: [created] }, { ...ctx, plannedAt });
    expect(own?.tafel.mark).toEqual({ kind: 'begins', text: 'Beginnt 12:50 · in 30 Min' });
  });

  it('lokal verloren gilt nicht: anderer Name, Trainer, ohne Namen, beendet, hier vorhanden', () => {
    const board = {
      games: [
        entry(snap({ gameId: 'a', by: 'Anna' })),
        entry(snap({ gameId: 'b', by: 'Paul', tr: 1 })),
        entry(snap({ gameId: 'c' })),
        entry(
          snap({
            gameId: 'd',
            by: 'Paul',
            clock: [
              ['kickoff', NOW - min(60), 1],
              ['sectionEnd', NOW - min(35), 1],
              ['kickoff', NOW - min(30), 2],
              ['fullTime', NOW - min(5), 2],
            ],
          }),
        ),
        entry(snap({ gameId: 'g1', by: 'Paul' })),
      ],
    };
    // g1 liegt hier (übergeben): weder lokal noch verloren.
    expect(ownGames([game({ liveHandedOver: true })], e1, board, ctx)).toEqual([]);
    // Ohne gemerkten Namen gibt es den Fall nicht.
    expect(ownGames([], e1, { games: [entry(snap({ by: 'Paul' }))] }, { ...ctx, me: '' })).toEqual([]);
  });
});
