import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveGameSnapshot } from '../../src/domain/live-snapshot';
import type { Game, LiveSpieltag } from '../../src/domain/types';
import type { OpenedMessage } from '../../src/platform/live-open';
import type { RelayTarget, SubscribeOptions } from '../../src/platform/relay';
import { forgetStartWatch, shareStartWatch, watchGame, watchLive, watchSpieltag } from '../../src/platform/live-watch';

const T0 = Date.UTC(2026, 10, 7, 9, 0, 0);
const live = {
  v: 1,
  topic: 'abcdefghijklmnopqrstuv',
  viewKey: 'k',
  orgPub: 'o',
  config: { d: JSON.stringify({ title: 'Unser Spieltag', teams: ['E1', 'E2'], iat: T0 }), s: 's' },
  teams: [],
  createdAt: T0,
} as LiveSpieltag;

const snap = (p: Partial<LiveGameSnapshot> = {}): LiveGameSnapshot => ({
  v: 1,
  kind: 'game',
  state: 'live',
  gameId: 'fremd',
  team: 'E2',
  sentAt: T0 + 60_000,
  h: 0,
  createdAt: T0 - 60_000,
  own: 'Feuerbach E2',
  opp: 'TSV Musterstadt',
  venue: 'home',
  ownColor: 'rot',
  oppColor: 'schwarz',
  schema: { sections: 2, sectionMinutes: 25 },
  clock: [['kickoff', T0, 1]],
  goals: [{ side: 'own', minute: 1, stoppage: null, section: 1, who: null, penalty: false, ownGoal: false }],
  shootout: null,
  drawSettled: false,
  ...p,
});

/** Fake-Verbindung: Meldungstext ist der Live-Stand als JSON. */
function fakeDeps() {
  let opts: SubscribeOptions | null = null;
  let seq = 0;
  const stop = vi.fn();
  return {
    stop,
    send: async (s: LiveGameSnapshot, time = (T0 + 60_000) / 1000) => {
      opts?.onMessage({ seq: ++seq, time, message: JSON.stringify(s) });
      await new Promise((r) => setTimeout(r, 0));
    },
    /** `hello` des Dienstes (Serverzeit), danach sind die gespeicherten Meldungen geprüft. */
    hello: async () => {
      opts?.onServerTime?.((T0 + 2 * 60_000) / 1000);
      await new Promise((r) => setTimeout(r, 0));
    },
    sendRaw: async (message: string) => {
      opts?.onMessage({ seq: ++seq, time: (T0 + 60_000) / 1000, message });
      await new Promise((r) => setTimeout(r, 0));
    },
    deps: {
      now: () => T0 + 2 * 60_000,
      storage: null,
      subscribe: (_t: RelayTarget, o: SubscribeOptions) => {
        opts = o;
        return stop;
      },
      open: async (_v: unknown, text: string): Promise<OpenedMessage> => ({
        content: JSON.parse(text) as unknown,
        cert: null,
        config: null,
      }),
    },
  };
}

