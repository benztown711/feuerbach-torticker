import { teamShortLabel } from './history';
import { tickerWho } from './live-parent';
import {
  LOCAL_SENTENCE,
  localView,
  scoreLine,
  type GoalMark,
  type TickerInput,
  type TickerRank,
  type TickerView,
} from './ticker-status';
import type { Goal } from './types';

/**
 * Spec 025 PR 2 (US2 bis US4): Statusmodell der Spec als reine Funktion. Nachgeladen mit der Oberfläche
 * (`ticker-ui`), damit das Hauptbundle schlank bleibt (research.md R-09); der Sender braucht nur `ticker-status`.
 */
/** F3: so lange ohne eigenes Echo trotz Bestätigung, dann "noch nicht im Spieltag bestätigt". */
export const ECHO_WAIT_MS = 20_000;
/** F3: so lange gilt "eben bestätigt" nach dem ersten Echo. */
export const JUST_CONFIRMED_MS = 60_000;
/** F3: so lange ohne Bestätigung bei Netz, dann "Senden klappt gerade nicht" (wie `WAIT_AFTER_MS`, Spec 006). */
export const SERVICE_WAIT_MS = 30_000;

const SENTENCE: Record<TickerRank, string> = {
  1: LOCAL_SENTENCE,
  2: 'Nicht im Spieltag.',
  3: 'Wartet, kein Netz.',
  4: 'Senden klappt gerade nicht.',
  5: 'Wird gesendet.',
  6: 'Gesendet.',
  7: 'Im Spieltag sichtbar.',
};

const waitLine = (n: number): string =>
  n === 0
    ? 'Änderungen warten, gehen automatisch raus'
    : n === 1
      ? '1 Tor wartet, geht automatisch raus'
      : `${n} Tore warten, gehen automatisch raus`;

/** Jüngstes nicht entferntes Tor (nach Zeitpunkt). */
const youngest = (goals: Goal[]): Goal | undefined =>
  goals.reduce<Goal | undefined>((y, g) => (y === undefined || g.at >= y.at ? g : y), undefined);

const bandFor = (rank: TickerRank, waiting: number): TickerView['band'] =>
  rank === 2 ? 'off' : waiting === 0 ? null : rank === 3 ? 'waiting' : rank === 4 ? 'waitingService' : null;

/**
 * FR-F18 bis FR-F33: Statuszeile, Marken, Satz des Meldebands und Bänder nach dem Statusmodell der Spec (erste
 * zutreffende Zeile von oben). "Sichtbar" nur mit Echo des aktuellen, bestätigten Inhalts bei bekannter
 * Konfiguration (SC-025-02).
 */
