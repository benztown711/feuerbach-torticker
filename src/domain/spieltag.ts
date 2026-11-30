import { joinList } from './format';
import {
  dateParts,
  dayKey,
  endLabel,
  formatClockTime,
  onDashboard,
  startOf,
  stateOf,
  versus,
  type Board,
  type BoardEntry,
  type GameState,
  type GoalLine,
} from './live-board';
import { DEFAULT_LIVE_TITLE } from './live-spieltag';
import type { LiveGameSnapshot } from './live-snapshot';
import { beginsText, tafelOf, tafelTicker, tickerOf, type TafelData, type TafelTicker } from './tafel';
import { shortTeamName } from './team-name';
import type { PlanEntry, Side } from './types';

/**
 * Spec 026 US1 bis US3 (R-W3): Ansichtsmodell des Eltern-Spieltags je Spiel: "Jetzt" (Tafeln), "Gleich" (Zeilen
 * vor dem Anpfiff) und "Vorbei" (heute beendete Spiele). Quelle ist der vorhandene `Board`, nichts Neues im Dienst.
 */

export interface SoonRow {
  /** Schlüssel der Zeile: Planspiel- bzw. Spiel-ID. */
  key: string;
  team: string;
  teamName: string;
  color: string | null;
  /** Planspiel ohne angelegtes Spiel; bei einem angelegten Spiel `null`. */
  planId: string | null;
  /** Angelegtes Spiel, sonst `null`. */
  gameId: string | null;
  /** "12:30", ohne Anstoß "–:–". */
  time: string;
  /** "gegen FV Zuffenhausen · in 10 Min", "bei SKV Rutesheim", "… · Anstoß vor 10 Min", "… · abgesagt". */
  detail: string;
  /** Angelegtes Spiel: "<Name> tickert" (F8). */
  ticker: TafelTicker | null;
  /** Regel F15 (ohne die Bedingungen des Handys). */
  tickable: boolean;
  cancelled: boolean;
}

export interface PastRow {
  team: string;
  gameId: string;
  /** Anpfiffzeit "10:45". */
  lead: string;
  /** "Feuerbach E1". */
  title: string;
  /** "gegen TSV Weilimdorf · Ende", "… · Ende i. E. 4:3". */
  detail: string;
  /** Ergebnis aus Sicht der Mannschaft, "1:0". */
  result: string;
  today: boolean;
}

export interface NowGame {
  entry: BoardEntry;
  tafel: TafelData;
  /** Spec 024 FR-E13: Minuten seit der letzten Meldung ab 5 Minuten (für "Spiel übernehmen"), sonst `null`. */
  staleMinutes: number | null;
}

export interface SpieltagView {
  /** "Sa, 07.11."; Titel nur, wenn ihn die Trainer geändert haben (F6). */
  head: { date: string; title: string | null };
  teams: string[];
  now: NowGame[];
  /** Ab zwei laufenden Spielen kompakt (F11). */
  compact: boolean;
  soon: SoonRow[];
  past: PastRow[];
  /** US1-S12: weder heute noch später ein Spiel. */
  empty: null | { title: string; text: string };
  /** Spiele für Tor-Hinweise (Tab-Titel, Ansage, Vibration, Ton). */
  alerts: { gameId: string; goals: GoalLine[]; updatedAt: number }[];
  retired: boolean;
}

export interface SpieltagOptions {
  /** Spiele, die dieses Handy sendet (Spec 024). */
  own: readonly string[];
  timeZone?: string;
}

const MINUTE_MS = 60_000;
/** F15: so lange vor dem Anstoß steht der Ticker-Knopf. */
const TICK_MS = 30 * MINUTE_MS;
/** FR-W14: bis so viele Minuten vor dem Anstoß nennt die Zeile "in <n> Min". */
const SOON_MINUTES = 59;

/** US5-S9: "Sa, 07.11.", immer deutsch, ohne Jahr. */
export function formatShortDay(ms: number, timeZone?: string): string {
  const p = dateParts(ms, timeZone);
  return `${p.weekday.replace('.', '')}, ${p.day}.${p.month}.`;
}

