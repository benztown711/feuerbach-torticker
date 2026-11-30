import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGame, endSection, kickoff } from '../../src/domain/game';
import { addGoal } from '../../src/domain/goals';
import type { LiveGameSnapshot, LiveSnapshot } from '../../src/domain/live-snapshot';
import { setLive, startPrivate } from '../../src/domain/live-snapshot';
import { handOver } from '../../src/domain/live-takeover';
import { parseAck, tickerKey } from '../../src/domain/ticker-status';
import type { Game, LiveSpieltag, Player } from '../../src/domain/types';
import type { MessageParts } from '../../src/platform/live-crypto';
import {
  HEARTBEAT_MS,
  LiveSender,
  MIN_GAP_MS,
  RESEND_CREATED_MAX_AGE_MS,
  RESEND_CREATED_MS,
  WAIT_AFTER_MS,
} from '../../src/platform/live-sender';

const T0 = Date.UTC(2026, 10, 7, 9, 0, 0);
const E1_NAME = 'Sportvg Feuerbach E1';
const players: Player[] = [{ id: 'p1', name: 'Max', number: 7, deletedAt: null }];

const cred = (key: string, name: string, sends: boolean) => ({
  key,
  name,
  homeColor: 'rot',
  awayColor: 'schwarz',
  leadKey: { d: `d-${key}`, x: 'x', y: 'y' },
  cert: { d: `cert-${key}`, s: 's' },
  sends,
});
const live: LiveSpieltag = {
  v: 1,
  topic: 'abcdefghijklmnopqrstuv',
  viewKey: 'view',
  orgPub: 'org',
  config: { d: '{"title":"Unser Spieltag"}', s: 's' },
  teams: [cred('E1', 'Sportvg Feuerbach E1', true), cred('E2', 'Sportvg Feuerbach E2', false)],
  createdAt: T0,
};

function newGame(ownTeam = 'Sportvg Feuerbach E1', id = 'g1'): Game {
  return createGame(
    {
      ownTeam,
      opponent: 'TSV Musterstadt',
      venue: 'home',
      schema: { sections: 2, sectionMinutes: 25 },
      ownColor: 'rot',
      oppColor: 'schwarz',
    },
    { id, now: Date.now() },
  );
}