describe('006 US6 Mithören', () => {
  it('FR-L22 FR-L23 erkennt ein laufendes Spiel eines anderen Handys und übernimmt es', async () => {
    const f = fakeDeps();
    const w = watchSpieltag(live, f.deps);
    expect(w.running('E2', [])).toBeNull();
    await f.send(snap());
    const r = w.running('E2', []);
    expect(r?.summary).toBe("Feuerbach E2 1:0 TSV Musterstadt · 3'");
    expect(w.running('E2', ['fremd'])).toBeNull();
    const g = w.takeover(r!.entry, 'Sportvg Feuerbach E2', [], () => 'id');
    expect([g.id, g.liveTakeover, g.goals.length]).toEqual(['fremd', 1, 1]);
    w.stop();
    expect(f.stop).toHaveBeenCalled();
  });

  it('FR-L24 meldet die Übernahme einmal je Übergabestand, nur wenn dieses Handy sendet, und hört beim Beenden auf', async () => {
    const f = fakeDeps();
    let game: Game | null = null;
    let team: string | null = 'E2';
    const taken = vi.fn();
    const w = watchGame(live, { team: () => team, current: () => game, onTakenOver: taken }, f.deps);
    await f.send(snap({ h: 1 }));
    expect(taken).not.toHaveBeenCalled();
    // Spiel geladen, sendet aber (noch) nicht
    game = { id: 'fremd', liveTakeover: 0 } as Game;
    team = null;
    w.check();
    expect(taken).not.toHaveBeenCalled();
    // sendet wieder: Prüfung ohne neue Meldung
    team = 'E2';
    w.check();
    expect(taken).toHaveBeenCalledTimes(1);
    await f.send(snap({ h: 2, sentAt: T0 + 63_000 }));
    expect(taken).toHaveBeenCalledTimes(1);
    // abgegeben: keine weitere Meldung
    game = { ...game, liveHandedOver: true };
    w.check();
    expect(taken).toHaveBeenCalledTimes(1);
    // selbst wieder übernommen (h 3), dann erneut abgelöst (h 4)
    game = { id: 'fremd', liveTakeover: 3 } as Game;
    await f.send(snap({ h: 3, sentAt: T0 + 64_000 }));
    expect(taken).toHaveBeenCalledTimes(1);
    await f.send(snap({ h: 4, sentAt: T0 + 65_000 }));
    expect(taken).toHaveBeenCalledTimes(2);
    w.stop();
    expect(f.stop).toHaveBeenCalled();
  });
});

describe('025 US2 Echo im Spielbildschirm (research.md R-01)', () => {
  const hooks = { team: () => 'E1', current: () => null, onTakenOver: () => undefined };

  it('loaded: erst wahr, wenn "hello" samt Meldungen geprüft ist (Konfiguration bekannt)', async () => {
    const f = fakeDeps();
    const w = watchGame(live, hooks, f.deps);
    expect(w.loaded()).toBe(false);
    await f.send(snap());
    expect(w.loaded()).toBe(false);
    await f.hello();
    expect(w.loaded()).toBe(true);
    w.stop();
  });

  it('entry: Stand dieses Spiels nach dem Filter, je Spiel und Mannschaft', async () => {
    const f = fakeDeps();
    const w = watchGame(live, hooks, f.deps);
    expect(w.entry('eigen', 'E1')).toBeNull();
    await f.send(snap({ gameId: 'eigen', team: 'E1', sentAt: T0 + 61_000 }));
    expect(w.entry('eigen', 'E1')?.snap.sentAt).toBe(T0 + 61_000);
    expect(w.entry('eigen', 'E2')).toBeNull();
    expect(w.entry('fremd', 'E1')).toBeNull();
    w.stop();
  });
});