const minutesOf = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  return h * 60 + m;
};

/**
 * Anstoß eines Planspiels von heute in Serverzeit (ms); `null` ohne Anstoßzeit oder an einem anderen Tag. Gerechnet
 * über die Uhrzeit des Tages (Constitution V), damit keine Zeitzonen-Tabelle nötig ist.
 */
export function plannedAt(e: Pick<PlanEntry, 'date' | 'time'>, serverNow: number, timeZone?: string): number | null {
  if (e.time === null || e.date !== dayKey(serverNow, timeZone)) return null;
  const nowOfDay = minutesOf(formatClockTime(serverNow, timeZone)) * MINUTE_MS + (serverNow % MINUTE_MS);
  return serverNow + minutesOf(e.time) * MINUTE_MS - nowOfDay;
}

/** FR-W14: "in 10 Min" (bis 59 Minuten), "Anstoß vor 10 Min" (ab einer Minute danach), sonst nichts. */
function whenText(at: number | null, serverNow: number): string | null {
  if (at === null) return null;
  const left = at - serverNow;
  if (left <= -MINUTE_MS) return `Anstoß vor ${Math.floor(-left / MINUTE_MS)} Min`;
  const minutes = Math.ceil(left / MINUTE_MS);
  return minutes >= 1 && minutes <= SOON_MINUTES ? `in ${minutes} Min` : null;
}

const count = (s: LiveGameSnapshot, side: Side): number => s.goals.filter((g) => g.side === side).length;

/** FR-W15, Spec 006 FR-L12: "Ende", "Ende n. V.", "Ende i. E. 4:3" (eigene Treffer zuerst). */
function endText(s: LiveGameSnapshot): string {
  const label = endLabel(s);
  if (!s.shootout) return label;
  const hits = (side: Side): number => s.shootout!.shots.filter(([sd, hit]) => sd === side && hit).length;
  return `${label} ${hits('own')}:${hits('opp')}`;
}

const snapVersus = (s: LiveGameSnapshot): string => `${s.venue === 'home' ? 'gegen' : 'bei'} ${s.opp}`;

/** Spec 006 FR-L14: Mannschaften der Konfiguration, ohne Konfiguration die der Meldungen und Planspiele. */
function teamsOf(board: Board, plan: PlanEntry[]): string[] {
  return (
    board.config?.teams ?? [...new Set([...board.games.map((e) => e.snap.team), ...plan.map((e) => e.team)])].sort()
  );
}

/** Spec 015 FR-P15, Spec 024: das Planspiel ist schon als Spiel angelegt (oder entfernt). */
function planUsed(board: Board, e: PlanEntry): boolean {
  const known = new Set([
    ...board.games.filter((g) => g.snap.team === e.team).map((g) => g.snap.gameId),
    ...board.removed.filter(([id]) => id.startsWith(`${e.team}/`)).map(([id]) => id.slice(e.team.length + 1)),
  ]);
  return (e.gameId !== undefined && known.has(e.gameId)) || known.has(e.id);
}

/** Planspiel, aus dem ein Spiel angelegt wurde (Verknüpfung im Plan oder Spiel mit der Kennung des Planspiels). */
const planOfGame = (board: Board, s: LiveGameSnapshot): PlanEntry | undefined =>
  board.plan.find((e) => e.team === s.team && !e.deleted && (e.gameId === s.gameId || e.id === s.gameId));

/** Name und Trikotfarbe der eigenen Mannschaft eines Planspiels (Spec 015 FR-P13). */
function planTeam(board: Board, e: PlanEntry): { name: string; color: string | null } {
  const d = board.config?.m?.find(([k]) => k === e.team);
  return { name: d ? shortTeamName(d[1]) : e.team, color: d ? d[e.venue === 'home' ? 2 : 3] : null };
}

/** Ohne Anstoß ("–:–") ans Ende. */
const timeRank = (t: string): string => (t === '–:–' ? '99:99' : t);
const byTime = (a: string, b: string): number => timeRank(a).localeCompare(timeRank(b));

