import { homeAway, scorerLabel } from './goals';
import { teamShortLabel } from './history';
import { tickerWho, type Ticker } from './live-parent';
import { buildSnapshot } from './live-snapshot';
import { shortTeamName } from './team-name';
import type { Game, Goal, Player } from './types';

/**
 * Spec 025 (Sofort-Fix gegen stille Tore), PR 1: Ist ein Spiel "lokal", also nur auf diesem Handy? Schlank gehalten,
 * weil das Modul im Hauptbundle liegt (research.md R-09); die Oberfläche (Band, Kennzeichnung) wird nachgeladen.
 */

/** FR-F02: Band; FR-F06: kleine Kennzeichnung bei bewusst lokalem Spiel; sonst nichts. */
export type LocalKind = 'local' | 'localChosen' | 'none';

/** FR-F05, FR-F21: Marke an einem Tor (Statusmodell, "Zustand je Tor"). */
export type GoalMark = 'nur hier' | 'wartet' | 'gesendet' | 'sichtbar' | 'nicht sichtbar';

export const LOCAL_SENTENCE = 'Nur auf diesem Handy.';
/** Wortlaut des Bands (fett, Rest) und der kleinen Kennzeichnung; gemeinsam für Band und Rückfall-Band. */
export const LOCAL_BAND = { lead: LOCAL_SENTENCE, rest: ' Eltern sehen dieses Spiel nicht.' };
export const LOCAL_TAG = 'Nur auf diesem Handy';
/** Bis US5: Zweitknopf im Band öffnet die Hilfe; US5 ersetzt ihn durch "Eltern-Link einfügen" (FR-F03). */
export const LOCAL_HELP = { label: 'Was kann ich tun?', href: '#/hilfe/nur-auf-diesem-handy' };

export interface LocalInput {
  game: Game;
  /**
   * Dieses Handy sendet das Spiel an den Dienst: die Mannschaft gehört zum Spieltag (Trainer-Kopplung bzw. Eltern-Paket)
   * und "Nicht live senden" ist nicht gewählt. Ohne Kopplung und ohne Link immer false (FR-F01).
   */
  sends: boolean;
}

/**
 * FR-F01, FR-F04, FR-F06, F7: Jedes nicht beendete Spiel, das dieses Handy nicht sendet, ist lokal. Ausgenommen
 * sind übernommene Spiele (dort gilt der Hinweis "… tickert jetzt …"). Das Band gilt bis zum Schlusspfiff, bei einem
 * Elfmeterschießen bis zu dessen Ende.
 */
export function localKind({ game, sends }: LocalInput): LocalKind {
  const shootoutOpen = game.shootout !== undefined && !game.shootout.done;
  if (game.status === 'finished' && !shootoutOpen) return 'none';
  if (game.liveHandedOver && game.live === false) return 'none';
  if (sends) return 'none';
  return game.live === false ? 'localChosen' : 'local';
}

/** Satz hinter dem Stand im Meldeband (FR-F05); bewusst lokal und gesendete Spiele ohne Satz (PR 1). */
export const localSentence = (kind: LocalKind): string => (kind === 'local' ? LOCAL_SENTENCE : '');

/**
 * Stand Heim:Gast, auch bei Auswärtsspielen ("1:0"); mit `upTo` der Stand nach diesem Tor (Tore bis zu dessen
 * Uhrzeit), sonst der aktuelle. Entfernte Tore zählen nicht.
 */
export function scoreLine(game: Game, upTo?: Goal): string {
  const own = { own: 0, opp: 0 };
  for (const g of game.goals) if (g.deletedAt === null && (!upTo || g.at <= upTo.at)) own[g.side] += 1;
  const { home, away } = homeAway(game.venue, own);
  return `${home}:${away}`;
}

/**
 * FR-F05, F17, R-11: Meldeband nach dem Tor, "Tor <Torschütze oder Mannschaft>, <Stand>. <Satz>"; ohne Satz endet
 * es nach dem Stand.
 */
export function goalFlash(game: Game, goal: Goal, players: Player[], sentence: string): string {
  const who =
    goal.scorer === null
      ? goal.side === 'own'
        ? shortTeamName(game.ownTeam)
        : game.opponent
      : scorerLabel(goal, players);
  return `Tor ${who}, ${scoreLine(game, goal)}.${sentence === '' ? '' : ` ${sentence}`}`;
}

/** FR-F05: jedes nicht entfernte Tor eines lokalen, nicht bewusst lokalen Spiels trägt "nur hier". */
export function localMarks(game: Game, kind: LocalKind): Record<string, GoalMark> {
  const marks: Record<string, GoalMark> = {};
  if (kind !== 'local') return marks;
  for (const g of game.goals) if (g.deletedAt === null) marks[g.id] = 'nur hier';
  return marks;
}

/* ---------- PR 2: Ticker-Status in zwei Stufen (US2 bis US4, data-model.md) ---------- */

/** F3: so lange ohne eigenes Echo trotz Bestätigung, dann "noch nicht im Spieltag bestätigt". */
export const ECHO_WAIT_MS = 20_000;
/** F3: so lange gilt "eben bestätigt" nach dem ersten Echo. */
export const JUST_CONFIRMED_MS = 60_000;
/** F3: so lange ohne Bestätigung bei Netz, dann "Senden klappt gerade nicht" (wie `WAIT_AFTER_MS`, Spec 006). */
export const SERVICE_WAIT_MS = 30_000;