/** Fake-Abhängigkeiten: "Versiegeln" liefert lesbares JSON, Senden zeichnet auf. */
function setup(
  o: {
    online?: boolean;
    big?: boolean;
    live?: LiveSpieltag;
    isRecent?: (game: Game) => Promise<boolean>;
    acks?: Map<string, string>;
  } = {},
) {
  const sent: { topic: string; parts: MessageParts & { snap: LiveSnapshot } }[] = [];
  const attempts: number[] = [];
  let online = o.online ?? true;
  const hidden = { value: false };
  const visCbs = new Set<() => void>();
  const netCbs = new Set<() => void>();
  // Spec 025: Bestätigungs-Einträge wie in `localStorage` (Text je Spiel).
  const acks = o.acks ?? new Map<string, string>();
  let failWrites = false;
  let reads = 0;
  const sender = new LiveSender(o.live ?? live, {
    acks: {
      read: (id) => {
        reads += 1;
        return acks.get(id) ?? null;
      },
      write: (id, text) => {
        if (failWrites) throw new Error('privates Surfen');
        acks.set(id, text);
      },
      remove: (id) => void acks.delete(id),
      ids: () => [...acks.keys()],
    },
    onOnline: (cb) => {
      netCbs.add(cb);
      return () => netCbs.delete(cb);
    },
    now: () => Date.now(),
    getPlayers: async () => players,
    seal: async (_key, parts) => {
      const text = JSON.stringify({ ...parts, snap: JSON.parse(parts.content as string) });
      return o.big && parts.config ? 'x'.repeat(5000) : text;
    },
    publish: async (target, team, snap, text) => {
      attempts.push(Date.now() - T0);
      if (!online) return false;
      // Spec 007: Ordnungsangaben (Spiel, Mannschaft, h, sentAt, Zustand) aus demselben Stand, der versiegelt wurde
      // (bei zu großen Meldungen ohne Namen), mit dem Schlüssel der Mannschaft des Spiels.
      const parts = JSON.parse(text) as MessageParts & { snap: LiveSnapshot };
      const order = (x: LiveSnapshot) => [x.gameId, x.team, x.h, x.sentAt, x.state];
      if (JSON.stringify(order(snap)) !== JSON.stringify(order(parts.snap)) || team.key !== snap.team)
        throw new Error('Ordnungsangaben passen nicht zur Meldung');
      sent.push({ topic: target.topic, parts });
      return true;
    },
    ...(o.isRecent ? { isRecent: o.isRecent } : {}),
    visibility: {
      hidden: () => hidden.value,
      onChange: (cb) => {
        visCbs.add(cb);
        return () => visCbs.delete(cb);
      },
    },
  });
  const snaps = () => sent.map((s) => s.parts.snap);
  return {
    sender,
    sent,
    attempts,
    snaps,
    acks,
    failWrites: () => (failWrites = true),
    reads: () => reads,
    /** Das Handy meldet wieder Netz (Ereignis `online`). */
    goOnline: () => {
      online = true;
      for (const cb of netCbs) cb();
    },
    setOnline: (v: boolean) => (online = v),
    setHidden: (v: boolean) => {
      hidden.value = v;
      for (const cb of visCbs) cb();
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => vi.useRealTimers());

describe('006 FR-L06 SC-L01 Lead-Handy sendet automatisch (research.md R-L3)', () => {
  it('sendet ab dem Anlegen den Stand eines Spiels der gekoppelten Mannschaft, signiert mit dem Lead-Schlüssel', async () => {
    const t = setup();
    t.sender.handle({ kind: 'put', game: newGame() });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.sent).toHaveLength(1);
    expect(t.sent[0]?.topic).toBe(live.topic);
    expect(t.sent[0]?.parts).toMatchObject({ leadKey: { d: 'd-E1' }, cert: { d: 'cert-E1' }, config: live.config });
    expect(t.snaps()[0]).toMatchObject({ state: 'live', gameId: 'g1', team: 'E1', own: 'Feuerbach E1', sentAt: T0 });
    t.sender.stop();
  });

  it('ignoriert andere Mannschaften und Mannschaften, für die ein anderes Handy sendet (FR-L06, US2-S5)', async () => {
    const t = setup();
    t.sender.handle({ kind: 'put', game: newGame('Sportvg Feuerbach E2') });
    t.sender.handle({ kind: 'put', game: newGame('Sportvg Feuerbach E3') });
    t.sender.handle({ kind: 'delete', id: 'unbekannt' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.sent).toHaveLength(0);
    expect(t.sender.status('g1')).toBeNull();
    t.sender.stop();
  });

  it('FR-L04 Trainer-Handy sendet je Spiel für jede Mannschaft des Live-Spieltags, ohne Umstellen', async () => {
    const t = setup({ live: { ...live, orgKey: { d: 'org', x: 'x', y: 'y' } } });
    t.sender.handle({ kind: 'put', game: newGame('Sportvg Feuerbach E2', 'g2') });
    t.sender.handle({ kind: 'put', game: newGame('Sportvg Feuerbach E3', 'g3') });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.snaps().map((s) => [s.gameId, s.team])).toEqual([['g2', 'E2']]);
    expect(t.sent[0]?.parts).toMatchObject({ leadKey: { d: 'd-E2' }, cert: { d: 'cert-E2' } });
    t.sender.stop();
  });

  it('FR-L09 "Live aufs Dashboard" beim Anlegen aus: nichts senden, Status "off"; einschalten sendet', async () => {
    const t = setup();
    const g = startPrivate(newGame());
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.sent).toHaveLength(0);
    expect(t.sender.status('g1')).toBe('off');
    t.sender.handle({ kind: 'put', game: setLive(g, true) });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.snaps().map((s) => s.state)).toEqual(['live']);
    t.sender.stop();
  });

  it('FR-L09 nie gesendetes Spiel löschen schickt nichts, auch nach einem Neustart', async () => {
    const t = setup();
    const g = startPrivate(newGame());
    t.sender.handle({ kind: 'put', game: g });
    t.sender.handle({ kind: 'delete', id: g.id, game: g });
    const fresh = setup();
    fresh.sender.handle({ kind: 'delete', id: 'g9', game: { ...startPrivate(newGame()), id: 'g9' } });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(t.sent).toHaveLength(0);
    expect(fresh.sent).toHaveLength(0);
    t.sender.stop();
    fresh.sender.stop();
  });

  it('FR-L24 übernommenes Spiel: nichts mehr senden, auch kein "off" und beim Löschen kein "deleted"', async () => {
    const t = setup();
    const g = kickoff(newGame(), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.sent).toHaveLength(1);
    const handed = handOver(g);
    t.sender.handle({ kind: 'put', game: handed });
    expect(t.sender.status(g.id)).toBe('handed');
    expect(t.sender.statusFor(handed)).toBe('handed');
    expect(setup().sender.statusFor(handed)).toBe('handed');
    t.sender.handle({ kind: 'delete', id: g.id, game: handed });
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 2);
    expect(t.sent).toHaveLength(1);
    t.sender.stop();
  });

  it('025 FR-F06 FR-F14 "Nur auf diesem Handy lassen": nie senden, kein Lebenszeichen, kein Grabstein; "Live schalten" sendet', async () => {
    const t = setup();
    const g: Game = { ...kickoff(newGame(), T0), localOnly: true };
    t.sender.handle({ kind: 'put', game: g });
    expect(t.sender.progress(g.id).pending).toBeNull();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 2);
    t.setHidden(true);
    t.setHidden(false);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    t.sender.handle({ kind: 'delete', id: g.id, game: g });
    // auch nach einem Neustart (Sender kennt das Spiel noch nicht)
    const fresh = setup();
    fresh.sender.handle({ kind: 'delete', id: g.id, game: g });
    fresh.sender.resume([g]);
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);
    expect(t.sent).toHaveLength(0);
    expect(fresh.sent).toHaveLength(0);
    // ein Spiel, das gesendet wurde und dann bewusst lokal wird, sendet nichts mehr (auch kein "off")
    const s2 = setup();
    const h = kickoff(newGame('Sportvg Feuerbach E1', 'g2'), T0);
    s2.sender.handle({ kind: 'put', game: h });
    await vi.advanceTimersByTimeAsync(0);
    s2.sender.handle({ kind: 'put', game: { ...h, localOnly: true } });
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 2);
    s2.sender.handle({ kind: 'delete', id: h.id, game: { ...h, localOnly: true } });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(s2.snaps().map((x) => x.state)).toEqual(['live']);
    // "Live schalten" (ohne localOnly, live: true) sendet sofort
    const rest: Game = { ...g, live: true };
    delete rest.localOnly;
    t.sender.handle({ kind: 'put', game: rest });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.snaps().map((x) => x.state)).toEqual(['live']);
    t.sender.stop();
    fresh.sender.stop();
    s2.sender.stop();
  });

  it('übernommenes Spiel sendet mit dem Übergabezähler, auch beim Löschen', async () => {
    const t = setup();
    const g = { ...newGame(), liveTakeover: 2 };
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.snaps()[0]?.h).toBe(2);
    t.sender.handle({ kind: 'delete', id: g.id, game: g });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.snaps().map((s) => [s.state, s.h])).toEqual([
      ['live', 2],
      ['deleted', 2],
    ]);
    t.sender.stop();
  });

  it('FR-L09 "Nicht live senden" ohne Netz, dann Neustart: "off" wird trotzdem gesendet', async () => {
    const t = setup();
    t.sender.handle({ kind: 'put', game: setLive(newGame(), false) });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.snaps().map((s) => s.state)).toEqual(['off']);
    t.sender.stop();
  });

  it('höchstens eine Sendung je 5 s, mit dem jeweils letzten Stand (kein Rückstau, FR-L07)', async () => {
    const t = setup();
    let g = kickoff(newGame(), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    // drei Tore innerhalb von 5 s nach der ersten Sendung
    const sides = ['own', 'opp', 'own'] as const;
    for (let i = 0; i < 3; i++) {
      await vi.advanceTimersByTimeAsync(1000);
      g = addGoal(g, sides[i]!, Date.now(), () => `goal${i}`).game;
      t.sender.handle({ kind: 'put', game: g });
    }
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS - 3000 - 1);
    expect(t.sent).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(t.sent).toHaveLength(2);
    expect((t.snaps()[1] as LiveGameSnapshot).goals).toHaveLength(3);
    t.sender.stop();
  });

  it('ohne Netz: Erfassung unberührt, Status "wait" nach 30 s, Wiederholung nach 5, 10, 20, 30 s (FR-L07, FR-L08)', async () => {
    const t = setup({ online: false });
    const g = kickoff(newGame(), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.sender.status('g1')).toBe('on');
    await vi.advanceTimersByTimeAsync(WAIT_AFTER_MS + 1);
    expect(t.sender.status('g1')).toBe('wait');
    await vi.advanceTimersByTimeAsync(100_000 - WAIT_AFTER_MS - 1);
    // Versuche bei 0, dann nach 5, 10, 20 und danach alle 30 s
    expect(t.attempts.map((ms) => ms / 1000)).toEqual([0, 5, 15, 35, 65, 95]);
    t.setOnline(true);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(t.sent).toHaveLength(1);
    expect(t.sender.status('g1')).toBe('on');
    t.sender.stop();
  });

  it('Lebenszeichen alle 3 Minuten nur bei laufendem, angehaltenem oder pausiertem Spiel', async () => {
    const t = setup();
    let g = kickoff(newGame(), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    // Die Sendung nach dem Lebenszeichen ist ein eigener Timer im selben Moment.
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS + 1);
    expect(t.sent).toHaveLength(2);
    g = endSection(kickoff(endSection(g, Date.now()), Date.now() + 1000), Date.now() + 2000);
    expect(g.status).toBe('finished');
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    const before = t.sent.length;
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 2);
    expect(t.sent).toHaveLength(before);
    t.sender.stop();
  });

  it('Rückkehr in den Vordergrund sendet laufende Spiele sofort erneut', async () => {
    const t = setup();
    t.sender.handle({ kind: 'put', game: kickoff(newGame(), T0) });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    t.setHidden(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.sent).toHaveLength(1);
    t.setHidden(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.sent).toHaveLength(2);
    t.sender.stop();
  });

  it('US2-S10 Rückkehr in den Vordergrund sendet angelegte Spiele erneut, höchstens einmal je Stunde', async () => {
    const t = setup();
    const g = newGame();
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.sent).toHaveLength(1);
    // Kein Lebenszeichen für angelegte Spiele, und innerhalb einer Stunde nach der Sendung nichts.
    await vi.advanceTimersByTimeAsync(RESEND_CREATED_MS - 1000);
    t.setHidden(true);
    t.setHidden(false);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(1);
    t.setHidden(true);
    await vi.advanceTimersByTimeAsync(1000);
    t.setHidden(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(t.snaps().map((s) => [s.state, (s as LiveGameSnapshot).clock.length])).toEqual([
      ['live', 0],
      ['live', 0],
    ]);
    // Die neue Sendung zählt: in der nächsten Stunde wieder nichts.
    t.setHidden(true);
    t.setHidden(false);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(2);
    t.sender.stop();
  });

  it('US2-S10 längst vergessene angelegte Spiele (älter als zwei Tage) gehen nicht erneut hinaus', async () => {
    const t = setup();
    t.sender.handle({ kind: 'put', game: newGame() });
    await vi.advanceTimersByTimeAsync(RESEND_CREATED_MAX_AGE_MS + 1000);
    const before = t.sent.length;
    t.setHidden(true);
    t.setHidden(false);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(before);
    t.sender.stop();
  });

  it('US2-S10 private, nicht live gesendete und übernommene Spiele kommen beim Zurückkehren nicht erneut', async () => {
    const t = setup();
    const quiet = [
      startPrivate(newGame(E1_NAME, 'privat')),
      setLive(newGame(E1_NAME, 'aus'), false),
      handOver(newGame(E1_NAME, 'abgegeben')),
    ];
    for (const game of quiet) t.sender.handle({ kind: 'put', game });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    const before = t.sent.length;
    await vi.advanceTimersByTimeAsync(RESEND_CREATED_MS + 1000);
    t.setHidden(true);
    t.setHidden(false);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(before);
    t.sender.stop();
  });

  it('"Nicht live senden" sendet off, Löschen sendet deleted (US2-S6, US2-S7)', async () => {
    const t = setup();
    const g = kickoff(newGame(), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    t.sender.handle({ kind: 'put', game: setLive(g, false) });
    expect(t.sender.status('g1')).toBe('off');
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.snaps()[1]).toMatchObject({ state: 'off', gameId: 'g1', team: 'E1' });
    // ausgenommene Spiele bekommen kein Lebenszeichen
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);
    expect(t.sent).toHaveLength(2);
    t.sender.handle({ kind: 'delete', id: 'g1' });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.snaps()[2]).toMatchObject({ state: 'deleted', gameId: 'g1', team: 'E1' });
    expect(t.sender.status('g1')).toBeNull();
    t.sender.stop();
  });

  it('Löschen eines noch nicht gesehenen Spiels (nach Neustart) schickt trotzdem deleted', async () => {
    const t = setup();
    t.sender.handle({ kind: 'delete', id: 'alt', game: newGame(E1_NAME, 'alt') });
    t.sender.handle({ kind: 'delete', id: 'fremd', game: newGame('Sportvg Feuerbach E3', 'fremd') });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.snaps()).toEqual([expect.objectContaining({ state: 'deleted', gameId: 'alt', team: 'E1' })]);
    t.sender.stop();
  });

  it('nicht mehr gekoppelte Mannschaft: kein Lebenszeichen mehr, Spiel vergessen', async () => {
    const t = setup();
    t.sender.handle({ kind: 'put', game: kickoff(newGame(), T0) });
    await vi.advanceTimersByTimeAsync(0);
    t.sender.updateLive({ ...live, teams: [cred('E2', 'Sportvg Feuerbach E2', true)] });
    expect(t.sender.status('g1')).toBeNull();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 2);
    expect(t.sent).toHaveLength(1);
    t.sender.stop();
  });

  it('alte, beendete Spiele aus der Zeit vor der Kopplung werden nicht gesendet', async () => {
    const t = setup();
    vi.setSystemTime(T0 - 86_400_000);
    const old = endSection(
      kickoff(
        createGame(
          {
            ownTeam: E1_NAME,
            opponent: 'X',
            venue: 'home',
            schema: { sections: 1, sectionMinutes: 10 },
            ownColor: 'rot',
            oppColor: 'schwarz',
          },
          { id: 'alt', now: Date.now() },
        ),
        Date.now(),
      ),
      Date.now() + 1000,
    );
    vi.setSystemTime(T0);
    t.sender.handle({ kind: 'put', game: old });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(0);
    t.sender.stop();
  });

  it('nach stop() keine weiteren Sendungen, auch keine Wiederholungen', async () => {
    const t = setup({ online: false });
    t.sender.handle({ kind: 'put', game: kickoff(newGame(), T0) });
    await vi.advanceTimersByTimeAsync(0);
    t.sender.stop();
    t.setOnline(true);
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);
    expect(t.sent).toHaveLength(0);
  });

  it('Spiel wechselt auf eine nicht gekoppelte Mannschaft: wird vergessen', async () => {
    const t = setup();
    const g = kickoff(newGame(), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    t.sender.handle({ kind: 'put', game: { ...g, ownTeam: 'Sportvg Feuerbach E3' } });
    expect(t.sender.status('g1')).toBeNull();
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS);
    expect(t.sent).toHaveLength(1);
    t.sender.stop();
  });

  it('zu große Meldung: ohne Konfiguration und ohne Namen; neue Kopplung wird übernommen', async () => {
    const t = setup({ big: true });
    let g = kickoff(newGame(), T0);
    g = addGoal(g, 'own', T0 + 60_000, () => 'a').game;
    g = {
      ...g,
      goals: g.goals.map((x) => ({ ...x, scorer: { kind: 'player' as const, playerId: 'p1' } })),
      shootout: {
        first: 'own',
        done: false,
        shots: [{ side: 'own', hit: true, who: { kind: 'player', playerId: 'p1' }, at: T0 }],
      },
    };
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.sent[0]?.parts.config).toBeUndefined();
    expect((t.snaps()[0] as LiveGameSnapshot).goals[0]?.who).toBeNull();
    expect((t.snaps()[0] as LiveGameSnapshot).shootout?.shots).toEqual([['own', true, null]]);
    t.sender.updateLive({ ...live, teams: [cred('E3', 'Sportvg Feuerbach E3', true)] });
    t.sender.handle({ kind: 'put', game: newGame('Sportvg Feuerbach E3', 'g3') });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.snaps().at(-1)).toMatchObject({ gameId: 'g3', team: 'E3' });
    t.sender.stop();
  });

  it('Statusänderungen werden gemeldet; Abmelden wirkt', async () => {
    const t = setup();
    const seen = vi.fn();
    const off = t.sender.onStatus(seen);
    t.sender.handle({ kind: 'put', game: newGame() });
    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toHaveBeenCalled();
    off();
    seen.mockClear();
    t.sender.handle({ kind: 'put', game: newGame() });
    expect(seen).not.toHaveBeenCalled();
    t.sender.stop();
  });
});

