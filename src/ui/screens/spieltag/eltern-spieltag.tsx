import type { ComponentChildren } from 'preact';
import { formatClockTime } from '../../../domain/live-board';
import type { NowGame, SpieltagView } from '../../../domain/spieltag';
import type { RelayState } from '../../../platform/relay';
import { Tafel } from '../../components/tafel';
import { DeinSpiel, type DeinItem } from './dein-spiel';
import { ErsterHinweis } from './erster-hinweis';
import { FilterLeiste } from './filter-leiste';
import { PastZeile, SoonZeile } from './spiel-zeile';
import { SpielplanAbschnitt } from './spielplan-abschnitt';
import type { useTicker } from './use-ticker';

/**
 * Spec 026 FR-W01: Eltern-Spieltag mit Kopf (Ton, Teilen, Hilfe), optionalem Hinweis (US7) und Filter (US4),
 * Statuszeile (nur ohne Verbindung), Zustand ohne Spiel (US5), "Jetzt" (Tafeln), "Gleich", fester Platz "Spiel nicht
 * dabei? Selbst tickern", "Vorbei", "Spielplan" und Fußzeile. Spec 028 US3: derselbe Aufbau in der App der Trainer
 * (`trainer-spieltag.tsx`) mit eigenem Kopf und eigenen Ticker-Wegen. Spec 027 US4: "Dein Spiel" als erster
 * Abschnitt unter Hinweis und Filter, über "Jetzt"; der Filter blendet ihn nie aus (FR-T30, FR-T31).
 */

type Ticker = Pick<ReturnType<typeof useTicker>, 'resume' | 'tick' | 'selfTick'>;

/** Funkloch-Symbol, nur Schmuck: der Text daneben trägt die Aussage (Spec 020 FR-E34). */
function NoSignal() {
  return (
    <svg class="spieltag-status__icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20v-3M9 20v-7M14 20v-11M19 20V5M3 3l18 18" />
    </svg>
  );
}

/** F10, US1-S10: Statuszeile nur beim Verbindungsaufbau und ohne Verbindung. */
export function SpieltagStatus({ relay, liveAt }: { relay: RelayState; liveAt: number | null }) {
  if (relay === 'live') return null;
  const since = liveAt === null ? '' : ` · Stand von ${formatClockTime(liveAt)} Uhr`;
  const offline = relay === 'offline';
  return (
    <p
      class={offline ? 'spieltag-status spieltag-status--alert' : 'spieltag-status'}
      data-testid="spieltag-status"
      data-state={relay}
    >
      {offline ? <NoSignal /> : <span class="live-pill__dot" aria-hidden="true" />}
      <span role="status">{offline ? `Keine Verbindung${since}. Aktualisiert sich von selbst.` : 'Verbinde …'}</span>
    </p>
  );
}

