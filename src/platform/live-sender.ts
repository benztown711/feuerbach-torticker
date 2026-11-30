import { kitOf, tickerSpieltag } from '../domain/live-parent';
import { buildSnapshot, tombstone, type LiveSnapshot, type SnapshotTicker } from '../domain/live-snapshot';
import { isRecentGame, isRetired, liveTeamFor, sendsFor } from '../domain/live-spieltag';
import { ackRecord, parseAck, tickerKey, type AckRecord } from '../domain/ticker-status';
import type { Game, LiveSpieltag, LiveTeamCred, Player, Settings } from '../domain/types';
import { getPlayers, getSettings, listGames, onGameWrite, type GameChange } from './db';
import { MAX_MESSAGE, sealMessage, type MessageParts } from './live-crypto';
import { onNetChange } from './net';
import { sendGame } from './relay-write';

/**
 * Spec 006 R-L3: sendet den jeweils letzten Stand jedes Spiels einer gekoppelten Mannschaft.
 * Höchstens eine Sendung je 5 s, Wiederholung nach 5, 10, 20, 30 s, Lebenszeichen alle 3 Minuten,
 * sofort beim Zurückkehren in den Vordergrund. Angelegte, noch nicht angepfiffene Spiele gehen beim Start
 * und beim Zurückkehren erneut hinaus, höchstens einmal je Stunde (R-L21). Senden blockiert nie die Erfassung (FR-L07).
 */

export const MIN_GAP_MS = 5_000;
export const WAIT_AFTER_MS = 30_000;
export const HEARTBEAT_MS = 180_000;
export const RETRY_MS = [5_000, 10_000, 20_000, 30_000];
/**
 * US2-S10: Angelegte Spiele beim Zurückkehren in den Vordergrund erneut senden, wenn die letzte Sendung so lange
 * zurückliegt. Seit Spec 007 hält der eigene Dienst alles vor; das erneute Senden bleibt als Absicherung (FR-N08).
 */
export const RESEND_CREATED_MS = 60 * 60_000;
/** Nur Spiele, die höchstens so alt sind (am Vorabend vorbereitet), nicht längst vergessene. */
export const RESEND_CREATED_MAX_AGE_MS = 48 * 60 * 60_000;
/** Angelegt, noch nicht angepfiffen und jung genug zum erneuten Senden (US2-S10). */
const preparedAt = (game: Game, now: number): boolean =>
  game.status === 'created' && now - game.createdAt <= RESEND_CREATED_MAX_AGE_MS;
/** Kader höchstens so oft neu lesen (er ändert sich im Spiel kaum). */
export const PLAYERS_TTL_MS = 60_000;

/** Kennzeichen im Spielbildschirm (FR-L08; "handed": übernommen, FR-L24). */
export type LiveStatus = 'on' | 'wait' | 'off' | 'handed';

export interface SenderDeps {
  now(): number;
  getPlayers(): Promise<Player[]>;
  seal(viewKey: string, parts: MessageParts): Promise<string>;
  /** Spec 007: Live-Stand mit Ordnungsangaben und Schreibnachweis an den eigenen Dienst. */
  publish(live: LiveSpieltag, team: LiveTeamCred, snap: LiveSnapshot, text: string): Promise<boolean>;
  visibility?: { hidden(): boolean; onChange(cb: () => void): () => void };
  /**
   * Spec 017 FR-C06 (research.md R-C2): gehört ein beendetes Spiel zu den jüngsten seiner Mannschaft auf diesem Handy?
   * Fehlt: jedes Spiel gilt als jüngst (wie vor Spec 017).
   */
  isRecent?(game: Game): Promise<boolean>;
  /** Spec 024 R-E4: wer sendet (Name, Trainer-Handy); fehlt: keine Angabe. */
  ticker?(): SnapshotTicker;
  /** Spec 025 R-03: Bestätigungs-Einträge je Spiel (Text); fehlt: nur in dieser Sitzung. */
  acks?: AckStore;
  /** Spec 025 FR-F28: meldet, wenn das Handy wieder Netz hat (sofortiger Versuch). */
  onOnline?(cb: () => void): () => void;
}

