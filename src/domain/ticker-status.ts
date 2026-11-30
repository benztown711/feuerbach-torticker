import { homeAway, scorerLabel } from './goals';
import type { Ticker } from './live-parent';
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
/**
 * FR-F03 (US5): Knopf im Band. Ohne Trainer-Kopplung öffnet er das Blatt "Eltern-Link einfügen", auf einem
 * gekoppelten Trainer-Handy den bestehenden Weg "Live-Link für Eltern" (Spec 020 FR-E60).
 */
export const LOCAL_ACTION = { paste: 'Eltern-Link einfügen', share: 'Live-Link für Eltern' } as const;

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
  // FR-F06: "Nur auf diesem Handy lassen" (US5) gilt für dieses Spiel, auch wenn das Handy es senden könnte.
  if (game.localOnly === true) return 'localChosen';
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
  if (text === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(text);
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
  /** FR-F30: nur noch "Eltern-Tickern … ist aus" (FR-F27: wartende Tore meldet allein die Statuszeile). */
  band: 'off' | null;
  waiting: number;
  /** FR-F27: Zusatz für die einzeilige Statuszeile bei geringer Höhe ("· 1 Tor wartet"), sonst leer. */
  short: string;
  /** Rang 7 oder 2: nach dem Schlusspfiff darf die Verbindung enden (R-03). */
  settled: boolean;
  announce: 'polite' | 'assertive';
  /** Echo des bestätigten Stands bei bekannter Konfiguration gesehen (der Sender merkt sich die gesehenen Tore). */
  seen: boolean;
  /** Mannschaft für die Wortlaute der Bänder. */
  team: string;
}

/**
 * FR-F01 bis FR-F06: Ansicht ohne Statuszeile (Band, kleine Kennzeichnung oder nichts). Gilt auch, solange der
 * nachgeladene Teil mit `tickerView` fehlt: das Band eines lokalen Spiels steht dann trotzdem (nie still).
 */
export function localView(game: Game, sends: boolean, team: string): TickerView {
  const kind = localKind({ game, sends });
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
    short: '',
    settled: false,
    announce: 'polite',
    seen: false,
    team,
  };
}
