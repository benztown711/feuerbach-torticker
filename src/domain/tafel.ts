import { deriveClock, type ClockState } from './clock';
import { homeAway } from './goals';
import {
  dayKey,
  dayOf,
  endLabel,
  formatClockTime,
  freshnessOf,
  freshnessText,
  goalLines,
  runningPhase,
  scoreOf,
  type Freshness,
  type GoalLine,
} from './live-board';
import { tickerLine, type Ticker } from './live-parent';
import type { LiveGameSnapshot, LiveGoal } from './live-snapshot';
import { formatMinute } from './minute';

/**
 * Spec 026 FR-W06 bis FR-W17: Datenquelle der Tafel (Anzeigetafel eines Spiels). Reine Ansichtsmodelle aus einem
 * Live-Stand; die Darstellung steht in `src/ui/components/tafel.tsx`. Schnittstelle: data-model.md.
 */

export interface TafelTeam {
  name: string;
  color: string | null;
}

/** Wer tickert, als Zeile mit hervorgehobenem Namen (F8). */
export interface TafelTicker {
  before: string;
  tag: string;
  after: string;
}

export type TafelMark =
  { kind: 'live' } | { kind: 'end'; text: 'Ende' | 'Ende n. V.' | 'Ende i. E.' } | { kind: 'begins'; text: string };

export interface TafelData {
  /** Kürzel der Mannschaft ("E2"). */
  team: string;
  gameId: string;
  /** Heim zuerst (Spec 006 FR-L12). */
  home: TafelTeam;
  away: TafelTeam;
  /** "2:1" (Heim:Gast); `null` vor dem Anpfiff (FR-W17). */
  score: string | null;
  /** "2. Halbzeit · 14'", "Halbzeit", "Elfmeterschießen" usw. (F7); `null` vor dem Anpfiff und nach dem Ende. */
  phase: string | null;
  mark: TafelMark;
  /** Ohne "Zuletzt: ": "Tor Max (12'), Vorlage Ben" (FR-W09); `null` ohne Tore. */
  last: string | null;
  /** "Paul tickert", "Du tickerst", "Getickert von Paul" (F8); `null` ohne Angabe. */
  ticker: TafelTicker | null;
  /** Spec 020 FR-E30 bis FR-E32; `null` vor dem Anpfiff, in Pausen und nach dem Ende. */
  freshness: Freshness | null;
  goals: GoalLine[];
  /** Serverzeit der letzten Meldung (ms). */
  updatedAt: number;
  /** Laufendes Spiel (Minute, Pause, Verlängerung, Elfmeterschießen). */
  running: boolean;
  ended: boolean;
}

export interface TafelContext {
  /** Serverzeit der Meldung beim Empfang (`BoardEntry.at`); bei einem eigenen Stand gleich `snap.sentAt`. */
  at: number;
  serverNow: number;
  /** Spiel gehört diesem Handy ("Du tickerst", F8). */
  own: boolean;
  /** Geplanter Anstoß in Serverzeit für "Beginnt 12:30" (aus dem Planspiel), sonst `null`. */
  plannedAt?: number | null;
  timeZone?: string;
}

const MINUTE_MS = 60_000;

/** FR-W17: so lange vor dem Anpfiff nennt die Marke auch die Minuten ("in 10 Min"). */
const SOON_MS = 60 * MINUTE_MS;

/** "2. Halbzeit" bei zwei Abschnitten, sonst "<n>. Abschnitt"; Verlängerung ohne Zahl (F7). */
function sectionName(c: ClockState, sections: number): string {
  if (c.section > sections) return 'Verlängerung';
  return sections === 2 ? `${c.section}. Halbzeit` : `${c.section}. Abschnitt`;
}

/** FR-W17: "Beginnt 12:30 · in 10 Min", "Beginnt 12:30", "Anstoß vor 5 Min", ohne Planzeit "Noch nicht angepfiffen". */
export function beginsText(plannedAt: number | null | undefined, serverNow: number, timeZone?: string): string {
  if (plannedAt === null || plannedAt === undefined) return 'Noch nicht angepfiffen';
  const text = `Beginnt ${formatClockTime(plannedAt, timeZone)}`;
  const left = plannedAt - serverNow;
  // FR-W14: Ist der Anstoß schon erreicht (mindestens eine Minute), steht "Anstoß vor <n> Min".
  if (left <= -MINUTE_MS) return `Anstoß vor ${Math.floor(-left / MINUTE_MS)} Min`;
  // Angefangene Minuten zählen; bei 59 Min 30 s sind es 60 und damit keine Zusatzangabe mehr.
  const minutes = Math.ceil(left / MINUTE_MS);
  return left > 0 && left < SOON_MS && minutes < 60 ? `${text} · in ${minutes} Min` : text;
}