describe('017 FR-C06 Korrekturen alter Spiele bleiben lokal (research.md R-C2)', () => {
  const finished = (id: string, goals = 0): Game => {
    let g = kickoff(newGame(E1_NAME, id), T0);
    for (let i = 0; i < goals; i++) g = addGoal(g, 'own', T0 + (i + 1) * 60_000, () => `${id}-t${i}`).game;
    return finish(g);
  };
  /** 2 × 25: Pausenpfiff, Anpfiff 2. Halbzeit, Schlusspfiff. */
  const finish = (g: Game): Game =>
    endSection(kickoff(endSection(g, T0 + 26 * 60_000), T0 + 30 * 60_000), T0 + 31 * 60_000);

  it('beendetes, in dieser Sitzung unbekanntes Spiel geht nur hinaus, wenn es zu den jüngsten gehört', async () => {
    const isRecent = vi.fn(async (g: Game) => g.id === 'neu');
    const t = setup({ isRecent });
    t.sender.handle({ kind: 'put', game: finished('alt', 1) });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(0);
    t.sender.handle({ kind: 'put', game: finished('neu', 1) });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.snaps().map((x) => x.gameId)).toEqual(['neu']);
    expect(isRecent).toHaveBeenCalledTimes(2);
    t.sender.stop();
  });

  it('in dieser Sitzung schon gesendetes Spiel braucht keine Prüfung', async () => {
    const isRecent = vi.fn(async () => false);
    const t = setup({ isRecent });
    const g = kickoff(newGame(E1_NAME, 'heute'), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    t.sender.handle({ kind: 'put', game: finish(g) });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(2);
    expect(isRecent).not.toHaveBeenCalled();
    t.sender.stop();
  });

  it('zwei schnelle Korrekturen während der Prüfung: der neueste Stand geht hinaus; Löschen bricht ab', async () => {
    let answer: (v: boolean) => void = () => undefined;
    const isRecent = vi.fn(() => new Promise<boolean>((r) => (answer = r)));
    const t = setup({ isRecent });
    t.sender.handle({ kind: 'put', game: finished('neu', 1) });
    t.sender.handle({ kind: 'put', game: finished('neu', 2) });
    answer(true);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(isRecent).toHaveBeenCalledTimes(1);
    expect(t.snaps().map((x) => (x as LiveGameSnapshot).goals?.length)).toEqual([2]);

    const weg = finished('weg', 1);
    t.sender.handle({ kind: 'put', game: weg });
    t.sender.handle({ kind: 'delete', id: 'weg', game: weg });
    answer(true);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(
      t
        .snaps()
        .filter((x) => x.gameId === 'weg')
        .map((x) => x.state),
    ).toEqual(['deleted']);
    t.sender.stop();
  });

  it('neuerer, nicht beendeter Stand während der Prüfung: die Prüfung schickt keinen älteren nach', async () => {
    let answer: (v: boolean) => void = () => undefined;
    const t = setup({ isRecent: () => new Promise<boolean>((r) => (answer = r)) });
    const done = finished('zurück', 1);
    t.sender.handle({ kind: 'put', game: done });
    // "Schlusspfiff zurücknehmen": das Spiel läuft wieder und geht direkt hinaus.
    const running = { ...done, status: 'running' as const, finalScore: null };
    t.sender.handle({ kind: 'put', game: running });
    answer(true);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(1);
    t.sender.stop();
  });

  it('nicht jüngstes Spiel: weitere Korrekturen prüfen nicht erneut', async () => {
    const isRecent = vi.fn(async () => false);
    const t = setup({ isRecent });
    t.sender.handle({ kind: 'put', game: finished('alt', 1) });
    await vi.advanceTimersByTimeAsync(0);
    t.sender.handle({ kind: 'put', game: finished('alt', 2) });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(isRecent).toHaveBeenCalledTimes(1);
    expect(t.sent).toHaveLength(0);
    t.sender.stop();
  });
});

