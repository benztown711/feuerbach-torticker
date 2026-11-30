import { cardText, subText } from '../../domain/events';
import { goalRows, goalWho, type GoalRow } from '../../domain/goals';
import { formatMinute } from '../../domain/minute';
import type { GoalMark } from '../../domain/ticker-status';
import type { Game, GameEvent, Goal, Player } from '../../domain/types';
import { BookmarkIcon, CardGlyph, PhoneIcon, StateIcon, SubIcon, type StateIconName } from './event-icons';

export { BookmarkIcon } from './event-icons';

interface Props {
  game: Game;
  players: Player[];
  onOpen: (goal: Goal) => void;
  /** Spec 003 FR-E06: Lesezeichen, Karten und Wechsel erscheinen mit in der Liste. */
  events?: GameEvent[];
  onOpenEvent?: (ev: GameEvent) => void;
  /** Spec 025 FR-F05: Marke je Tor-Kennung (z. B. "nur hier"), nicht klickbarer Teil der Zeile. */
  marks?: Record<string, GoalMark>;
}

/** Wie Screenreader die Marke lesen ("nur hier" allein wäre ohne die Sicht auf die Zeile unklar). */
const MARK_SPOKEN: Record<GoalMark, string> = {
  'nur hier': ' nur auf diesem Handy',
  wartet: ' wartet, noch nicht gesendet',
  gesendet: ' gesendet',
  sichtbar: ' sichtbar im Spieltag',
  'nicht sichtbar': ' nicht sichtbar, nicht im Spieltag',
};
const MARK_ICON: Record<Exclude<GoalMark, 'nur hier'>, StateIconName> = {
  wartet: 'wait',
  gesendet: 'send',
  sichtbar: 'check',
  'nicht sichtbar': 'warn',
};

/**
 * Spec 025 FR-F05, FR-F21: Symbol und Wort, für Screenreader ausgeschrieben (kein Bedienelement). Abweichungen
 * ("nur hier", "wartet", "nicht sichtbar") in Rot, "gesendet" und "sichtbar" ruhig.
 */
function Mark({ id, mark }: { id: string; mark: GoalMark | undefined }) {
  if (mark === undefined) return null;
  const quiet = mark === 'gesendet' || mark === 'sichtbar';
  return (
    <span class={quiet ? 'goal-mark goal-mark--quiet' : 'goal-mark'} data-testid={`goal-mark-${id}`} data-mark={mark}>
      {mark === 'nur hier' ? <PhoneIcon size={16} /> : <StateIcon name={MARK_ICON[mark]} />}
      <span class="goal-mark__word" aria-hidden="true">
        {mark}
      </span>
      <span class="visually-hidden">{MARK_SPOKEN[mark]}</span>
    </span>
  );
}

type Item = { at: number; row: GoalRow; ev?: undefined } | { at: number; ev: GameEvent; row?: undefined };

/** Spec 021 FR-W20: Pfeil am Zeilenende zeigt, dass sich die Zeile antippen lässt (für Screenreader verborgen). */
function Chevron() {
  return (
    <svg class="icon goal-row__chev" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

function EventRow({
  game,
  ev,
  players,
  onOpen,
}: {
  game: Game;
  ev: GameEvent;
  players: Player[];
  onOpen?: (ev: GameEvent) => void;
}) {
  const icon = ev.kind === 'mark' ? <BookmarkIcon /> : ev.kind === 'card' ? <CardGlyph card={ev.card} /> : <SubIcon />;
  const text =
    ev.kind === 'mark'
      ? ev.comment || 'Lesezeichen'
      : ev.kind === 'card'
        ? cardText(game, ev, players)
        : subText(ev, players);
  return (
    <button
      type="button"
      class={`goal-row goal-row--event goal-row--${ev.kind}`}
      data-testid={`${ev.kind === 'mark' ? 'mark' : 'event'}-row-${ev.id}`}
      onClick={() => onOpen?.(ev)}
    >
      <span class="goal-row__minute">{formatMinute(ev.minute, ev.stoppage)}</span>
      <span class="goal-row__score">{icon}</span>
      <span class="goal-row__team">{text}</span>
      {ev.kind === 'mark' && <span class="goal-row__tag goal-row__tag--private">nur für dich</span>}
      {onOpen && <Chevron />}
    </button>
  );
}

/** Tore und Ereignisse, neuestes oben, in sich scrollbar (FR-034, FR-E06); entfernte Tore durchgestrichen (FR-008). */
export function GoalList({ game, players, onOpen, events = [], onOpenEvent, marks = {} }: Props) {
  const items: Item[] = [
    ...goalRows(game).map((row) => ({ at: row.goal.at, row })),
    ...events.map((ev) => ({ at: ev.at, ev })),
  ].sort((a, b) => b.at - a.at);
  return (
    <section class="goal-list" aria-label="Torliste" data-testid="goal-list">
      {items.length === 0 && <p class="goal-list__empty">Noch keine Tore.</p>}
      {items.map((it) =>
        it.ev ? (
          <EventRow
            key={it.ev.id}
            game={game}
            ev={it.ev}
            players={players}
            {...(onOpenEvent ? { onOpen: onOpenEvent } : {})}
          />
        ) : (
          <button
            type="button"
            key={it.row.goal.id}
            class={it.row.removed ? 'goal-row goal-row--removed' : 'goal-row'}
            data-testid={`goal-row-${it.row.goal.id}`}
            onClick={() => onOpen(it.row.goal)}
          >
            <span class="goal-row__minute">{it.row.label}</span>
            <span class="goal-row__score">{it.row.score}</span>
            {/* Spec 009 FR-V11: mit Torschütze ohne Mannschaftsnamen, z. B. "Max (Vorlage: Ben)". */}
            <span class="goal-row__team">{goalWho(game, it.row.goal, players)}</span>
            <Mark id={it.row.goal.id} mark={marks[it.row.goal.id]} />
            {it.row.beforeTicker && <span class="goal-row__pre">vor Tickerbeginn</span>}
            {it.row.removed && <span class="goal-row__tag">entfernt</span>}
            <Chevron />
          </button>
        ),
      )}
    </section>
  );
}
