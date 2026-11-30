import { joinList } from './format';
import {
  dateParts,
  dayKey,
  endLabel,
  formatClockTime,
  onDashboard,
  shortDay,
  startOf,
  stateOf,
  versus,
  type Board,
  type BoardEntry,
  type GameState,
  type GoalLine,
  type PlanRow,
} from './live-board';
import { DEFAULT_LIVE_TITLE } from './live-spieltag';
import type { LiveGameSnapshot } from './live-snapshot';
import { compareEntries, formatPlanDate } from './plan';
import { beginsText, tafelOf, tafelTicker, tickerOf, type TafelData, type TafelTicker } from './tafel';
import { shortTeamName } from './team-name';
import type { PlanEntry, Side } from './types';

/**
 * Spec 026 US1 bis US7 (R-W3): Ansichtsmodell des Eltern-Spieltags je Spiel: "Jetzt" (Tafeln), "Gleich" (Zeilen
 * vor dem Anpfiff) und "Vorbei" (heute beendete und frühere Spiele), Filter je Mannschaft (US4), Zustand ohne Spiel
 * und "Nächstes Spiel" (US5). Quelle ist der vorhandene `Board`, nichts Neues im Dienst.
 */

/** US4: Vorgabe des Filters, alle Mannschaften. */
export const FILTER_ALL = 'all';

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
  /** `null`: nur im Spielplan eingetragenes Ergebnis bzw. Absage, ohne Spielseite (`planId` gesetzt). */
  gameId: string | null;
  planId?: string;
  /** Heute die Anpfiffzeit "10:45", früher das Datum "07.11." (FR-W15). */
  lead: string;
  /** "Feuerbach E1"; mit Filter "gegen TSV Weilimdorf" (US5-S5). */
  title: string;
  /** "gegen TSV Weilimdorf · Ende", "… · Ende i. E. 4:3"; mit Filter nur "Ende", "Ende i. E. 4:3". */
  detail: string;
  /** Ergebnis aus Sicht der Mannschaft, "1:0". */
  result: string;
  today: boolean;
}

/** FR-W26, US1-S12, US5: Zustand ohne laufendes oder bevorstehendes Spiel heute. */
export interface EmptyState {
  /** "Heute kein Spiel [für E2]", "Heute kein weiteres Spiel [für E2]". */
  title: string;
  /** Satz unter dem Titel: "Sobald ein Trainer …" (nichts bekannt) bzw. "Kein weiteres Spiel im Spielplan."; sonst `null`. */
  text: string | null;
  /** "Nächstes Spiel: Sa, 14.11. · 10:00" (ohne Anstoß ohne Zeit). */
  next: string | null;
  /** "Feuerbach E2 gegen SKV Rutesheim · Heimspiel". */
  nextMatch: string | null;
}

/** US5-S7: Abschnitt "Spielplan", Tage ab morgen. */
export interface SpielplanView {
  days: { date: string; head: string; rows: PlanRow[] }[];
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
  /** Mannschaften des Spieltags in ihrer Reihenfolge (Leiste des Filters). */
  teams: string[];
  /** US4: gewählte Mannschaft oder `FILTER_ALL`; unbekannt oder bei nur einer Mannschaft `FILTER_ALL`. */
  filter: string;
  now: NowGame[];
  /** Ab zwei sichtbaren laufenden Spielen kompakt (F11). */
  compact: boolean;
  soon: SoonRow[];
  /** Heute beendete Spiele, aufgefüllt mit früheren bis 10 Zeilen (F13). */
  past: PastRow[];
  /** "Vorbei" bzw. mit Filter "Vorbei · E2 · letzte 10" (FR-W16). */
  pastTitle: string;
  /** Nichts läuft und nichts steht bevor (FR-W26). */
  empty: null | EmptyState;
  spielplan: SpielplanView;
  /** Spiele für Tor-Hinweise (Tab-Titel, Ansage, Vibration, Ton). */
  alerts: { gameId: string; goals: GoalLine[]; updatedAt: number }[];
  retired: boolean;
}

export interface SpieltagOptions {
  /** Spiele, die dieses Handy sendet (Spec 024). */
  own: readonly string[];
  /**
   * Spec 027 FR-T31: Spiele im Abschnitt "Dein Spiel" (Kennungen); sie stehen nicht zusätzlich unter "Jetzt" oder
   * "Gleich", auch nicht als Planspiel derselben Kennung. Mit ihnen ist der Spieltag nicht leer.
   */
  mine?: readonly string[];
  /** FR-W25: Spiel der offenen Spielseite; seine Tor-Hinweise gelten auch, wenn der Filter eine andere Mannschaft zeigt. */
  pinned?: { team: string; gameId: string };
  /** US4: gemerkte Wahl (Kürzel oder `FILTER_ALL`). */
  filter?: string;
  timeZone?: string;
}