function Abschnitt({ id, title, children }: { id: string; title: string; children: ComponentChildren }) {
  return (
    <section class="abschnitt" data-testid={`abschnitt-${id}`} aria-labelledby={`abschnitt-${id}-titel`}>
      <h2 class="abschnitt__title" id={`abschnitt-${id}-titel`}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Tafel eines laufenden Spiels mit Fuß "Alle Tore" bzw. "Weiter tickern" (US1-S2, US1-S11). */
export function JetztTafel({
  game,
  compact,
  flash,
  offline,
  resume,
  onOpen,
}: {
  game: NowGame;
  compact: boolean;
  flash: boolean;
  offline: boolean;
  resume: (() => void) | null;
  onOpen: () => void;
}) {
  const t = game.tafel;
  return (
    <Tafel
      home={t.home}
      away={t.away}
      score={t.score}
      mark={t.mark}
      phase={t.phase}
      last={t.last}
      line={{ kind: 'ticker', ticker: t.ticker, fresh: offline ? null : t.freshness }}
      foot={
        resume
          ? { kind: 'primary', label: 'Weiter tickern', onClick: resume, testId: 'tafel-weiter' }
          : { kind: 'secondary', label: 'Alle Tore', onClick: onOpen, testId: 'alle-tore' }
      }
      compact={compact}
      flash={flash}
      team={t.team}
      gameId={t.gameId}
    />
  );
}

export function ElternSpieltag({
  v,
  title,
  relay,
  liveAt,
  hidden,
  flash,
  ticker,
  own,
  kopf,
  retiredText,
  onFilter,
  hint,
  onOpen,
  onTouch,
}: {
  v: SpieltagView;
  /** Titel des Spieltags (auch der Standardtitel), für "neu ausgestellt". */
  title: string;
  relay: RelayState;
  liveAt: number | null;
  hidden: boolean;
  flash: Set<string>;
  ticker: Ticker;
  /** Spec 027 US4: Spiele dieses Handys für "Dein Spiel" (stehen nicht zusätzlich unter "Jetzt"/"Gleich"). */
  own: DeinItem[];
  /** Kopf: bei Eltern mit Ton, Teilen und Hilfe (`SpieltagKopf`), bei Trainern mit "‹ Start" (Spec 028 US3). */
  kopf: ComponentChildren;
  /** Hinweis bei "neu ausgestellt"; ohne Angabe der Satz für Eltern. */
  retiredText?: string;
  /** US4: Mannschaft wählen ("all" oder Kürzel). */
  onFilter: (key: string) => void;
  /** US7: Hinweis beim ersten Öffnen noch zu zeigen; `onOk` bestätigt ihn. */
  hint: { show: boolean; onOk: () => void };
  onOpen: (team: string, id: string) => void;
  /** FR-E26: Berührung irgendwo schaltet einen gesperrten Ton frei. */
  onTouch?: () => void;
}) {
  const offline = relay === 'offline';
  // US7-S1, US7-S3: nur mit mindestens einer Tafel unter "Jetzt" (der Hinweis nennt "Alle Tore", das "Dein Spiel"
  // nicht hat).
  const showHint = hint.show && v.now.length > 0;
  return (
    <main
      class={showHint ? 'page spieltag spieltag--hinweis' : 'page spieltag'}
      data-testid="spieltag"
      hidden={hidden}
      onClick={onTouch}
      onTouchEnd={onTouch}
    >
      {kopf}
      <SpieltagStatus relay={relay} liveAt={liveAt} />
      <div class="spieltag__body">
        {v.retired && (
          <p
            class="spieltag-status spieltag-status--alert spieltag__retired"
            role="status"
            data-testid="spieltag-retired"
          >
            {retiredText ?? `„${title}“ wurde neu ausgestellt. Bitte den neuen Link aus der Elterngruppe öffnen.`}
          </p>
        )}
        {/* US7-S1: im Quelltext zwischen Kopf und Filter, optisch unten angedockt. */}
        {showHint && <ErsterHinweis onOk={hint.onOk} />}
        <FilterLeiste teams={v.teams} value={v.filter} onPick={onFilter} />
        <DeinSpiel items={own} />
        {v.empty && (
          <section class="spieltag-leer" data-testid="spieltag-leer">
            <h2 class={v.empty.next ? 'spieltag-leer__title spieltag-leer__title--ruhig' : 'spieltag-leer__title'}>
              {v.empty.title}
            </h2>
            {v.empty.next && (
              <div class="spieltag-leer__next" data-testid="naechstes-spiel">
                <strong>{v.empty.next}</strong>
                <span>{v.empty.nextMatch}</span>
              </div>
            )}
            {v.empty.text && <p class="spieltag-leer__text">{v.empty.text}</p>}
          </section>
        )}
        {v.now.length > 0 && (
          <Abschnitt id="jetzt" title="Jetzt">
            <div class="abschnitt__list">
              {v.now.map((g) => (
                <JetztTafel
                  key={`${g.tafel.team}/${g.tafel.gameId}`}
                  game={g}
                  compact={v.compact}
                  flash={flash.has(g.tafel.gameId)}
                  offline={offline}
                  resume={ticker.resume(g.entry)}
                  onOpen={() => {
                    // US7-S2: ein Tipp auf "Alle Tore" bestätigt auch den Hinweis.
                    if (hint.show) hint.onOk();
                    onOpen(g.tafel.team, g.tafel.gameId);
                  }}
                />
              ))}
            </div>
          </Abschnitt>
        )}
        {v.soon.length > 0 && (
          <Abschnitt id="gleich" title="Gleich">
            <div class="abschnitt__list">
              {v.soon.map((r) => {
                const gameId = r.gameId;
                return (
                  <SoonZeile
                    key={r.key}
                    row={r}
                    onOpen={gameId ? () => onOpen(r.team, gameId) : null}
                    onTick={ticker.tick(r, onOpen)}
                  />
                );
              })}
            </div>
          </Abschnitt>
        )}
        {ticker.selfTick}
        {v.past.length > 0 && (
          <Abschnitt id="vorbei" title={v.pastTitle}>
            <div class="abschnitt__list">
              {v.past.map((r) => {
                const id = r.gameId;
                return (
                  <PastZeile
                    key={`${r.team}/${id ?? r.planId}`}
                    row={r}
                    onOpen={id === null ? null : () => onOpen(r.team, id)}
                  />
                );
              })}
            </div>
          </Abschnitt>
        )}
        <SpielplanAbschnitt plan={v.spielplan} />
      </div>
      <footer class="spieltag-fuss" data-testid="spieltag-fuss">
        <p>Aktualisiert sich von selbst.</p>
      </footer>
    </main>
  );
}
