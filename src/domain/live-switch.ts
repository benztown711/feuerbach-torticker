import { teamShortLabel } from './history';
import { dayKey, runningElsewhere, scoreOf, stateOf, type Board } from './live-board';
import { findLink } from './live-link';
import { allowedTeams, tickerOf, tickerWho } from './live-parent';
import { isSquadList } from './squad-list';
import { OTHER_PHONE, type Part } from './takeover-text';
import { scoreLine } from './ticker-status';
import type { EventPerson, Game, LiveConfig, Player, ViewerLink } from './types';
import { normalizeName } from './validation';

/**
 * Spec 025 US5 (PR 3, data-model.md "Erkannter Spieltag"): ein lokales Spiel über den eingefügten Link für Eltern
 * live schalten. Nachgeladen mit dem Blatt "Eltern-Link einfügen" (Bundle-Budget).
 */

/** Was in der Zwischenablage bzw. im Einfügefeld steht (US5-S3, S9, S10). */
export type Pasted = { kind: 'view'; view: ViewerLink } | { kind: 'trainer' } | { kind: 'squad' } | { kind: 'invalid' };

export function classifyPasted(text: string | null): Pasted {
  const t = text ?? '';
  const link = findLink(t);
  if (link.kind === 'view') return { kind: 'view', view: link.view };
  if (link.kind !== 'invalid') return { kind: 'trainer' };
  return isSquadList(t) ? { kind: 'squad' } : { kind: 'invalid' };
}

/**
 * FR-F09, F10: Mannschaft des Spieltags, deren Name (normalisiert) oder Kurzform ("E1") zum Spiel passt; sonst null.
 * Nie automatisch, nur bei Treffer (auch nicht bei nur einer Mannschaft).
 */
export function matchTeam(ownTeam: string, config: LiveConfig | null): string | null {
  if (!config) return null;
  const name = normalizeName(ownTeam);
  const short = normalizeName(teamShortLabel(ownTeam));
  const byName = (config.m ?? []).find(([, n]) => normalizeName(n) === name)?.[0];
  return byName ?? config.teams.find((k) => normalizeName(k) === short) ?? null;
}

export type LinkState =
  | 'checking'
  | 'offline'
  | 'timeout'
  | 'invalid'
  | 'trainer'
  | 'squad'
  | 'gone'
  | 'noKit'
  | 'allOff'
  | 'teamOff'
  | 'pick'
  | 'busy'
  | 'ready';

/** FR-F13, Zeile 4 FR-F35: wer schon tickert und wie es dort steht. */
export interface Busy {
  /** `tickerWho`: Name, "Trainer Jonas", "Trainer"; null = "Ein anderes Handy". */
  who: string | null;
  score: string;
  minute: string;
}

export interface LinkCheck {
  state: LinkState;
  title: string;
  teams: string[];
  /** Mannschaften mit "Eltern dürfen tickern" an (FR-F09). */
  choices: string[];
  team: string | null;
  busy: Busy | null;
  needsName: boolean;
}

export interface CheckInput {
  online: boolean;
  /** Erster Stand vom Dienst ist da (`whenSettled`); sonst antwortet der Spieltag nicht. */
  loaded: boolean;
  board: Board;
  game: Game;
  /** In "Für welche Mannschaft?" gewählt. */
  pick: string | null;
  /** "Trotzdem live schalten". */
  force: boolean;
  /** Spiele dieses Handys, die es selbst sendet (zählen nicht als "tickert bereits"). */
  ownIds: string[];
  serverNow: number;
  tickerName: string;
  timeZone?: string;
}

/** Meldungen im Blatt (US5-S9 bis S13, S17, S18); "teamOff" nennt die Mannschaft (`linkMessage`). */
export const LINK_MESSAGES = {
  checking: 'Prüfe Link …',
  offline: 'Kein Netz. Der Link kann erst mit Netz geprüft werden.',
  timeout: 'Der Spieltag antwortet nicht. Versuche es noch einmal.',
  invalid: 'Das ist kein Link zum Spieltag. Kopiere den Link aus der Elterngruppe noch einmal.',
  trainer:
    'Das ist ein Trainer-Link, kein Link für Eltern. Trainer koppeln auf dem Startbildschirm unter „Eltern live zuschauen lassen“ → „Link einfügen“.',
  squad: 'Das ist eine Kader-Liste, kein Link für Eltern.',
  gone: 'Dieser Link gilt nicht mehr. Frag in der Elterngruppe nach dem neuen Link.',
  noKit: 'Dieser Spieltag erlaubt das Tickern für Eltern noch nicht. Frag einen Trainer.',
  allOff: 'Eltern-Tickern ist ausgeschaltet. Sprich einen Trainer an.',
} as const;