function soonRows(
  board: Board,
  states: GameState[],
  teams: string[],
  serverNow: number,
  opts: SpieltagOptions,
): SoonRow[] {
  const today = dayKey(serverNow, opts.timeZone);
  const created = states
    .filter((st) => st.group === 'created' && st.today)
    .map((st): SoonRow => {
      const s = st.entry.snap;
      const plan = planOfGame(board, s);
      const at = plan ? plannedAt(plan, serverNow, opts.timeZone) : null;
      const ticker = tafelTicker(tickerOf(s), { own: opts.own.includes(s.gameId), ended: false });
      const when = ticker ? null : whenText(at, serverNow);
      return {
        key: `${s.team}/${s.gameId}`,
        team: s.team,
        teamName: s.own,
        color: s.ownColor,
        planId: null,
        gameId: s.gameId,
        time: plan?.time ?? '–:–',
        detail: [snapVersus(s), when].filter(Boolean).join(' · '),
        ticker,
        tickable: false,
        cancelled: false,
      };
    });
  const planned = board.plan
    .filter((e) => onDashboard(e) && e.date === today && teams.includes(e.team) && !planUsed(board, e))
    .map((e): SoonRow => {
      const at = plannedAt(e, serverNow, opts.timeZone);
      const t = planTeam(board, e);
      const when = e.cancelled ? 'abgesagt' : whenText(at, serverNow);
      return {
        key: `${e.team}/${e.id}`,
        team: e.team,
        teamName: t.name,
        color: t.color,
        planId: e.id,
        gameId: null,
        time: e.time ?? '–:–',
        detail: [versus(e), when].filter(Boolean).join(' · '),
        ticker: null,
        // F15: Anstoß in höchstens 30 Minuten oder schon vorbei; ohne Anstoßzeit erfüllt.
        tickable: !e.cancelled && (at === null || at - serverNow <= TICK_MS),
        cancelled: e.cancelled,
      };
    });
  const rows = [...created, ...planned].sort(
    (a, b) => byTime(a.time, b.time) || teams.indexOf(a.team) - teams.indexOf(b.team),
  );
  // F15: je Mannschaft nur das früheste Spiel mit Knopf.
  const seen = new Set<string>();
  return rows.map((r) => {
    if (!r.tickable) return r;
    if (seen.has(r.team)) return { ...r, tickable: false };
    seen.add(r.team);
    return r;
  });
}

function pastRow(st: GameState, timeZone?: string): PastRow {
  const s = st.entry.snap;
  return {
    team: s.team,
    gameId: s.gameId,
    lead: formatClockTime(startOf(st.entry), timeZone),
    title: s.own,
    detail: `${snapVersus(s)} · ${endText(s)}`,
    result: `${count(s, 'own')}:${count(s, 'opp')}`,
    today: true,
  };
}

/** Spec 026 US1 bis US3: Spieltag der Eltern (R-W3). */
export function spieltagView(board: Board, serverNow: number, opts: SpieltagOptions): SpieltagView {
  const tz = opts.timeZone;
  const plan = board.plan.filter(onDashboard);
  const teams = teamsOf(board, plan);
  const today = dayKey(serverNow, tz);
  const states = board.games.filter((e) => teams.includes(e.snap.team)).map((e) => stateOf(e, serverNow, today, tz));
  const order = (a: GameState, b: GameState): number =>
    teams.indexOf(a.entry.snap.team) - teams.indexOf(b.entry.snap.team) || startOf(a.entry) - startOf(b.entry);
  const tafel = (e: BoardEntry): TafelData =>
    tafelOf(e.snap, { at: e.at, serverNow, own: opts.own.includes(e.snap.gameId), timeZone: tz });
  const now = states
    .filter((st) => st.group === 'running')
    .sort(order)
    .map((st): NowGame => {
      const silent = serverNow - st.entry.at;
      return {
        entry: st.entry,
        tafel: tafel(st.entry),
        staleMinutes: silent >= 5 * MINUTE_MS ? Math.floor(silent / MINUTE_MS) : null,
      };
    });
  const soon = soonRows(board, states, teams, serverNow, opts);
  const finished = states
    .filter((st) => st.group === 'finished' && st.today)
    .sort((a, b) => startOf(b.entry) - startOf(a.entry));
  const past = finished.map((st) => pastRow(st, tz));
  const empty =
    now.length + soon.length + past.length === 0
      ? {
          title: 'Heute kein Spiel',
          text: `Sobald ein Trainer ein Spiel${teams.length > 0 ? ` von ${joinList(teams, 'oder')}` : ''} anlegt, erscheint es hier.`,
        }
      : null;
  const title = board.config?.title ?? null;
  return {
    head: { date: formatShortDay(serverNow, tz), title: title && title !== DEFAULT_LIVE_TITLE ? title : null },
    teams,
    now,
    compact: now.length >= 2,
    soon,
    past,
    empty,
    alerts: states
      .filter((st) => st.today)
      .map((st) => {
        const t = tafel(st.entry);
        return { gameId: t.gameId, goals: t.goals, updatedAt: t.updatedAt };
      }),
    retired: board.config?.retired === true,
  };
}