/** Bestätigungs-Eintrag des Senders je Spiel (`torticker-ack:<gameId>`, research.md R-03, R-05). */
export interface AckRecord {
  /** Inhaltsschlüssel des zuletzt bestätigten Stands (`tickerKey`). */
  key: string;
  /** Sendezeit der ersten Bestätigung dieses Inhalts; Herzschlag und Wiederholung ändern sie nicht (F16). */
  firstAt: number;
  /** Lokale Zeit dieser ersten Bestätigung (Start der 20-Sekunden-Grenze). */
  ackAt: number;
  /** Kennungen der nicht entfernten Tore im bestätigten Stand. */
  goals: string[];
  /** Bestätigter Stand Heim:Gast (S). */
  score: [number, number];
  /** Tor-Kennungen des zuletzt im Spieltag gesehenen Stands (F4, F5). */
  seenGoals: string[];
  /** Lokale Zeit des ersten Echos des aktuellen Inhalts (Start von "eben bestätigt"). */
  seenAt: number | null;
  /** Letzte Änderung (Aufräumen nach 48 Stunden). */
  at: number;
}

const liveGoals = (game: Game): Goal[] => game.goals.filter((g) => g.deletedAt === null);

/**
 * Inhaltsschlüssel eines Spiels, wie es gesendet würde, ohne Sendezeit und ohne Namen (die liest der Sender aus dem
 * Kader, der sich ohne neue Sendung ändern kann); Torschützen und Vorlagen als Verweis. Gemerkte Signale, "zuletzt
 * geteilt" und Lesezeichen gehören nicht zum Stand und ändern ihn nicht (F16).
 */
export function tickerKey(game: Game, team: string): string {
  const refs = liveGoals(game).map((g) => [g.scorer, g.assist ?? null]);
  return JSON.stringify([buildSnapshot(game, [], team, 0), refs]);
}

/** Neuer Bestätigungs-Eintrag für den Stand `game` mit Inhalt `key`; gesehene Tore bleiben. */
export function ackRecord(game: Game, key: string, firstAt: number, now: number, prev: AckRecord | null): AckRecord {
  const own = { own: 0, opp: 0 };
  for (const g of liveGoals(game)) own[g.side] += 1;
  const { home, away } = homeAway(game.venue, own);
  return {
    key,
    firstAt,
    ackAt: now,
    goals: liveGoals(game).map((g) => g.id),
    score: [home, away],
    seenGoals: prev?.seenGoals ?? [],
    seenAt: null,
    at: now,
  };
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Gemerkter Eintrag aus `localStorage`; Unvollständiges fällt weg. */
export function parseAck(text: string | null): AckRecord | null {
  let v: unknown;
  try {
    v = JSON.parse(text ?? '');
  } catch {
    return null;
  }
  if (typeof v !== 'object' || v === null) return null;
  const r = v as Record<string, unknown>;
  const score = r.score;
  const ok =
    typeof r.key === 'string' &&
    isNum(r.firstAt) &&
    isNum(r.ackAt) &&
    isNum(r.at) &&
    isIds(r.goals) &&
    isIds(r.seenGoals) &&
    Array.isArray(score) &&
    score.length === 2 &&
    isNum(score[0]) &&
    isNum(score[1]) &&
    (r.seenAt === null || isNum(r.seenAt));
  return ok ? (r as unknown as AckRecord) : null;
}

/** Eingabe der Statusberechnung (data-model.md `TickerInput`). */
export interface TickerInput {
  game: Game;
  device: 'parent' | 'trainer' | 'none';
  /** Dieses Handy sendet das Spiel (Mannschaft im Spieltag, nicht "Nicht live senden", nicht übernommen). */
  sending: boolean;
  /** Kurzlabel der Mannschaft im Spieltag (auch ausgeschaltet), sonst null. */
  team: string | null;
  handedOver: boolean;
  handedBy: Ticker | null;
  /** In dieser Sitzung vom Dienst erhalten? Eltern: erlaubt oder aus; Trainer immer erlaubt, sobald geladen. */
  config: 'unknown' | 'allowed' | 'off';
  /** Eltern: Mannschaft laut gemerkter Konfiguration aus (R-04a). */
  rememberedOff: boolean;
  online: boolean;
  pending: { key: string; since: number } | null;
  ack: AckRecord | null;
  /** Sendezeit des Stands dieses Spiels im Spieltag dieses Handys (eigenes Echo). */
  echoAt: number | null;
  currentKey: string;
  tickerName: string;
  now: number;
}

export type TickerRank = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Ausgabe (data-model.md `TickerView`). */
export interface TickerView {
  kind: 'local' | 'localChosen' | 'status' | 'none';
  rank: TickerRank | null;
  line1: string;
  line2: string;
  tone: 'alert' | 'neutral';
  marks: Record<string, GoalMark>;
  sentence: string;
  band: 'waiting' | 'waitingService' | 'off' | null;
  waiting: number;
  /** Rang 7 oder 2: nach dem Schlusspfiff darf die Verbindung enden (R-03). */
  settled: boolean;
  announce: 'polite' | 'assertive';
  /** Echo des bestätigten Stands bei bekannter Konfiguration gesehen (der Sender merkt sich die gesehenen Tore). */
  seen: boolean;
  /** Mannschaft für die Wortlaute der Bänder. */
  team: string;
}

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
  const goals = liveGoals(game);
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
  if (i.device === 'parent' && i.rememberedOff && i.config === 'unknown') return noNet();
  if (!i.sending || (finished && i.pending === null && ack === null)) {
    const kind = localKind({ game, sends: false });
    return {
      kind,
      rank: null,
      line1: '',
      line2: '',
      tone: 'neutral',
      marks: localMarks(game, kind),
      sentence: localSentence(kind),
      band: null,
      waiting: 0,
      settled: false,
      announce: 'polite',
      seen: false,
      team,
    };
  }

  const stand = scoreLine(game);
  const unsaved = stale || (i.pending !== null && i.pending.key !== ack.key);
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