const result = (state: LinkState, o: Partial<LinkCheck> = {}): LinkCheck => ({
  state,
  title: '',
  teams: [],
  choices: [],
  team: null,
  busy: null,
  needsName: false,
  ...o,
});

/** US5-S2 bis S18: Ergebnis der Prüfung eines Links (Board des eigenen Empfängers) für dieses Spiel. */
export function linkCheck(i: CheckInput): LinkCheck {
  if (!i.online) return result('offline');
  if (!i.loaded) return result('timeout');
  const config = i.board.config;
  if (!config || config.retired) return result('gone');
  const base = { title: config.title, teams: config.teams };
  if (!i.board.kit || !i.board.signedConfig || !config.m) return result('noKit', base);
  const choices = allowedTeams(config);
  if (choices.length === 0) return result('allOff', base);
  const team = i.pick ?? matchTeam(i.game.ownTeam, config);
  if (team === null) return result('pick', { ...base, choices });
  if (!choices.includes(team)) return result('teamOff', { ...base, choices, team });
  const entry = runningElsewhere(i.board, team, i.ownIds, i.serverNow, i.timeZone);
  const busy = entry && {
    who: tickerWho(tickerOf(entry.snap)),
    score: scoreOf(entry.snap),
    minute: stateOf(entry, i.serverNow, dayKey(i.serverNow, i.timeZone), i.timeZone).phase,
  };
  const found = { ...base, choices, team, busy, needsName: i.tickerName.trim() === '' };
  return result(busy && !i.force ? 'busy' : 'ready', found);
}

/** Meldung zum Zustand; leer, wenn das Blatt keine zeigt (Auswahl, Rückfrage, erkannt). */
export function linkMessage(c: LinkCheck): string {
  if (c.state === 'teamOff') return `Eltern-Tickern ist für ${String(c.team)} aus. Sprich einen Trainer an.`;
  return c.state in LINK_MESSAGES ? LINK_MESSAGES[c.state as keyof typeof LINK_MESSAGES] : '';
}

/** Zeile der Erkannt-Karte: Bezeichnung und (fett gezeigter) Wert. */
export type CardLine = [label: string, value: string];

/** US5-S4: "Spieltag: Unser Spieltag (E1, E2)". */
export const spieltagLine = (title: string, teams: string[]): CardLine => [
  'Spieltag',
  `${title} (${teams.join(', ')})`,
];

/**
 * US5-S2, FR-F08 (Design-Check #118, Wortlaut ab Spec 026): Erkannt-Karte in kurzen Zeilen. Ohne Namen (FR-F10)
 * "deinen Vornamen".
 */
export function recognizedLines(o: {
  title: string;
  teams: string[];
  team: string;
  game: Game;
  name: string;
}): CardLine[] {
  return [
    spieltagLine(o.title, o.teams),
    ['Mannschaft', o.team],
    ['Stand', `${scoreLine(o.game)}, mit Uhr`],
    ['Alle sehen', o.name === '' ? 'deinen Vornamen' : `„${o.name} tickert“`],
  ];
}

/** Zeile 4 FR-F35 (US5-S15): Titel der Rückfrage, der Name hervorgehoben. */
export const busyTitle = (who: string | null, team: string): Part[] =>
  who === null ? [`${OTHER_PHONE} tickert bereits ${team}.`] : [{ tag: who }, ` tickert bereits ${team}.`];

/** Zeile 4 FR-F35: "Dort steht es 1:0 (12'). Dein Spiel steht 2:0." */
export const busyText = (b: Busy, own: string): string =>
  `Dort steht es ${b.score} (${b.minute}). Dein Spiel steht ${own}.`;

/**
 * FR-F11, research.md R-02: dasselbe Spiel live schalten. Mannschaft aus der Konfiguration, `live: true`, ohne
 * `localOnly`; Personen aus dem eigenen Kader als Freitext (die Eltern-Fassung zeigt die Kader-Kopie). Kennung, Uhr,
 * Tore und Anlegezeit bleiben.
 */
export function liveSwitchGame(game: Game, teamName: string, players: Player[]): Game {
  const person = (p: EventPerson): EventPerson => {
    if (p?.kind !== 'player') return p;
    const name = players.find((x) => x.id === p.playerId)?.name;
    return name === undefined ? null : { kind: 'text', text: name };
  };
  const next: Game = {
    ...game,
    ownTeam: teamName,
    live: true,
    goals: game.goals.map((g) => (g.scorer?.kind === 'player' ? { ...g, scorer: person(g.scorer) } : g)),
  };
  if (game.events) next.events = game.events.map((e) => (e.kind === 'card' ? { ...e, who: person(e.who) } : e));
  if (game.shootout)
    next.shootout = { ...game.shootout, shots: game.shootout.shots.map((s) => ({ ...s, who: person(s.who) })) };
  delete next.localOnly;
  delete next.livePrivate;
  return next;
}
