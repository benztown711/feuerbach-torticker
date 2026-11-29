import { homeAway, scorerLabel } from './goals';
import { shortTeamName } from './team-name';
import type { Game, Goal, Player } from './types';

/**
 * Spec 025 (Sofort-Fix gegen stille Tore), PR 1: Ist ein Spiel "lokal", also nur auf diesem Handy? Schlank gehalten,
 * weil das Modul im Hauptbundle liegt (research.md R-09); die Oberfläche (Band, Kennzeichnung) wird nachgeladen.
 */

/** FR-F02: Band; FR-F06: kleine Kennzeichnung bei bewusst lokalem Spiel; sonst nichts. */
export type LocalKind = 'local' | 'localChosen' | 'none';

/** FR-F05: Marke an einem Tor (in PR 2 kommen die Marken der Statuszeile dazu). */
export type GoalMark = 'nur hier';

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