/** Spielseite (US2): angelegtes Spiel, oder (Spec 027) ein Planspiel, das noch niemand angelegt hat. */
export type SpielRef =
  | { kind: 'game'; entry: BoardEntry; state: GameState; plannedAt: number | null }
  | { kind: 'plan'; entry: PlanEntry; home: TafelData['home']; away: TafelData['away']; mark: string };

/**
 * US2-S9, US2-S11, R-W5: Spiel der Spielseite `/tore/<Mannschaft>/<id>`. `id` ist die Spiel-ID oder (für 027) die
 * Kennung eines Planspiels; ein schon angelegtes Planspiel führt auf sein Spiel. `null`: entfernt oder unbekannt.
 */
export function spielRef(
  board: Board,
  team: string,
  id: string,
  serverNow: number,
  timeZone?: string,
): SpielRef | null {
  const today = dayKey(serverNow, timeZone);
  const planEntry = board.plan.find((e) => e.team === team && e.id === id && onDashboard(e));
  const gameId = planEntry?.gameId ?? id;
  const entry =
    board.games.find((e) => e.snap.team === team && e.snap.gameId === id) ??
    board.games.find((e) => e.snap.team === team && e.snap.gameId === gameId);
  if (entry) {
    const plan = planOfGame(board, entry.snap);
    return {
      kind: 'game',
      entry,
      state: stateOf(entry, serverNow, today, timeZone),
      plannedAt: plan ? plannedAt(plan, serverNow, timeZone) : null,
    };
  }
  if (!planEntry || planUsed(board, planEntry)) return null;
  const own = planTeam(board, planEntry);
  const opp = { name: planEntry.opponent, color: null };
  const home = planEntry.venue === 'home';
  return {
    kind: 'plan',
    entry: planEntry,
    home: home ? own : opp,
    away: home ? opp : own,
    mark: planEntry.cancelled ? 'Abgesagt' : beginsText(plannedAt(planEntry, serverNow, timeZone), serverNow, timeZone),
  };
}

/**
 * R-W5: Unteradresse des Links für Eltern: Eltern-Hilfe `/hilfe[/<id>]` bzw. Spielseite `/tore/<Mannschaft>/<id>`.
 * Kürzel wie "E1 (2)" oder "E1 Mädchen" (Spec 006, doppelte Mannschaft) kommen kodiert; ein kaputt kodiertes
 * Segment ("%E0") gilt wie eine unbekannte Adresse: der Spieltag erscheint, nichts stürzt ab.
 */
export function parseViewerSub(sub: string): {
  help: boolean;
  entry: string | null;
  goals: { team: string; id: string } | null;
} {
  const help = /^\/hilfe(?:\/([a-z0-9-]+))?$/.exec(sub);
  if (help) return { help: true, entry: help[1] ?? null, goals: null };
  const none = { help: false, entry: null, goals: null };
  const goals = /^\/tore\/([^/]+)\/([^/]+)$/.exec(sub);
  if (!goals) return none;
  try {
    return { ...none, goals: { team: decodeURIComponent(goals[1]!), id: decodeURIComponent(goals[2]!) } };
  } catch {
    return none;
  }
}
