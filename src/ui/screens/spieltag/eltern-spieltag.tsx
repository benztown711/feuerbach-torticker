import type { ComponentChildren } from 'preact';
import { formatClockTime, type PlanSection, type RecentTeam } from '../../../domain/live-board';
import type { NowGame, SpieltagView } from '../../../domain/spieltag';
import type { RelayState } from '../../../platform/relay';
import { Tafel } from '../../components/tafel';
import { DashPlan, DashRecent } from '../live-dashboard';
import { PastZeile, SoonZeile } from './spiel-zeile';
import { SpieltagKopf } from './spieltag-kopf';
import type { useTicker } from './use-ticker';

/**
 * Spec 026 US1 bis US3, FR-W01: Eltern-Spieltag mit Kopf, Statuszeile (nur ohne Verbindung), "Jetzt" (Tafeln),
 * "Gleich", fester Platz "Spiel nicht dabei? Selbst tickern", "Vorbei", "Spielplan" und Fußzeile. Übergang F3:
 * Schalter "Ton bei Toren" unter dem Kopf, "Letzte Spiele" unter "Vorbei", "Spielplan" ohne "Vergangene Spiele".
 */

type Ticker = ReturnType<typeof useTicker>;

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
  plan,
  recent,
  sound,
  helpHref,
  onShare,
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
  plan: PlanSection;
  recent: RecentTeam[];
  /** Übergang F3: Schalter "Ton bei Toren" (bis US6). */
  sound: ComponentChildren;
  helpHref: string;
  onShare: () => void;
  onOpen: (team: string, id: string) => void;
  /** FR-E26: Berührung irgendwo schaltet einen gesperrten Ton frei. */
  onTouch: () => void;
}) {
  const offline = relay === 'offline';
  return (
    <main class="page spieltag" data-testid="spieltag" hidden={hidden} onClick={onTouch} onTouchEnd={onTouch}>
      <SpieltagKopf date={v.head.date} title={v.head.title} helpHref={helpHref} onShare={onShare} />
      <SpieltagStatus relay={relay} liveAt={liveAt} />
      {sound}
      <div class="spieltag__body">
        {v.retired && (
          <p
            class="spieltag-status spieltag-status--alert spieltag__retired"
            role="status"
            data-testid="spieltag-retired"
          >
            „{title}“ wurde neu ausgestellt. Bitte den neuen Link aus der Elterngruppe öffnen.
          </p>
        )}
        {v.empty && (
          <section class="spieltag-leer" data-testid="spieltag-leer">
            <h2 class="spieltag-leer__title">{v.empty.title}</h2>
            <p class="spieltag-leer__text">{v.empty.text}</p>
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
                  onOpen={() => onOpen(g.tafel.team, g.tafel.gameId)}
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
                    onTick={ticker.tick(r)}
                  />
                );
              })}
            </div>
          </Abschnitt>
        )}
        {ticker.selfTick}
        {v.past.length > 0 && (
          <Abschnitt id="vorbei" title="Vorbei">
            <div class="abschnitt__list">
              {v.past.map((r) => (
                <PastZeile key={`${r.team}/${r.gameId}`} row={r} onOpen={() => onOpen(r.team, r.gameId)} />
              ))}
            </div>
          </Abschnitt>
        )}
        <DashRecent recent={recent} />
        <DashPlan section={{ ...plan, past: [] }} />
      </div>
      <footer class="spieltag-fuss" data-testid="spieltag-fuss">
        <p>Aktualisiert sich von selbst.</p>
      </footer>
    </main>
  );
}