const MINUTE_MS = 60_000;
/** F15: so lange vor dem Anstoß steht der Ticker-Knopf. */
const TICK_MS = 30 * MINUTE_MS;
/** FR-W14: bis so viele Minuten vor dem Anstoß nennt die Zeile "in <n> Min". */
const SOON_MINUTES = 59;
/** F13: "Vorbei" zeigt insgesamt so viele Zeilen (heutige immer vollständig). */
const PAST_ROWS = 10;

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
  inScope: (team: string) => boolean,
  serverNow: number,
  opts: SpieltagOptions,
  mine: ReadonlySet<string>,
): SoonRow[] {
  const today = dayKey(serverNow, opts.timeZone);
  // Spec 027 FR-T31: Ein Planspiel des eigenen Spiels (gleiche Kennung oder verknüpft) steht nicht unter "Gleich".
  // Vor der Regel F15 entfernt, damit das nächste Spiel der Mannschaft seinen Knopf behält.
  const minePlan = (e: PlanEntry): boolean => mine.has(e.id) || (e.gameId !== undefined && mine.has(e.gameId));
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
    .filter(
      (e) =>
        onDashboard(e) &&
        e.date === today &&
        teams.includes(e.team) &&
        inScope(e.team) &&
        !planUsed(board, e) &&
        !minePlan(e),
    )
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

/** FR-W15, US5-S5: Zeile eines beendeten Spiels; mit Filter steht der Gegner als Titel (die Mannschaft ist bekannt). */
function pastRow(st: GameState, filtered: boolean, timeZone?: string): PastRow {
  const s = st.entry.snap;
  return {
    team: s.team,
    gameId: s.gameId,
    lead: st.today ? formatClockTime(startOf(st.entry), timeZone) : shortDay(startOf(st.entry), timeZone),
    title: filtered ? snapVersus(s) : s.own,
    detail: filtered ? endText(s) : `${snapVersus(s)} · ${endText(s)}`,
    result: `${count(s, 'own')}:${count(s, 'opp')}`,
    today: st.today,
  };
}

/**
 * US5-S10: Planspiel eines früheren Tages mit eingetragenem Ergebnis bzw. Absage ohne angelegtes Spiel (stand früher
 * unter "Vergangene Spiele"); ohne Spielseite.
 */
function planPastRow(board: Board, e: PlanEntry, filtered: boolean): PastRow {
  const tail = e.cancelled ? 'abgesagt' : 'Ende';
  return {
    team: e.team,
    gameId: null,
    planId: e.id,
    lead: `${e.date.slice(8, 10)}.${e.date.slice(5, 7)}.`,
    title: filtered ? versus(e) : planTeam(board, e).name,
    detail: filtered ? tail : `${versus(e)} · ${tail}`,
    result: e.cancelled || !e.score ? '–' : `${e.score.own}:${e.score.opp}`,
    today: false,
  };
}

/** US5-S1, US5-S2: das früheste kommende, nicht abgesagte Planspiel (ab morgen). */
function nextPlan(board: Board, today: string, teams: string[], inScope: (team: string) => boolean): PlanEntry | null {
  return (
    board.plan
      .filter((e) => onDashboard(e) && !e.cancelled && e.date > today && teams.includes(e.team) && inScope(e.team))
      .sort(compareEntries)[0] ?? null
  );
}

/** FR-W26: Block ohne laufendes oder bevorstehendes Spiel heute. */
function emptyState(
  board: Board,
  e: { next: PlanEntry | null; done: boolean; known: boolean; filter: string; teams: string[] },
): EmptyState {
  const title = `Heute kein ${e.done ? 'weiteres ' : ''}Spiel${e.filter === FILTER_ALL ? '' : ` für ${e.filter}`}`;
  if (e.next) {
    const day = formatPlanDate(e.next.date).replace(' ', ', ');
    return {
      title,
      text: null,
      next: `Nächstes Spiel: ${day}${e.next.time ? ` · ${e.next.time}` : ''}`,
      nextMatch: `${planTeam(board, e.next).name} ${versus(e.next)} · ${e.next.venue === 'home' ? 'Heimspiel' : 'Auswärtsspiel'}`,
    };
  }
  const who = e.filter === FILTER_ALL ? e.teams : [e.filter];
  const text = e.known
    ? 'Kein weiteres Spiel im Spielplan.'
    : `Sobald ein Trainer ein Spiel${who.length > 0 ? ` von ${joinList(who, 'oder')}` : ''} anlegt, erscheint es hier.`;
  return { title, text, next: null, nextMatch: null };
}

/** US5-S7: kommende Planspiele ab morgen je Datum, gefiltert (heute stehen sie unter "Gleich"). */
function spielplanOf(board: Board, today: string, teams: string[], inScope: (team: string) => boolean): SpielplanView {
  const days = new Map<string, PlanRow[]>();
  const shown = board.plan.filter((e) => onDashboard(e) && e.date > today && teams.includes(e.team) && inScope(e.team));
  for (const e of shown.sort(compareEntries)) {
    const row: PlanRow = {
      id: e.id,
      lead: e.time ?? '–',
      title: `${e.team} ${versus(e)}`,
      detail: e.competition,
      state: e.cancelled ? 'abgesagt' : '',
      cancelled: e.cancelled,
    };
    days.set(e.date, [...(days.get(e.date) ?? []), row]);
  }
  return { days: [...days].map(([date, rows]) => ({ date, head: formatPlanDate(date), rows })) };
}

/** Spec 026 US1 bis US7: Spieltag der Eltern (R-W3). */
export function spieltagView(board: Board, serverNow: number, opts: SpieltagOptions): SpieltagView {
  const tz = opts.timeZone;
  const plan = board.plan.filter(onDashboard);
  const teams = teamsOf(board, plan);
  const today = dayKey(serverNow, tz);
  // US4-S4, US4-S5, F20: unbekannte Mannschaft oder nur eine Mannschaft gelten wie "Alle".
  const filter =
    opts.filter !== undefined && teams.length >= 2 && teams.includes(opts.filter) ? opts.filter : FILTER_ALL;
  const inScope = (team: string): boolean => filter === FILTER_ALL || team === filter;
  const mine = new Set(opts.mine ?? []);
  const states = board.games
    .filter((e) => teams.includes(e.snap.team) && inScope(e.snap.team))
    .map((e) => stateOf(e, serverNow, today, tz));
  // FR-T31: eigene Spiele nur unter "Dein Spiel"; Tor-Hinweise und "Vorbei" bleiben unberührt.
  const shown = states.filter((st) => !mine.has(st.entry.snap.gameId));
  const order = (a: GameState, b: GameState): number =>
    teams.indexOf(a.entry.snap.team) - teams.indexOf(b.entry.snap.team) || startOf(a.entry) - startOf(b.entry);
  const tafel = (e: BoardEntry): TafelData =>
    tafelOf(e.snap, { at: e.at, serverNow, own: opts.own.includes(e.snap.gameId), timeZone: tz });
  // FR-W25: das Spiel der offenen Spielseite meldet auch bei anderem Filter.
  const pin = opts.pinned;
  const pinned =
    pin && !inScope(pin.team) && teams.includes(pin.team)
      ? board.games.filter((e) => e.snap.team === pin.team && e.snap.gameId === pin.gameId)
      : [];
  const alertStates = [...states, ...pinned.map((e) => stateOf(e, serverNow, today, tz))];
  const now = shown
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
  const soon = soonRows(board, shown, teams, inScope, serverNow, opts, mine);
  const newestFirst = (a: GameState, b: GameState): number => startOf(b.entry) - startOf(a.entry);
  const finishedToday = states.filter((st) => st.group === 'finished' && st.today).sort(newestFirst);
  const filtered = filter !== FILTER_ALL;
  // F13: heutige immer vollständig, aufgefüllt mit früheren Spielen und (US5-S10) nur im Spielplan stehenden
  // Ergebnissen bzw. Absagen auf 10 Zeilen, neueste zuerst (Tag und Uhrzeit als Schlüssel).
  const earlier = [
    ...states
      .filter((st) => st.group === 'finished' && !st.today)
      .map((st) => ({
        at: `${dayKey(startOf(st.entry), tz)} ${formatClockTime(startOf(st.entry), tz)}`,
        row: pastRow(st, filtered, tz),
      })),
    ...board.plan
      .filter(
        (e) =>
          onDashboard(e) &&
          e.date < today &&
          teams.includes(e.team) &&
          inScope(e.team) &&
          (e.cancelled || e.score) &&
          !planUsed(board, e),
      )
      .map((e) => ({ at: `${e.date} ${e.time ?? '00:00'}`, row: planPastRow(board, e, filtered) })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, Math.max(0, PAST_ROWS - finishedToday.length))
    .map((x) => x.row);
  const past = [...finishedToday.map((st) => pastRow(st, filtered, tz)), ...earlier];
  const next = nextPlan(board, today, teams, inScope);
  const spielplan = spielplanOf(board, today, teams, inScope);
  const empty =
    now.length + soon.length + mine.size === 0
      ? emptyState(board, {
          next,
          done: finishedToday.length > 0,
          // Spielplan und "Vorbei" darunter widersprechen sonst dem Satz "Sobald ein Trainer …"
          known: past.length > 0 || spielplan.days.length > 0,
          filter,
          teams,
        })
      : null;
  const title = board.config?.title ?? null;
  return {
    head: { date: formatShortDay(serverNow, tz), title: title && title !== DEFAULT_LIVE_TITLE ? title : null },
    teams,
    filter,
    now,
    compact: now.length >= 2,
    soon,
    past,
    pastTitle: filter === FILTER_ALL ? 'Vorbei' : `Vorbei · ${filter} · letzte ${PAST_ROWS}`,
    empty,
    spielplan,
    alerts: alertStates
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