export function tickerView(i: TickerInput): TickerView {
  const { game, ack } = i;
  const goals = game.goals.filter((g) => g.deletedAt === null);
  const team = i.team ?? teamShortLabel(game.ownTeam);
  const finished = game.status === 'finished' && !(game.shootout !== undefined && !game.shootout.done);
  const ackedIds = new Set(ack?.goals ?? []);
  const shownIds = new Set(ack?.seenGoals ?? []);
  const waiting = goals.filter((g) => !ackedIds.has(g.id)).length;
  const stale = ack === null || ack.key !== i.currentKey;
  const seen = !stale && i.config !== 'unknown' && i.echoAt !== null && i.echoAt >= ack.firstAt;
  const view = (rank: TickerRank, line1: string, line2: string, marks: Record<string, GoalMark>): TickerView => ({
    kind: 'status',
    rank,
    line1,
    line2,
    tone: rank <= 4 ? 'alert' : 'neutral',
    marks,
    sentence: SENTENCE[rank],
    band: bandFor(rank, waiting),
    waiting,
    settled: rank === 7 || rank === 2,
    announce: rank === 2 ? 'assertive' : 'polite',
    seen,
    team,
  });
  const marksWhere = (mark: GoalMark, pick: (g: Goal) => boolean): Record<string, GoalMark> =>
    Object.fromEntries(goals.filter(pick).map((g) => [g.id, mark]));
  const s = ack ? `Im Spieltag steht noch ${ack.score[0]}:${ack.score[1]}` : 'Dieses Spiel ist noch nicht im Spieltag';
  const waitMarks = marksWhere('wartet', (g) => !ackedIds.has(g.id));
  const noNet = (): TickerView => view(3, `Kein Netz. ${s}`, waitLine(waiting), waitMarks);

  if (i.handedOver) {
    const who = tickerWho(i.handedBy) ?? 'Ein anderes Handy';
    const marks = marksWhere('nur hier', (g) => !ackedIds.has(g.id));
    return view(1, 'Nur noch lokal erfasst', `${who} tickert jetzt ${team}`, marks);
  }
  if (i.device === 'parent' && i.team !== null && i.config === 'off') {
    const marks = marksWhere('nicht sichtbar', (g) => !shownIds.has(g.id));
    return view(2, 'Deine Tore erscheinen nicht im Spieltag.', `Eltern-Tickern ist für ${team} aus`, marks);
  }
  // R-04a: gemerktes "aus", Konfiguration noch unbekannt: weder "verworfen" noch lokal, sondern die Ränge 3 bis 6.
  const waitsForConfig = i.device === 'parent' && i.rememberedOff && i.config === 'unknown';
  const unsaved = stale || (i.pending !== null && i.pending.key !== ack.key);
  // Nach dem Schlusspfiff zählt nur, was der Sender noch hinausschickt; eine Korrektur, die nicht mehr hinausgeht
  // (Spec 017 FR-C06), zeigt keine Statuszeile statt endlos "Wird gesendet".
  const endedQuiet = finished && i.pending === null && (ack === null || unsaved);
  if ((!i.sending && !waitsForConfig) || endedQuiet) return localView(game, false, team);

  const stand = scoreLine(game);
  if (unsaved && !i.online) return noNet();
  if (unsaved && i.now - (i.pending?.since ?? i.now) >= SERVICE_WAIT_MS)
    return view(4, `Senden klappt gerade nicht. ${s}`, waitLine(waiting), waitMarks);
  const last = youngest(goals);
  // F4: "sichtbar" nur am jüngsten Tor; frühere tragen nur Abweichungen ("gesendet", "wartet").
  const marks: Record<string, GoalMark> = {};
  for (const g of goals) {
    if (!ackedIds.has(g.id)) marks[g.id] = 'wartet';
    else if (g === last) marks[g.id] = seen && !unsaved ? 'sichtbar' : 'gesendet';
    else if (!seen && !shownIds.has(g.id)) marks[g.id] = 'gesendet';
  }
  if (unsaved || ack === null) return view(5, `Wird gesendet: ${stand}`, 'noch nicht im Spieltag', marks);
  if (!seen) {
    const late = i.now - ack.ackAt >= ECHO_WAIT_MS;
    const line2 = late ? 'noch nicht im Spieltag bestätigt' : 'wird gleich im Spieltag sichtbar';
    return view(6, `Gesendet: ${stand}`, line2, marks);
  }
  const just = i.now - (ack.seenAt ?? i.now) < JUST_CONFIRMED_MS ? ' · eben bestätigt' : '';
  const who =
    i.device === 'trainer'
      ? `du tickerst als Trainer${i.tickerName === '' ? '' : ` ${i.tickerName}`}`
      : i.tickerName === ''
        ? 'du tickerst'
        : `du tickerst als ${i.tickerName}`;
  return view(7, `Im Spieltag sichtbar: ${stand}`, `${who}${just}`, marks);
}

/** FR-F27, FR-F30: Wortlaut des Bands über den Tor-Flächen (fetter Anfang, Rest); null ohne Band. */
export function bandText(v: TickerView): { lead: string; rest: string } | null {
  if (v.band === 'off') return { lead: `Eltern-Tickern für ${v.team} ist aus.`, rest: ' Sprich einen Trainer an.' };
  if (v.band === null) return null;
  const when = v.band === 'waiting' ? 'sobald Netz da ist' : 'sobald es wieder klappt';
  return v.waiting === 1
    ? { lead: '1 Tor wartet.', rest: ` Geht raus, ${when}. Weiter tickern ist ok.` }
    : { lead: `${v.waiting} Tore warten.`, rest: ` Sie gehen raus, ${when}. Weiter tickern ist ok.` };
}