describe('017 FR-C20 "Ergebnis teilen" sendet nichts Neues', () => {
  it('nur sharedAt geändert: keine weitere Sendung', async () => {
    const t = setup();
    const g = kickoff(newGame(E1_NAME, 'geteilt'), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    t.sender.handle({ kind: 'put', game: { ...g, sharedAt: T0 + 1000 } });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(1);
    t.sender.handle({ kind: 'put', game: addGoal({ ...g, sharedAt: T0 + 1000 }, 'own', T0 + 2000, () => 'x').game });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(2);
    t.sender.stop();
  });
});

describe('017 Fehlerbehebung: vor der Kopplung angelegt, danach gespielt (R-C7)', () => {
  /** Spiel am Vorabend aus dem Spielplan angelegt, Handy erst vor dem Anpfiff gekoppelt (T0). */
  const preparedEarlier = (id: string): Game => {
    vi.setSystemTime(T0 - 12 * 60 * 60_000);
    const g = newGame(E1_NAME, id);
    vi.setSystemTime(T0);
    return g;
  };

  it('Korrektur nach einem Neustart geht hinaus, wenn das Spiel erst nach der Kopplung beendet wurde', async () => {
    const isRecent = vi.fn(async () => true);
    const t = setup({ isRecent });
    let g = kickoff(preparedEarlier('vorabend'), T0 + 60_000);
    g = endSection(kickoff(endSection(g, T0 + 26 * 60_000), T0 + 30 * 60_000), T0 + 56 * 60_000);
    vi.setSystemTime(T0 + 10 * 60 * 60_000);
    // Neue Sitzung: der Sender kennt das Spiel nicht; die Korrektur kommt als erste Änderung.
    t.sender.handle({ kind: 'put', game: addGoal(g, 'own', T0 + 20 * 60_000, () => 'nachgetragen').game });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.snaps().map((x) => x.gameId)).toEqual(['vorabend']);
    t.sender.stop();
  });

  it('vor der Kopplung schon beendet (z. B. aus einer Sicherung): weiterhin nicht senden', async () => {
    const t = setup({ isRecent: async () => true });
    vi.setSystemTime(T0 - 24 * 60 * 60_000);
    let g = kickoff(newGame(E1_NAME, 'sicherung'), Date.now());
    g = endSection(kickoff(endSection(g, Date.now() + 1000), Date.now() + 2000), Date.now() + 3000);
    vi.setSystemTime(T0 + 60_000);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.sent).toHaveLength(0);
    t.sender.stop();
  });
});

