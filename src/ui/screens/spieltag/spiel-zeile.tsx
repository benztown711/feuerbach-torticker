import { Fragment, type ComponentChildren } from 'preact';
import { getColor } from '../../../domain/jersey-colors';
import type { PastRow, SoonRow } from '../../../domain/spieltag';

/**
 * Spec 026 FR-W14, FR-W15, FR-W21: Zeilen unter "Gleich" und "Vorbei". Eine Zeile mit Ziel (angelegtes Spiel,
 * beendetes Spiel) ist ein Knopf zur Spielseite (US2-S9); ein Planspiel ohne angelegtes Spiel ist keiner. Der
 * Ticker-Knopf steht als eigenes Bedienelement unter der Zeile in derselben Karte (US3-S1).
 */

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

/** Pfeil einer Zeile mit Ziel (US2-S9), nur Schmuck. */
function Chevron() {
  return (
    <svg class="zeile__chev" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

/**
 * Segmente "gegen X · in 10 Min · niemand tickert": Der Trennpunkt hängt mit festem Leerzeichen am Ende des Segments
 * davor, damit keine Zeile mit "·" beginnt; Folgesegmente brechen nicht um ("in 10 Min" bleibt zusammen).
 */
function Segments({ parts }: { parts: ComponentChildren[] }) {
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          {i === 0 ? <span>{p}</span> : <span class="zeile__seg">{p}</span>}
          {i < parts.length - 1 && '\u00a0·'}
        </Fragment>
      ))}
    </>
  );
}

function Body({
  lead,
  title,
  color,
  detail,
  right,
  chevron,
}: {
  lead: string;
  title: string;
  color?: string | null;
  detail: ComponentChildren;
  right?: string;
  chevron: boolean;
}) {
  return (
    <>
      <span class="zeile__lead">{lead}</span>
      <span class="zeile__text">
        <span class="zeile__title">
          {color !== undefined && <Mark color={color} />}
          {title}
        </span>
        <span class="zeile__detail" data-testid="zeile-detail">
          {detail}
        </span>
      </span>
      {(right !== undefined || chevron) && (
        <span class="zeile__end">
          {right !== undefined && (
            <strong class="zeile__result" data-testid="zeile-ergebnis">
              {right}
            </strong>
          )}
          {chevron && <Chevron />}
        </span>
      )}
    </>
  );
}

/** Zeile oder Knopf, je nachdem ob es ein Ziel gibt. */
function Row({
  onOpen,
  attrs,
  children,
}: {
  onOpen: (() => void) | null;
  attrs: Record<string, string | undefined>;
  children: ComponentChildren;
}) {
  return onOpen ? (
    <button type="button" class="zeile zeile--btn" {...attrs} onClick={onOpen}>
      {children}
    </button>
  ) : (
    <div class="zeile" {...attrs}>
      {children}
    </div>
  );
}

export function SoonZeile({
  row,
  onOpen,
  onTick,
}: {
  row: SoonRow;
  onOpen: (() => void) | null;
  /** US3-S1: "Ich tickere dieses Spiel", sonst `null`. */
  onTick: (() => void) | null;
}) {
  const parts: ComponentChildren[] = row.detail.split(' · ');
  if (row.ticker)
    parts.push(
      <>
        {row.ticker.before}
        <span class="ticker-tag">{row.ticker.tag}</span>
        {row.ticker.after}
      </>,
    );
  if (onTick) parts.push('niemand tickert');
  const detail = <Segments parts={parts} />;
  const attrs = {
    'data-testid': 'zeile',
    'data-team': row.team,
    'data-game': row.gameId ?? undefined,
    'data-plan': row.planId ?? undefined,
  };
  const line = (
    <Row onOpen={onOpen} attrs={attrs}>
      <Body lead={row.time} title={row.teamName} color={row.color} detail={detail} chevron={!!onOpen} />
    </Row>
  );
  if (!onTick) return line;
  return (
    <div class="zeile-karte" data-testid={`tick-karte-${row.planId}`}>
      {line}
      <button type="button" class="zeile-karte__tick" data-testid={`tick-${row.planId}`} onClick={onTick}>
        <span class="zeile-karte__title">Ich tickere dieses Spiel</span>
        <span class="zeile-karte__sub">bin in der Halle</span>
      </button>
    </div>
  );
}

/** Ohne Spielseite (nur im Spielplan eingetragenes Ergebnis bzw. Absage, US5-S10) ist die Zeile kein Knopf. */
export function PastZeile({ row, onOpen }: { row: PastRow; onOpen: (() => void) | null }) {
  return (
    <Row
      onOpen={onOpen}
      attrs={{
        'data-testid': 'zeile',
        'data-team': row.team,
        'data-game': row.gameId ?? undefined,
        'data-plan': row.planId,
      }}
    >
      <Body
        lead={row.lead}
        title={row.title}
        detail={<Segments parts={row.detail.split(' · ')} />}
        right={row.result}
        chevron={!!onOpen}
      />
    </Row>
  );
}
