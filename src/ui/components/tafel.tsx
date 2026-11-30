import type { ComponentChildren } from 'preact';
import { getColor } from '../../domain/jersey-colors';
import type { Freshness } from '../../domain/live-board';
import { tafelLineText, type TafelMark, type TafelTeam, type TafelTicker } from '../../domain/tafel';
import '../../styles/tafel.css';

/**
 * Spec 026 FR-W06 bis FR-W13: Anzeigetafel eines Spiels. Rein darstellend (nur Props, kein Empfänger, kein Speicher,
 * keine Live-Ansage); Datenquelle ist `src/domain/tafel.ts`. Jeder optionale Teil fehlt ganz, wenn er nicht gesetzt
 * ist. Einziges Bedienelement ist der Fuß (F4, FR-W05).
 */

export type TafelLine =
  | { kind: 'ticker'; ticker: TafelTicker | null; fresh: Freshness | null }
  | { kind: 'note'; text: string; alert?: boolean; icon?: 'no-signal' };

export interface TafelFoot {
  /** `primary`: Hauptknopf (`rot-tief`/`on-rot`); `secondary`: Zweitknopf-Zeile (`surface` mit `ink`-Rahmen). */
  kind: 'primary' | 'secondary';
  label: string;
  onClick: () => void;
  ariaLabel?: string;
  testId?: string;
  /** Symbol links vom Text (Spec 028: Auge bei "Zuschauen"); der Text steht dann linksbündig daneben. */
  icon?: ComponentChildren;
}

export interface TafelProps {
  home: TafelTeam;
  away: TafelTeam;
  /** `null`: "–:–". */
  score: string | null;
  mark?: TafelMark | { kind: 'custom'; text: string } | null;
  phase?: string | null;
  /** Wird in der Kompaktform nie gezeigt. */
  last?: string | null;
  line?: TafelLine | null;
  foot?: TafelFoot | null;
  /** Rahmen `rot-tief` 3 px. */
  framed?: boolean;
  /** Kleinerer Stand, ohne "Zuletzt" (FR-W08). */
  compact?: boolean;
  /** Stand hervorgehoben (FR-W12). */
  flash?: boolean;
  /** Name des Bereichs für Screenreader; Vorgabe "<Heim> gegen <Gast>". */
  label?: string;
  team?: string;
  gameId?: string;
  /**
   * Nur Platzhalter (Spec 028 R-S1): rein für das Maß der Höhe, unsichtbar. Ohne Kennungen (`data-testid`), ohne Name
   * für Screenreader und ohne Fokus, damit weder Tests noch Hilfen den Platzhalter finden.
   */
  ghost?: boolean;
}

/** Trikotfarbe; unbekannt: leerer Platzhalter, damit die Namen bündig bleiben. */
function Mark({ color }: { color: string | null }) {
  const value = color ? getColor(color)?.value : undefined;
  return (
    <span
      class={value ? 'team__mark' : 'team__mark team__mark--none'}
      style={value ? { background: value } : undefined}
      aria-hidden="true"
    />
  );
}

/** Funkloch-Symbol, nur Schmuck: der Text daneben trägt die Aussage (Spec 020 FR-E34). */
export function NoSignal() {
  return (
    <svg class="tafel__icon tafel__icon--no-signal" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20v-3M9 20v-7M14 20v-11M19 20V5M3 3l18 18" />
    </svg>
  );
}

/** Stift vor "<Name> tickert", nur Schmuck. */
function Pen() {
  return (
    <svg class="tafel__icon tafel__icon--pen" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4" />
    </svg>
  );
}

function Team({ team, testId }: { team: TafelTeam; testId: string | undefined }) {
  return (
    <span class="tafel__team" data-testid={testId}>
      <Mark color={team.color} />
      <span class="tafel__name">{team.name}</span>
    </span>
  );
}

function Line({ line, ghost }: { line: TafelLine; ghost: boolean }) {
  const testId = ghost ? undefined : 'tafel-zeile';
  if (line.kind === 'note') {
    return (
      <p class={line.alert ? 'tafel__line tafel__line--alert' : 'tafel__line'} data-testid={testId}>
        {line.icon === 'no-signal' && <NoSignal />}
        <span>{line.text}</span>
      </p>
    );
  }
  const text = tafelLineText(line.ticker, line.fresh);
  if (!text) return null;
  const warn = line.fresh?.kind === 'silent';
  return (
    <p class={warn ? 'tafel__line tafel__line--warn' : 'tafel__line'} data-testid={testId}>
      {warn ? <NoSignal /> : <Pen />}
      <span>
        {text.before}
        {text.tag && <span class="ticker-tag">{text.tag}</span>}
        {text.after}
      </span>
    </p>
  );
}

/** "2:1" als "2 zu 1" für Screenreader; die großen Ziffern daneben sind verborgen (US1-S19). */
const spoken = (score: string | null): string => (score === null ? 'Noch kein Stand' : score.replace(':', ' zu '));

export function Tafel(p: TafelProps) {
  const classes = ['tafel'];
  if (p.compact) classes.push('tafel--compact');
  if (p.framed) classes.push('tafel--framed');
  if (p.flash) classes.push('tafel--flash');
  const mark = p.mark ?? null;
  const markClass = mark ? `tafel__mark tafel__mark--${mark.kind}` : '';
  const id = (testId: string): string | undefined => (p.ghost ? undefined : testId);
  return (
    <section
      class={classes.join(' ')}
      aria-label={p.ghost ? undefined : (p.label ?? `${p.home.name} gegen ${p.away.name}`)}
      data-testid={id('tafel')}
      data-team={p.ghost ? undefined : p.team}
      data-game={p.ghost ? undefined : p.gameId}
      data-compact={p.compact ? '1' : undefined}
    >
      <div class="tafel__body">
        {/* Für Screenreader zuerst Mannschaften und Stand, dann Marke und Phase: die Kopfzeile steht per CSS oben. */}
        <div class="tafel__match">
          <Team team={p.home} testId={id('tafel-heim')} />
          <span class="tafel__score">
            <span class="t-ergebnis tafel__digits" aria-hidden="true" data-testid={id('tafel-stand')}>
              {p.score ?? '–:–'}
            </span>
            <span class="visually-hidden">{spoken(p.score)}</span>
          </span>
          <Team team={p.away} testId={id('tafel-gast')} />
        </div>
        {(mark || p.phase) && (
          <div class="tafel__head">
            {mark && (
              <span class={markClass} data-testid={id('tafel-marke')}>
                {mark.kind === 'live' && <span class="tafel__dot" aria-hidden="true" />}
                {mark.kind === 'live' ? 'Live' : mark.text}
              </span>
            )}
            {p.phase && (
              <span class="tafel__phase" data-testid={id('tafel-phase')}>
                {p.phase}
              </span>
            )}
          </div>
        )}
        {p.last && !p.compact && (
          <p class="tafel__last" data-testid={id('tafel-zuletzt')}>
            Zuletzt: {p.last}
          </p>
        )}
        {p.line && <Line line={p.line} ghost={p.ghost === true} />}
      </div>
      {p.foot && (
        <button
          type="button"
          class={`tafel__foot tafel__foot--${p.foot.kind}${p.foot.icon ? ' tafel__foot--icon' : ''}`}
          data-testid={id(p.foot.testId ?? 'tafel-fuss')}
          aria-label={p.foot.ariaLabel}
          tabIndex={p.ghost ? -1 : undefined}
          onClick={p.foot.onClick}
        >
          {p.foot.icon}
          {p.foot.label}
        </button>
      )}
    </section>
  );
}