/**
 * Das neueste Tor (FR-W09): höchster Abschnitt, höchste Minute, höchste Nachspielzeit, bei Gleichstand das später
 * eingegebene. Tore vor Tickerbeginn (Minute unbekannt) zählen nur, wenn es kein Tor im Spiel gibt.
 */
function newestGoal(goals: LiveGoal[]): LiveGoal | undefined {
  const key = (g: LiveGoal): number[] => [g.section, g.minute, g.stoppage ?? 0];
  const later = (a: LiveGoal, b: LiveGoal): boolean => {
    const [ka, kb] = [key(a), key(b)];
    const i = ka.findIndex((v, n) => v !== kb[n]);
    return i < 0 || (ka[i] as number) > (kb[i] as number);
  };
  const pick = (list: LiveGoal[]): LiveGoal | undefined =>
    list.reduce<LiveGoal | undefined>((m, g) => (!m || later(g, m) ? g : m), undefined);
  return pick(goals.filter((g) => !g.pre)) ?? goals[goals.length - 1];
}

/** FR-W09, F18: neuestes Tor, nur eigene Spieler mit Namen; Gegner und unbekannte Schützen als Mannschaft. */
function lastGoal(s: LiveGameSnapshot): string | null {
  const g = newestGoal(s.goals);
  if (!g) return null;
  const when = [g.pre ? 'vor Tickerbeginn' : formatMinute(g.minute, g.stoppage), ...(g.penalty ? ['Elfmeter'] : [])];
  const who = g.side === 'opp' ? s.opp : g.ownGoal ? null : (g.who ?? s.own);
  const assist = g.assist ? `, Vorlage ${g.assist}` : '';
  return `${who === null ? 'Eigentor' : `Tor ${who}`} (${when.join(', ')})${assist}`;
}

/** Wer den Stand sendet (wie `BoardCard.ticker`); `null` bei älteren Handys ohne Angabe. */
export const tickerOf = (s: LiveGameSnapshot): Ticker | null =>
  s.by !== undefined || s.tr === 1 ? { name: s.by ?? null, trainer: s.tr === 1 } : null;

/**
 * F8: "Paul tickert", "Trainer Jonas tickert", "Du tickerst"; nach dem Schlusspfiff "Getickert von …". Ohne Namen
 * und ohne Trainer-Kennzeichen keine Zeile; auf dem eigenen Handy immer ("Du tickerst").
 */
export function tafelTicker(t: Ticker | null, at: { own: boolean; ended: boolean }): TafelTicker | null {
  // Spec 024 sagt in Rückfragen "tickert bereits"; auf der Tafel heißt es "tickert" (F8).
  return tickerLine(t ?? { name: null, trainer: false }, at, true);
}

/**
 * F9: Zeile "<Name> tickert · <Alter>" (Alter bzw. Warnung wie `freshnessText`). Ohne bekannten Tickernden steht nur
 * der Teil nach "·"; ohne beides entfällt die Zeile.
 */
export function tafelLineText(ticker: TafelTicker | null, fresh: Freshness | null): TafelTicker | null {
  if (!fresh) return ticker;
  const age = freshnessText(fresh);
  return ticker ? { ...ticker, after: `${ticker.after} · ${age}` } : { before: '', tag: '', after: age };
}

/** Tafel eines Spiels aus dem Live-Stand (FR-W06, F7, F8, F9, FR-W17). */
export function tafelOf(snap: LiveGameSnapshot, ctx: TafelContext): TafelData {
  const own: TafelTeam = { name: snap.own, color: snap.ownColor };
  const opp: TafelTeam = { name: snap.opp, color: snap.oppColor };
  // Jetzt auf der Uhr des Lead-Handys (R-L4, Constitution V).
  const c = deriveClock(
    snap.clock.map(([type, at, section]) => ({ type, at, section })),
    ctx.serverNow + (snap.sentAt - ctx.at),
    snap.schema,
  );
  const created = c.status === 'created';
  const inShootout = c.status === 'finished' && snap.shootout !== null && !snap.shootout.done;
  // Spec 006 FR-L16: ein angepfiffenes Spiel vom Vortag ohne Schlusspfiff zählt als beendet.
  const ofToday =
    created || dayOf({ snap, at: ctx.at }, ctx.serverNow, ctx.timeZone) === dayKey(ctx.serverNow, ctx.timeZone);
  const ended = !created && (!ofToday || (c.status === 'finished' && !inShootout));
  const running = !created && !ended;
  const onBreak = c.status === 'break';

  let phase: string | null = null;
  if (running)
    phase = inShootout
      ? 'Elfmeterschießen'
      : c.status === 'running'
        ? `${sectionName(c, snap.schema.sections)} · ${formatMinute(c.minute, c.stoppage)}`
        : runningPhase(c, snap.schema);

  let mark: TafelMark = { kind: 'live' };
  if (created) mark = { kind: 'begins', text: beginsText(ctx.plannedAt, ctx.serverNow, ctx.timeZone) };
  else if (ended) mark = { kind: 'end', text: endLabel(snap) as 'Ende' | 'Ende n. V.' | 'Ende i. E.' };

  return {
    team: snap.team,
    gameId: snap.gameId,
    home: snap.venue === 'home' ? own : opp,
    away: snap.venue === 'home' ? opp : own,
    score: created ? null : scoreOf(snap),
    phase,
    mark,
    last: created ? null : lastGoal(snap),
    ticker: tafelTicker(tickerOf(snap), { own: ctx.own, ended }),
    // Spec 020 FR-E32: "Uhr angehalten" zählt als laufend, nur Halbzeit und Pause bleiben ohne Alter.
    // Auf dem eigenen Handy gibt es keine Stille (`at` ist `sentAt`), also auch keine Warnung.
    freshness: running && !onBreak && !ctx.own ? freshnessOf(ctx.serverNow - ctx.at) : null,
    goals: goalLines(snap),
    updatedAt: ctx.at,
    running,
    ended,
  };
}