/** Gerätespeicher für die Bestätigungs-Einträge (`localStorage`, `torticker-ack:<gameId>`). */
export interface AckStore {
  read(gameId: string): string | null;
  write(gameId: string, text: string): void;
  remove(gameId: string): void;
  ids(): string[];
}

/** Spec 025 R-03: Einträge älter als das räumt der Start weg. */
export const ACK_MAX_AGE_MS = 48 * 60 * 60_000;

/** Spec 025: was der Spielbildschirm für die Statuszeile braucht (research.md R-05). */
export interface SenderProgress {
  pending: { key: string; since: number } | null;
  ack: AckRecord | null;
}

interface Pending {
  build: () => LiveSnapshot;
  /** Seit wann diese Änderung auf Übertragung wartet. */
  since: number;
  /** Spec 025: Inhaltsschlüssel (`tickerKey`) bzw. Art des Grabsteins. */
  key: string;
  /** Spec 025: der gesendete Stand (für den Bestätigungs-Eintrag); fehlt bei Grabsteinen. */
  game?: Game;
}

const ACTIVE = new Set(['running', 'paused', 'break']);

/** Zeitpunkt des letzten Uhr-Ereignisses (bei beendeten Spielen der Schlusspfiff), sonst das Anlegen. */
const endedAt = (game: Game): number => game.clockEvents.at(-1)?.at ?? game.createdAt;

/** Spec 017 FR-C20: Unterscheiden sich zwei Stände nur in `sharedAt`? */
const onlySharedAtChanged = (a: Game, b: Game): boolean =>
  a.sharedAt !== b.sharedAt && JSON.stringify({ ...a, sharedAt: 0 }) === JSON.stringify({ ...b, sharedAt: 0 });

/**
 * FR-L09: beim Anlegen ausgenommen und nie eingeschaltet; FR-L24: von einem anderen Handy übernommen; Spec 025 FR-F06:
 * "Nur auf diesem Handy lassen". Nie senden, auch kein "off" und beim Löschen kein Grabstein.
 */
const isPrivate = (game: Game): boolean =>
  game.localOnly === true || (game.live === false && (game.livePrivate === true || game.liveHandedOver === true));

export class LiveSender {
  private live: LiveSpieltag;
  private readonly pending = new Map<string, Pending>();
  private readonly teamOfPending = new Map<string, LiveTeamCred>();
  private readonly games = new Map<string, { game: Game; team: LiveTeamCred }>();
  /** Spec 017 FR-C06: beendete Spiele, deren Prüfung "jüngst" noch läuft, mit dem jeweils neuesten Stand. */
  private readonly checking = new Map<string, Game>();
  /** Spec 017 FR-C06: in dieser Sitzung als "nicht jüngst" erkannt (keine weitere Prüfung nötig). */
  private readonly notRecent = new Set<string>();
  /** Zeitpunkt der letzten erfolgreichen Sendung je Spiel (US2-S10). */
  private readonly sentAt = new Map<string, number>();
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly heartbeat: ReturnType<typeof setInterval>;
  private readonly offVisibility: () => void;
  private lastSend = Number.NEGATIVE_INFINITY;
  private retry = 0;
  private flushing = false;
  private players: Player[] = [];
  private playersAt = Number.NEGATIVE_INFINITY;
  private stopped = false;
  /** Spec 025: Bestätigungs-Einträge dieser Sitzung (auch, wenn der Gerätespeicher nicht schreibt). */
  private readonly acks = new Map<string, AckRecord | null>();
  private readonly offOnline: () => void;