describe('006 US6-S6 Mithören vor dem Anlegen', () => {
  afterEach(() => vi.useRealTimers());

  it('006 US6-S6 FR-L22 ready wartet auf den ersten Stand, höchstens die angegebene Zeit', async () => {
    vi.useFakeTimers({ now: T0 });
    const f = fakeDeps();
    const w = watchSpieltag(live, f.deps);
    let done = false;
    void w.ready(3_000).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(2_999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    w.stop();
  });
});

describe('006 US4 andere Spiele', () => {
  it('heutige Spiele der anderen Mannschaften; neue Stände werden gemeldet', async () => {
    const f = fakeDeps();
    const w = watchGame(live, { team: () => null, current: () => null, onTakenOver: vi.fn() }, f.deps);
    const changed = vi.fn();
    const off = w.onChange(changed);
    expect(w.others('eigen', 'E1')).toEqual([]);
    await f.send(snap());
    expect(changed).toHaveBeenCalled();
    const first = w.others('eigen', 'E1');
    expect(first.map((c) => [c.key, c.score, c.phase])).toEqual([['E2', '1:0', "3'"]]);
    // gleicher Stand, gleiche Sekunde: dieselbe Liste ohne Neuberechnung
    expect(w.others('eigen', 'E1')).toBe(first);
    expect(w.others('fremd', 'E1')).toEqual([]);
    expect(w.others('eigen', 'E2')).toEqual([]);
    expect(w.serverNow()).toBe(T0 + 2 * 60_000);
    off();
    changed.mockClear();
    await f.send(snap({ sentAt: T0 + 70_000, goals: [] }));
    expect(changed).not.toHaveBeenCalled();
    expect(w.others('eigen', 'E1')[0]?.score).toBe('0:0');
    w.stop();
  });
});

describe('006 US5 Übersicht und Übernahme der Konfiguration', () => {
  it('zuletzt gesendet je Mannschaft; jüngere signierte Konfiguration geht an onConfig', async () => {
    const f = fakeDeps();
    const onConfig = vi.fn();
    const newer = { d: JSON.stringify({ title: 'Neu', teams: ['E1', 'E2'], iat: T0 + 1 }), s: 'sig' };
    const w = watchLive(live, {
      ...f.deps,
      onConfig,
      open: async (_v, text) =>
        text === 'config'
          ? { content: null, cert: null, config: JSON.parse(newer.d) as unknown, signedConfig: newer }
          : { content: JSON.parse(text) as unknown, cert: null, config: null },
    });
    const changed = vi.fn();
    w.onChange(changed);
    expect(w.sent('E2')).toBe('noch nichts gesendet');
    await f.send(snap());
    expect(w.sent('E2')).toMatch(/^zuletzt gesendet heute \d\d:\d\d Uhr$/);
    expect(changed).toHaveBeenCalled();
    await f.sendRaw('config');
    expect(onConfig).toHaveBeenCalledWith(newer);
    w.stop();
    expect(f.stop).toHaveBeenCalled();
  });
});

/** Fake-Dienst, der auch Verbindungszustand und Serverzeit meldet; zählt die Verbindungen. */
function startDeps() {
  const conns: { opts: SubscribeOptions; stop: ReturnType<typeof vi.fn> }[] = [];
  let seq = 0;
  const live = (): SubscribeOptions => conns[conns.length - 1]!.opts;
  return {
    conns,
    /** Verbindung steht, `hello` mit Serverzeit ist da; danach kommen die gespeicherten Meldungen. */
    hello: async () => {
      live().onState?.('live');
      live().onServerTime?.((T0 + 2 * 60_000) / 1000);
      await new Promise((r) => setTimeout(r, 0));
    },
    state: (s: 'connecting' | 'live' | 'offline') => live().onState?.(s),
    send: async (s: LiveGameSnapshot) => {
      live().onMessage({ seq: ++seq, time: (T0 + 60_000) / 1000, message: JSON.stringify(s) });
      await new Promise((r) => setTimeout(r, 0));
    },
    deps: {
      now: () => T0 + 2 * 60_000,
      storage: null,
      timeZone: 'Europe/Berlin',
      subscribe: (_t: RelayTarget, o: SubscribeOptions) => {
        const stop = vi.fn();
        conns.push({ opts: o, stop });
        return stop;
      },
      open: async (_v: unknown, text: string): Promise<OpenedMessage> => ({
        content: JSON.parse(text) as unknown,
        cert: null,
        config: null,
      }),
    },
  };
}

describe('028 US1-S11 S12 S13 FR-C09 FR-C10 Empfänger des Starts', () => {
  beforeEach(() => forgetStartWatch());

  const other = { ...live, topic: 'zzzzzzzzzzzzzzzzzzzzzz' } as LiveSpieltag;

  it('FR-C10 ohne shareStartWatch gibt es keine Verbindung', () => {
    const f = startDeps();
    expect(f.conns).toHaveLength(0);
  });

  it('ein Empfänger für drei Nutzer, Stopp erst beim letzten', () => {
    const f = startDeps();
    const a = shareStartWatch(live, f.deps);
    const b = shareStartWatch(live, f.deps);
    const c = shareStartWatch(live, f.deps);
    expect(f.conns).toHaveLength(1);
    a.stop();
    b.stop();
    expect(f.conns[0]!.stop).not.toHaveBeenCalled();
    c.stop();
    expect(f.conns[0]!.stop).toHaveBeenCalledTimes(1);
    // doppeltes Beenden eines Nutzers zählt nicht doppelt
    c.stop();
    expect(f.conns[0]!.stop).toHaveBeenCalledTimes(1);
  });

  it('FR-C09 nach dem Stopp (App im Hintergrund) bleibt die Tafel mit "Keine Verbindung · Stand von …" stehen, auch ohne Netz', async () => {
    const f = startDeps();
    const a = shareStartWatch(live, f.deps);
    await f.hello();
    await f.send(snap());
    expect(a.view([])?.board.kind).toBe('single');
    // Seite versteckt: der letzte Nutzer gibt den Empfänger frei
    a.stop();
    // wieder sichtbar, ohne Netz: neuer Empfänger, der nie "live" wird
    const b = shareStartWatch(live, f.deps);
    expect(f.conns).toHaveLength(2);
    f.state('offline');
    const v = b.view([]);
    expect(v).not.toBeNull();
    expect(v).toMatchObject({ offline: true, liveAt: T0 + 2 * 60_000 });
    b.stop();
  });

  it('ein neuer Empfänger ohne frühere Verbindung bleibt bei null (anderer Live-Spieltag, Neuladen)', () => {
    const f = startDeps();
    const a = shareStartWatch(live, f.deps);
    a.stop();
    const b = shareStartWatch(live, f.deps);
    expect(b.view([])).toBeNull();
    b.stop();
  });

  it('verschiedene Live-Spieltage haben je einen Empfänger', () => {
    const f = startDeps();
    const a = shareStartWatch(live, f.deps);
    const b = shareStartWatch(other, f.deps);
    expect(f.conns).toHaveLength(2);
    a.stop();
    b.stop();
  });

  it('S12 view() liefert null bis zum ersten geladenen Stand mit Verbindung', async () => {
    const f = startDeps();
    const w = shareStartWatch(live, f.deps);
    expect(w.view([])).toBeNull();
    // Verbindungsaufbau allein genügt nicht, auch nicht mit Stand aus dem Speicher
    f.state('connecting');
    expect(w.view([])).toBeNull();
    f.state('offline');
    expect(w.view([])).toBeNull();
    await f.hello();
    expect(w.view([])).toEqual({ board: { kind: 'none' }, offline: false, liveAt: T0 + 2 * 60_000 });
    w.stop();
  });

  it('S11 danach bleibt die Tafel bei Netzverlust mit offline und liveAt stehen, und kehrt ohne Neuladen zurück', async () => {
    const f = startDeps();
    const w = shareStartWatch(live, f.deps);
    await f.hello();
    await f.send(snap());
    expect(w.view([])).toMatchObject({ offline: false, board: { kind: 'single' } });
    f.state('offline');
    const off = w.view([]);
    expect(off).toMatchObject({ offline: true, liveAt: T0 + 2 * 60_000, board: { kind: 'single' } });
    f.state('live');
    expect(w.view([])?.offline).toBe(false);
    w.stop();
  });

  it('S12 ein Verlust vor dem ersten Rendern zählt: "gesehen" merkt sich auch der Empfang selbst', async () => {
    const f = startDeps();
    const w = shareStartWatch(live, f.deps);
    await f.hello();
    // zwischen zwei Zeichnungen: Verbindung weg, bevor view() je aufgerufen wurde
    f.state('offline');
    expect(w.view([])).toMatchObject({ offline: true });
    w.stop();
  });

  it('eigene Spiele fehlen in der Tafel, abgegebene nicht', async () => {
    const f = startDeps();
    const w = shareStartWatch(live, f.deps);
    await f.hello();
    await f.send(snap());
    expect(w.view(['fremd'])?.board.kind).toBe('none');
    expect(w.view([])?.board.kind).toBe('single');
    w.stop();
  });

  it('meldet Änderungen und gibt die Eltern-Spiele für "In deine Spiele übernehmen?"', async () => {
    const f = startDeps();
    const w = shareStartWatch(
      { ...live, teams: [{ key: 'E2', name: 'Sportvg Feuerbach E2', sends: true } as never] },
      f.deps,
    );
    const changed = vi.fn();
    const off = w.onChange(changed);
    await f.hello();
    expect(changed).toHaveBeenCalled();
    expect(w.parentGames([], [])).toEqual([]);
    off();
    w.stop();
  });
});