/* ---------- Spielseite "Alle Tore" (US2) ---------- */

/** Eine Zeile der Torliste (FR-W17) oder ein Trenner nach einem Abschnitt (FR-W18). */
export type TorZeile =
  | {
      kind: 'tor';
      /** "12'", vor Tickerbeginn "–". */
      minute: string;
      /** Torschütze, "<Name> (Gegner)", "Eigentor", ohne Torschütze der Mannschaftsname; Elfmeter mit "(Elfmeter)". */
      who: string;
      /** "Vorlage Ben", "vor Tickerbeginn" oder `null`. */
      detail: string | null;
      /** Stand nach dem Tor, Heim:Gast. */
      score: string;
      side: 'own' | 'opp';
    }
  | { kind: 'trenner'; text: string };

/** US2-S2 bis S4: Torliste neueste zuerst mit Trennern je abgeschlossenem Abschnitt, Elfmeterschießen darunter. */
export function torliste(snap: LiveGameSnapshot): { rows: TorZeile[]; shootout: string | null } {
  const tally = { own: 0, opp: 0 };
  const goals = snap.goals.map((g) => {
    tally[g.side] += 1;
    const ha = homeAway(snap.venue, tally);
    const base =
      g.side === 'opp' ? (g.who ? `${g.who} (Gegner)` : snap.opp) : g.ownGoal ? 'Eigentor' : (g.who ?? snap.own);
    const row: TorZeile = {
      kind: 'tor',
      minute: g.pre ? '–' : formatMinute(g.minute, g.stoppage),
      who: g.penalty ? `${base} (Elfmeter)` : base,
      detail: g.pre ? 'vor Tickerbeginn' : g.assist ? `Vorlage ${g.assist}` : null,
      score: `${ha.home}:${ha.away}`,
      side: g.side,
    };
    return { row, section: g.pre ? 0 : g.section };
  });
  // FR-W18: abgeschlossene Abschnitte der regulären Spielzeit, außer dem letzten.
  const done = snap.clock
    .filter(([type, , section]) => type === 'sectionEnd' && section < snap.schema.sections)
    .map(([, , section]) => section);
  const rows: TorZeile[] = [];
  // US2-S5: ohne Tor auch kein Trenner ("Noch keine Tore.").
  if (goals.length === 0) done.length = 0;
  for (const n of [...new Set(done)].sort((a, b) => a - b)) {
    const before = goals.filter((g) => g.section <= n);
    const goalsBefore = snap.goals.filter((g) => g.pre || g.section <= n);
    const label = snap.schema.sections === 2 ? 'Halbzeit' : `Abschnitt ${n}`;
    rows.push(...before.filter((g) => !rows.includes(g.row)).map((g) => g.row));
    rows.push({ kind: 'trenner', text: `${label} ${scoreOf(snap, goalsBefore)}` });
  }
  rows.push(...goals.filter((g) => !rows.includes(g.row)).map((g) => g.row));
  let shootout: string | null = null;
  if (snap.shootout) {
    const hits = (side: 'own' | 'opp'): number => snap.shootout!.shots.filter(([sd, hit]) => sd === side && hit).length;
    const ha = homeAway(snap.venue, { own: hits('own'), opp: hits('opp') });
    shootout = `Elfmeterschießen ${ha.home}:${ha.away}`;
  }
  return { rows: rows.reverse(), shootout };
}