  constructor(
    live: LiveSpieltag,
    private readonly deps: SenderDeps,
  ) {
    this.live = live;
    this.heartbeat = setInterval(() => this.resendActive(), HEARTBEAT_MS);
    this.offVisibility =
      deps.visibility?.onChange(() => {
        if (!deps.visibility?.hidden()) this.resendActive(true);
      }) ?? (() => undefined);
    this.offOnline = deps.onOnline?.(() => this.retryNow()) ?? (() => undefined);
  }

  /** Spec 025 FR-F28: wieder Netz: offene Änderungen sofort versuchen, nicht erst nach der Wartezeit. */
  private retryNow(): void {
    if (this.pending.size === 0 || this.stopped) return;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.retry = 0;
    this.schedule(0);
  }

  /** Spec 025: Bestätigungs-Eintrag des Spiels (aus dieser Sitzung oder dem Gerätespeicher). */
  private ackOf(gameId: string): AckRecord | null {
    const known = this.acks.get(gameId);
    if (known !== undefined) return known;
    // Auch Fehltreffer merken: der Spielbildschirm fragt viermal je Sekunde.
    const stored = parseAck(this.readAck(gameId));
    this.acks.set(gameId, stored);
    return stored;
  }

  private readAck(gameId: string): string | null {
    try {
      return this.deps.acks?.read(gameId) ?? null;
    } catch {
      return null;
    }
  }

  private storeAck(gameId: string, rec: AckRecord | null): void {
    if (rec) this.acks.set(gameId, rec);
    else this.acks.delete(gameId);
    try {
      if (rec) this.deps.acks?.write(gameId, JSON.stringify(rec));
      else this.deps.acks?.remove(gameId);
    } catch {
      // Privates Surfen: nach einem Neustart fehlt dann nur S (data-model.md).
    }
  }

  /** Spec 025 F16: neuer Inhalt bekommt einen neuen Eintrag; derselbe Inhalt (Herzschlag) behält `firstAt`. */
  private acknowledge(gameId: string, p: Pending, sentAt: number): void {
    if (!p.game) {
      this.storeAck(gameId, null);
      return;
    }
    const now = this.deps.now();
    const prev = this.ackOf(gameId);
    this.storeAck(gameId, prev?.key === p.key ? { ...prev, at: now } : ackRecord(p.game, p.key, sentAt, now, prev));
  }

  /** Spec 025 R-05: offene Sendung und letzter bestätigter Stand des Spiels. */
  progress(gameId: string): SenderProgress {
    const p = this.pending.get(gameId);
    return { pending: p ? { key: p.key, since: p.since } : null, ack: this.ackOf(gameId) };
  }

  /** Spec 025: Inhaltsschlüssel, mit dem dieses Handy das Spiel senden würde; null, wenn es nicht dafür sendet. */
  keyFor(game: Game): string | null {
    const team = this.teamFor(game);
    return team ? tickerKey(game, team.key) : null;
  }

  /** Spec 025 F4: erstes Echo des bestätigten Stands gesehen (Beginn von "eben bestätigt", gesehene Tore). */
  seen(gameId: string, at: number): void {
    const rec = this.ackOf(gameId);
    if (!rec || rec.seenAt !== null) return;
    this.storeAck(gameId, { ...rec, seenAt: at, seenGoals: rec.goals });
  }

  /**
   * Spec 025 R-03: beim Start alte Einträge (älter als 48 Stunden oder ohne Spiel) wegräumen und jedes gesendete
   * Spiel, dessen Inhalt vom bestätigten abweicht (auch ein beendetes), erneut senden.
   */
  resume(games: Game[]): void {
    const now = this.deps.now();
    let ids: string[] = [];
    try {
      ids = this.deps.acks?.ids() ?? [];
    } catch {
      // ohne Gerätespeicher nichts aufzuräumen
    }
    for (const id of ids) {
      const rec = this.ackOf(id);
      if (!rec || now - rec.at > ACK_MAX_AGE_MS || !games.some((g) => g.id === id)) this.storeAck(id, null);
    }
    for (const game of games) {
      const rec = this.acks.get(game.id);
      if (rec && this.keyFor(game) !== rec.key) this.handle({ kind: 'put', game });
    }
  }