describe('025 US2 US3 Fortschritt und Bestätigungs-Eintrag (research.md R-03, R-05)', () => {
  const ack = (t: ReturnType<typeof setup>, id = 'g1') => parseAck(t.acks.get(id) ?? null);

  it('progress: offene Sendung mit Inhaltsschlüssel und Beginn, danach der Bestätigungs-Eintrag', async () => {
    const t = setup();
    let g = kickoff(newGame(), T0);
    g = addGoal(g, 'own', T0 + 1000, () => 'tor-1').game;
    t.sender.handle({ kind: 'put', game: g });
    expect(t.sender.progress('g1')).toEqual({ pending: { key: tickerKey(g, 'E1'), since: T0 }, ack: null });
    await vi.advanceTimersByTimeAsync(0);
    const r = t.sender.progress('g1');
    expect(r.pending).toBeNull();
    expect(r.ack).toMatchObject({ key: tickerKey(g, 'E1'), firstAt: T0, ackAt: T0, goals: ['tor-1'], score: [1, 0] });
    expect(ack(t)).toEqual(r.ack);
    expect(t.sender.keyFor(g)).toBe(tickerKey(g, 'E1'));
    expect(t.sender.keyFor(newGame('Sportvg Feuerbach E3'))).toBeNull();
    expect(t.sender.progress('unbekannt')).toEqual({ pending: null, ack: null });
    t.sender.stop();
  });

  it('F16: "firstAt" ändert sich nicht bei Herzschlag oder Wiederholung, wohl aber bei neuem Inhalt', async () => {
    const t = setup();
    const g = kickoff(newGame(), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    t.sender.seen('g1', T0 + 2000);
    await vi.advanceTimersByTimeAsync(HEARTBEAT_MS + 1);
    expect(t.sent).toHaveLength(2);
    expect(ack(t)).toMatchObject({ firstAt: T0, seenAt: T0 + 2000, at: T0 + HEARTBEAT_MS + 1 });
    // derselbe Inhalt noch einmal (z. B. gemerktes Signal): kein neuer Inhalt
    t.sender.handle({ kind: 'put', game: { ...g, signalledThresholds: ['x'] } });
    expect(t.sender.progress('g1').pending?.key).toBe(ack(t)?.key);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(ack(t)?.firstAt).toBe(T0);
    const g2 = addGoal(g, 'opp', Date.now(), () => 'tor-2').game;
    t.sender.handle({ kind: 'put', game: g2 });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(ack(t)).toMatchObject({ key: tickerKey(g2, 'E1'), firstAt: Date.now(), seenAt: null });
    expect(ack(t)?.seenGoals).toEqual([]);
    t.sender.stop();
  });

  it('seen merkt das erste Echo und die gesehenen Tore; ohne Eintrag nichts', async () => {
    const t = setup();
    const g = addGoal(kickoff(newGame(), T0), 'own', T0 + 1, () => 'tor-1').game;
    t.sender.seen('g1', T0);
    expect(t.acks.size).toBe(0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    t.sender.seen('g1', T0 + 5);
    t.sender.seen('g1', T0 + 9);
    expect(ack(t)).toMatchObject({ seenAt: T0 + 5, seenGoals: ['tor-1'] });
    t.sender.stop();
  });

  it('Review #113: ein fehlender Eintrag wird nur einmal gelesen (der Spielbildschirm fragt viermal je Sekunde)', async () => {
    const t = setup();
    t.sender.progress('g1');
    t.sender.progress('g1');
    expect(t.reads()).toBe(1);
    t.sender.handle({ kind: 'put', game: kickoff(newGame(), T0) });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.sender.progress('g1').ack?.firstAt).toBe(T0);
    t.sender.stop();
  });

  it('Schreibfehler (privates Surfen) werden ignoriert, der Fortschritt bleibt in dieser Sitzung', async () => {
    const t = setup();
    t.failWrites();
    t.sender.handle({ kind: 'put', game: kickoff(newGame(), T0) });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.sent).toHaveLength(1);
    expect(t.sender.progress('g1').ack?.firstAt).toBe(T0);
    t.sender.seen('g1', T0 + 1);
    expect(t.sender.progress('g1').ack?.seenAt).toBe(T0 + 1);
    t.sender.stop();
  });

  it('nach einem Neustart steht der Eintrag wieder bereit; kaputte Einträge zählen nicht', async () => {
    const acks = new Map<string, string>();
    const t = setup({ acks });
    t.sender.handle({ kind: 'put', game: kickoff(newGame(), T0) });
    await vi.advanceTimersByTimeAsync(0);
    t.sender.stop();
    acks.set('kaputt', '{');
    const again = setup({ acks });
    expect(again.sender.progress('g1').ack?.firstAt).toBe(T0);
    expect(again.sender.progress('kaputt').ack).toBeNull();
    again.sender.stop();
  });

  it('Löschen und Grabsteine: Eintrag weg bzw. kein Eintrag für Grabsteine', async () => {
    const t = setup();
    const g = kickoff(newGame(), T0);
    t.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    t.sender.handle({ kind: 'delete', id: 'g1', game: g });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.snaps().at(-1)?.state).toBe('deleted');
    expect(t.acks.has('g1')).toBe(false);
    t.sender.stop();
  });

  it('SC-025-04: das Ereignis "online" löst sofort einen Versuch aus, nicht erst nach der Wartezeit', async () => {
    const t = setup({ online: false });
    t.sender.handle({ kind: 'put', game: kickoff(newGame(), T0) });
    await vi.advanceTimersByTimeAsync(0);
    expect(t.attempts).toEqual([0]);
    await vi.advanceTimersByTimeAsync(2000);
    t.goOnline();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.attempts).toEqual([0, 2000]);
    expect(t.sent).toHaveLength(1);
    // nichts offen: "online" sendet nichts
    t.goOnline();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.attempts).toHaveLength(2);
    t.sender.stop();
  });

  it('R-03 Start: sendet heute gesendete Spiele mit abweichendem Inhalt nach, auch beendete; räumt alte Einträge weg', async () => {
    const acks = new Map<string, string>();
    const first = setup({ acks, isRecent: async () => true });
    const g = kickoff(newGame(E1_NAME, 'beendet'), T0);
    first.sender.handle({ kind: 'put', game: g });
    await vi.advanceTimersByTimeAsync(0);
    const same = kickoff(newGame(E1_NAME, 'gleich'), T0);
    first.sender.handle({ kind: 'put', game: same });
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    first.sender.stop();
    // Endstand ging vor dem Neustart nicht mehr hinaus
    const done = endSection(kickoff(endSection(g, T0 + 1000), T0 + 2000), T0 + 3000);
    acks.set('weg', JSON.stringify({ ...parseAck(acks.get('gleich') ?? null), at: T0 }));
    acks.set('alt', JSON.stringify({ ...parseAck(acks.get('gleich') ?? null), at: T0 - 49 * 60 * 60_000 }));
    const t = setup({ acks, isRecent: async () => true });
    t.sender.resume([done, same, { ...same, id: 'alt' }]);
    await vi.advanceTimersByTimeAsync(MIN_GAP_MS);
    expect(t.snaps().map((s) => s.gameId)).toEqual(['beendet']);
    expect([...acks.keys()].sort()).toEqual(['beendet', 'gleich']);
    t.sender.stop();
  });
});