  spieltag(): LiveSpieltag {
    return this.live;
  }

  /** Neue Kopplung oder Konfiguration desselben Live-Spieltags übernehmen. */
  updateLive(live: LiveSpieltag): void {
    this.live = live;
    this.notRecent.clear();
    // Spiele von Mannschaften, für die das Gerät nicht mehr sendet, nicht weiter melden.
    for (const [id, { game }] of [...this.games]) if (!this.teamFor(game)) this.forget(id);
    for (const [id, team] of [...this.teamOfPending])
      if (!live.teams.some((t) => sendsFor(live, t) && t.key === team.key)) this.forget(id);
  }

  private forget(id: string): void {
    this.games.delete(id);
    this.sentAt.delete(id);
    this.pending.delete(id);
    this.teamOfPending.delete(id);
  }

  /** Mannschaft dieses Spiels, für die das Gerät sendet (unabhängig von "Nicht live senden"). */
  private teamFor(game: Game): LiveTeamCred | null {
    return liveTeamFor(game.ownTeam, this.live);
  }

  handle(change: GameChange): void {
    if (change.kind === 'delete') {
      this.checking.delete(change.id);
      // Auch Spiele, die dieser Sender (z. B. nach einem Neustart) noch nicht gesehen hat.
      const known = this.games.get(change.id);
      const team = known?.team ?? (change.game ? this.teamFor(change.game) : null);
      const game = known?.game ?? change.game;
      this.forget(change.id);
      // Nie gesendet: auch beim Löschen nichts melden (FR-L09).
      if (!team || (game && isPrivate(game))) return;
      const at = this.deps.now();
      // FR-L23: mit dem Übergabezähler des Spiels, sonst ignoriert das Dashboard das Löschen.
      const h = game?.liveTakeover ?? 0;
      this.enqueue(change.id, () => tombstone(change.id, team.key, at, h), team, 'deleted');
      return;
    }
    const team = this.teamFor(change.game);
    // Spiele, die schon vor der Kopplung beendet waren (z. B. aus einer Sicherung), nicht nachträglich veröffentlichen
    // (FR-L06). Spec 017 R-C7: maßgeblich ist der Schlusspfiff, nicht das Anlegen; ein vorher angelegtes, nach der
    // Kopplung gespieltes Spiel war live und nimmt Korrekturen auch nach einem Neustart an.
    const old = change.game.status === 'finished' && endedAt(change.game) < this.live.createdAt;
    if (!team || (old && !this.games.has(change.game.id))) {
      this.checking.delete(change.game.id);
      this.forget(change.game.id);
      return;
    }
    const id = change.game.id;
    // Spec 017 FR-C20: nur "zuletzt geteilt" geändert; das geht nicht an den Dienst, also nichts Neues zu senden.
    const prev = this.games.get(id)?.game;
    if (prev && onlySharedAtChanged(prev, change.game)) {
      this.games.set(id, { game: change.game, team });
      return;
    }
    // Spec 017 FR-C06: Korrektur an einem beendeten Spiel, das in dieser Sitzung noch nicht hinausging, nur senden,
    // wenn es zu den jüngsten seiner Mannschaft gehört (sonst verdrängte es unter "Letzte Spiele" ein jüngeres).
    if (change.game.status === 'finished' && !this.games.has(id) && this.deps.isRecent) {
      if (this.notRecent.has(id)) this.forget(id);
      else this.check(change.game, this.deps.isRecent);
      return;
    }
    // Ein neuerer Stand geht direkt hinaus; eine noch laufende Prüfung darf keinen älteren nachschicken.
    this.checking.delete(id);
    this.accept(change.game, team);
  }

  private check(game: Game, isRecent: (game: Game) => Promise<boolean>): void {
    const waiting = this.checking.has(game.id);
    this.checking.set(game.id, game);
    if (waiting) return;
    void isRecent(game)
      .catch(() => false)
      .then((recent) => {
        const latest = this.checking.get(game.id);
        this.checking.delete(game.id);
        if (!recent) this.notRecent.add(game.id);
        const team = latest ? this.teamFor(latest) : null;
        if (latest && team && recent && !this.stopped) this.accept(latest, team);
      });
  }

  private accept(game: Game, team: LiveTeamCred): void {
    this.games.set(game.id, { game, team });
    // FR-L09: beim Anlegen "Live aufs Dashboard" aus und nie eingeschaltet: nichts senden, auch kein "off".
    if (isPrivate(game)) {
      this.pending.delete(game.id);
      this.notify();
      return;
    }
    this.enqueueGame(game, team);
  }

  private enqueueGame(game: Game, team: LiveTeamCred): void {
    this.enqueue(
      game.id,
      () => buildSnapshot(game, this.players, team.key, this.deps.now(), this.deps.ticker?.() ?? {}),
      team,
      tickerKey(game, team.key),
      game,
    );
  }

  private enqueue(id: string, build: () => LiveSnapshot, team: LiveTeamCred, key: string, game?: Game): void {
    this.pending.set(id, { build, since: this.pending.get(id)?.since ?? this.deps.now(), key, game });
    this.teamOfPending.set(id, team);
    this.schedule();
    this.notify();
  }

  /**
   * Lebenszeichen (FR-L15) und Rückkehr in den Vordergrund: laufende, angehaltene und pausierte Spiele erneut.
   * Beim Zurückkehren (`foreground`) zusätzlich angelegte Spiele, deren letzte Sendung mindestens eine Stunde
   * zurückliegt (US2-S10).
   */
  private resendActive(foreground = false): void {
    const now = this.deps.now();
    for (const { game, team } of this.games.values()) {
      if (game.live === false || isPrivate(game) || this.pending.has(game.id)) continue;
      const stale = now - (this.sentAt.get(game.id) ?? Number.NEGATIVE_INFINITY) >= RESEND_CREATED_MS;
      if (ACTIVE.has(game.status) || (foreground && preparedAt(game, now) && stale)) this.enqueueGame(game, team);
    }
  }

  private schedule(delay?: number): void {
    if (this.timer !== null || this.flushing || this.stopped) return;
    const wait = delay ?? Math.max(0, this.lastSend + MIN_GAP_MS - this.deps.now());
    this.timer = setTimeout(() => void this.flush(), wait);
  }

  private async seal(snap: LiveSnapshot, team: LiveTeamCred): Promise<string | null> {
    const parts = { leadKey: team.leadKey, cert: team.cert };
    let text = await this.deps.seal(this.live.viewKey, {
      ...parts,
      content: JSON.stringify(snap),
      config: this.live.config,
    });
    if (text.length <= MAX_MESSAGE) return text;
    // Sehr lange Spiele: ohne Konfiguration und ohne Namen (R-L1, Grenze 4 KB je Meldung).
    const lean =
      snap.state === 'live'
        ? {
            ...snap,
            goals: snap.goals.map((g) => ({ ...g, who: null })),
            shootout: snap.shootout && {
              ...snap.shootout,
              shots: snap.shootout.shots.map(([side, hit]) => [side, hit, null] as [typeof side, boolean, null]),
            },
          }
        : snap;
    text = await this.deps.seal(this.live.viewKey, { ...parts, content: JSON.stringify(lean) });
    return text.length <= MAX_MESSAGE ? text : null;
  }

  private async flush(): Promise<void> {
    this.timer = null;
    this.flushing = true;
    let failed = false;
    try {
      if (this.deps.now() - this.playersAt > PLAYERS_TTL_MS) {
        this.players = await this.deps.getPlayers();
        this.playersAt = this.deps.now();
      }
      for (const [id, entry] of [...this.pending]) {
        const team = this.teamOfPending.get(id) as LiveTeamCred;
        const snap = entry.build();
        const text = await this.seal(snap, team);
        const ok = text === null || (await this.deps.publish(this.live, team, snap, text));
        if (!ok) {
          failed = true;
          continue;
        }
        this.sentAt.set(id, this.deps.now());
        // Spec 025 R-05: auch eine endgültige Ablehnung gilt als gespeichert; das fehlende Echo zeigt es (F1).
        this.acknowledge(id, entry, snap.sentAt);
        // Nur entfernen, wenn während des Sendens keine neuere Änderung kam.
        if (this.pending.get(id) === entry) {
          this.pending.delete(id);
          this.teamOfPending.delete(id);
        }
      }
    } catch {
      failed = true;
    } finally {
      this.flushing = false;
    }
    this.lastSend = this.deps.now();
    if (failed) {
      this.schedule(RETRY_MS[Math.min(this.retry, RETRY_MS.length - 1)]);
      this.retry++;
    } else {
      this.retry = 0;
      if (this.pending.size > 0) this.schedule();
    }
    this.notify();
  }

  /** Sendet dieses Gerät für die Mannschaft des Spiels? (Menüeintrag "Nicht live senden") */
  covers(game: Game): boolean {
    return this.teamFor(game) !== null;
  }

  /** FR-L08: "on" übertragen, "wait" Änderung seit über 30 s offen, "off" nicht live; null = nicht gekoppelt. */
  status(gameId: string): LiveStatus | null {
    const known = this.games.get(gameId);
    if (!known) return null;
    if (known.game.liveHandedOver && known.game.live === false) return 'handed';
    if (known.game.live === false) return 'off';
    const p = this.pending.get(gameId);
    return p && this.deps.now() - p.since > WAIT_AFTER_MS ? 'wait' : 'on';
  }

  /** Wie `status`, auch für ein Spiel, das der Sender noch nicht gesehen hat. */
  statusFor(game: Game): LiveStatus | null {
    if (this.games.has(game.id)) return this.status(game.id);
    if (!this.covers(game)) return null;
    if (game.liveHandedOver && game.live === false) return 'handed';
    return game.live === false ? 'off' : 'on';
  }

  onStatus(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private notify(): void {
    for (const l of this.listeners) l();
  }

  stop(): void {
    this.stopped = true;
    this.pending.clear();
    this.teamOfPending.clear();
    if (this.timer !== null) clearTimeout(this.timer);
    clearInterval(this.heartbeat);
    this.offVisibility();
    this.offOnline();
    this.listeners.clear();
  }
}

/* ---------- Einbindung in die App ---------- */

let current: LiveSender | null = null;
/** Spec 024 R-E4: Name und Rolle für die nächsten Stände. */
let ticker: SnapshotTicker = {};
let offDb: (() => void) | null = null;
const startListeners = new Set<() => void>();

/** Spec 025 R-03: Bestätigungs-Einträge in `localStorage`; Fehler (privates Surfen) fängt der Sender ab. */
const ACK_PREFIX = 'torticker-ack:';
const localAcks: AckStore = {
  read: (id) => localStorage.getItem(ACK_PREFIX + id),
  write: (id, text) => localStorage.setItem(ACK_PREFIX + id, text),
  remove: (id) => localStorage.removeItem(ACK_PREFIX + id),
  ids: () =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith(ACK_PREFIX))
      .map((k) => k.slice(ACK_PREFIX.length)),
};

const docVisibility = {
  hidden: () => document.visibilityState === 'hidden',
  onChange: (cb: () => void) => {
    document.addEventListener('visibilitychange', cb);
    return () => document.removeEventListener('visibilitychange', cb);
  },
};

export const liveSender = (): LiveSender | null => current;

/** Spec 025 R-05: Fortschritt eines Spiels; ohne laufenden Sender (z. B. alles ausgeschaltet) der gemerkte Eintrag. */
/** Ohne laufenden Sender gelesene Einträge (je Spiel einmal; ohne Sender schreibt niemand neue). */
const idleAcks = new Map<string, AckRecord | null>();

export function senderProgress(gameId: string): SenderProgress {
  if (current) return current.progress(gameId);
  if (!idleAcks.has(gameId)) {
    let text: string | null = null;
    try {
      text = localAcks.read(gameId);
    } catch {
      // privates Surfen: nichts gemerkt
    }
    idleAcks.set(gameId, parseAck(text));
  }
  return { pending: null, ack: idleAcks.get(gameId) ?? null };
}

const sameSpieltag = (a: LiveSpieltag, b: LiveSpieltag): boolean =>
  a.topic === b.topic && a.viewKey === b.viewKey && a.orgPub === b.orgPub;

/** Meldet, wenn ein Sender startet oder endet (für das Kennzeichen im Spiel). */
export function onSenderChange(cb: () => void): () => void {
  startListeners.add(cb);
  return () => startListeners.delete(cb);
}

export function stopLiveSender(): void {
  current?.stop();
  idleAcks.clear();
  offDb?.();
  current = null;
  offDb = null;
  for (const l of startListeners) l();
}

/**
 * Startet den Sender, wenn dieses Gerät für mindestens eine Mannschaft sendet (sonst keine Verbindung,
 * FR-L05), und schickt gleich nach dem Start (z. B. nach Neuladen) den Stand des jüngsten offenen Spiels und
 * aller angelegten, noch nicht angepfiffenen Spiele (US2-S10, am Vorabend vorbereitet).
 */
export async function startLiveSender(settings?: Settings): Promise<void> {
  const s = settings ?? (await getSettings());
  // Spec 024 R-E3: ein Eltern-Handy (ohne Trainer-Link) sendet mit dem Eltern-Paket des Zuschauer-Links.
  const kit = s.live ? null : kitOf(s.liveTicker?.kit);
  const live = s.live ?? (s.liveTicker && kit ? tickerSpieltag(s.liveTicker, kit) : null);
  const who: SnapshotTicker = s.live ? { by: s.trainerName ?? '', tr: true } : { by: s.tickerName ?? '' };
  // US5-S3: neu ausgestellt (auf einem anderen Trainer-Handy): nichts mehr senden.
  if (!live || isRetired(live) || !live.teams.some((t) => sendsFor(live, t))) {
    stopLiveSender();
    return;
  }
  // Anderer Live-Spieltag: neuer Sender, damit nichts vom alten an das neue Topic geht.
  if (current && !sameSpieltag(current.spieltag(), live)) stopLiveSender();
  ticker = who;
  if (current) {
    current.updateLive(live);
    return;
  }
  current = new LiveSender(live, {
    now: () => Date.now(),
    getPlayers,
    seal: sealMessage,
    publish: sendGame,
    visibility: docVisibility,
    isRecent: async (game) => isRecentGame(await listGames(), game, current?.spieltag() ?? null),
    ticker: () => ticker,
    acks: localAcks,
    onOnline: (cb) => onNetChange((online) => online && cb()),
  });
  const sender = current;
  offDb = onGameWrite((c) => sender.handle(c));
  for (const l of startListeners) l();
  const games = await listGames();
  const open = games.find((g) => g.status !== 'finished');
  const now = Date.now();
  for (const game of games) if (game === open || preparedAt(game, now)) sender.handle({ kind: 'put', game });
  // Spec 025 R-03: gesendete Spiele, deren Stand vor dem Neustart nicht mehr hinausging (auch beendete).
  sender.resume(games);
}
