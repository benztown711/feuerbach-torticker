import type { ComponentChildren } from 'preact';
import type { BoardEntry } from '../../../domain/live-board';
import type { PlanEntry } from '../../../domain/types';
import type { ReceiverState } from '../../../platform/live-receiver';
import { freeGameState, freeMark } from '../../../domain/free-game';
import { parentAllowed } from '../../../domain/live-parent';
import { spielRef } from '../../../domain/spieltag';
import { canTick } from '../../../platform/parent-ticker';
import { tafelOf, torliste } from '../../../domain/tafel';
import { Spielmenue, type SpielmenueItem } from '../../components/spielmenue';
import { Tafel } from '../../components/tafel';
import { SpieltagStatus } from './eltern-spieltag';
import { FreeGameBlock, FreeGameTick } from './free-game';

/**
 * Spec 026 US2, FR-W17 bis FR-W20, FR-W34: Spielseite "Alle Tore" mit "‹ Spieltag", Tafel, Zeile "<Name> tickert"
 * und Torliste neueste zuerst; Spielmenü "…" nur für Eltern mit Recht bei einem laufenden fremden Spiel.
 * Spec 027 (A-04): Die Adresse kann auch ein Planspiel nennen, das noch niemand angelegt hat; ist es frei, stehen
 * "Noch niemand tickert" und der Hauptknopf "Ich tickere dieses Spiel" darunter (US1, FR-T01 bis FR-T05).
 */

/** Was die Spielseite vom Ticker-Teil braucht (Eltern: `useTicker`, Trainer: `trainer-watch.tsx`). */
export interface SpielTicker {
  own: string[];
  resume: (e: BoardEntry) => (() => void) | null;
  menu: (
    e: BoardEntry,
    game: { running: boolean; ended: boolean; state: string; staleMinutes: number | null },
  ) => SpielmenueItem[];
  errorText: ComponentChildren;
  /**
   * Spec 027 US1: Handy ist ein Trainer-Handy (keine freie Spielseite); fehlt das Feld (Trainer-Fassung, 028), gilt
   * es als Trainer-Handy.
   */
  trainer?: boolean;
  /** Spec 027 US1-S4: "Ich tickere dieses Spiel" öffnet das Tickern-Blatt (nur Eltern). */
  startPlan?: (plan: PlanEntry) => void;
}

/**
 * Spec 028 US2: "Zuschauen"-Fassung für Trainer-Handys. Pfeil "‹ Start" bzw. "‹ Spieltag", Titel des Spielmenüs und der
 * Satz statt "Tore kommen von selbst." (`takeable`: das Menü bietet "Spiel übernehmen" und es ist wählbar; ohne Netz steht nur "Du schaust zu.").
 */
export interface WatchMode {
  back: string;
  menuTitle: (e: BoardEntry) => string;
  hint: (takeable: boolean) => string;
}

/** Kennung des Menüeintrags "Spiel übernehmen" (Spec 026 FR-W34). */
const TAKEOVER_ID = 'spielmenue-uebernehmen';

function Back({ onBack, label = 'Spieltag' }: { onBack: () => void; label?: string }) {
  return (
    <button type="button" class="spielseite__back" data-testid="spielseite-zurueck" onClick={onBack}>
      <span aria-hidden="true">‹</span> {label}
    </button>
  );
}

export function Spielseite({
  team,
  id,
  state,
  serverNow,
  flash,
  ticker,
  onBack,
  watch,
}: {
  team: string;
  id: string;
  state: ReceiverState;
  serverNow: number;
  flash: Set<string>;
  ticker: SpielTicker;
  onBack: () => void;
  watch?: WatchMode;
}) {
  const ref = state.board.config?.retired ? null : spielRef(state.board, team, id, serverNow);
  const offline = state.relay === 'offline';
  if (!ref) {
    return (
      <main class="page spieltag spielseite" data-testid="spielseite" aria-busy={!state.loaded}>
        <header class="spielseite__top">
          <h1 class="visually-hidden">Alle Tore</h1>
          <Back onBack={onBack} label={watch?.back} />
        </header>
        <SpieltagStatus relay={state.relay} liveAt={state.liveAt} />
        {state.loaded && (
          <div class="spielseite__gone">
            <p data-testid="spielseite-weg">Dieses Spiel wird nicht mehr angezeigt.</p>
            <Back onBack={onBack} label={watch?.back} />
          </div>
        )}
      </main>
    );
  }
  if (ref.kind === 'plan') {
    const board = state.board;
    const free = freeGameState({
      plan: ref.entry,
      serverNow,
      // 028: Trainer-Fassung (`watch`) und Trainer-Handys sehen weder Block noch Hauptknopf.
      trainer: !!watch || ticker.trainer !== false || !ticker.startPlan,
      allowed: parentAllowed(board.config, team),
      online: state.relay === 'live' && canTick(board, team),
    });
    return (
      <main class={`page spieltag spielseite${free === 'free' ? ' spielseite--frei' : ''}`} data-testid="spielseite">
        <header class="spielseite__top">
          <h1 class="visually-hidden">Alle Tore</h1>
          <Back onBack={onBack} label={watch?.back} />
        </header>
        <SpieltagStatus relay={state.relay} liveAt={state.liveAt} />
        <div class="spielseite__body">
          <Tafel
            home={ref.home}
            away={ref.away}
            score={null}
            mark={{ kind: 'begins', text: freeMark(ref.entry, serverNow) }}
            team={team}
            gameId={ref.entry.id}
          />
          {free === 'none' ? (
            <p class="torliste__leer" data-testid="torliste-leer">
              Noch keine Tore.
            </p>
          ) : (
            <FreeGameBlock state={free} team={team} />
          )}
        </div>
        {free === 'free' && ticker.startPlan && <FreeGameTick onTick={() => ticker.startPlan?.(ref.entry)} />}
      </main>
    );
  }
  const e = ref.entry;
  const own = ticker.own.includes(e.snap.gameId);
  const t = tafelOf(e.snap, { at: e.at, serverNow, own, plannedAt: ref.plannedAt });
  const resume = t.ended ? null : ticker.resume(e);
  const silent = serverNow - e.at;
  const items = ticker.menu(e, {
    running: t.running,
    ended: t.ended,
    state: `${t.score ?? '0:0'}, ${ref.state.phase}`,
    staleMinutes: silent >= 5 * 60_000 ? Math.floor(silent / 60_000) : null,
  });
  const list = torliste(e.snap);
  // Eltern: "Tore kommen von selbst." bei laufendem Spiel; Trainer: "Du schaust zu. …" bis zum Schlusspfiff (Spec 028).
  let hint: string | null = null;
  if (watch) hint = t.ended ? null : watch.hint(items.some((i) => i.testId === TAKEOVER_ID && !i.disabled));
  else if (t.running) hint = 'Tore kommen von selbst.';
  return (
    <main class="page spieltag spielseite" data-testid="spielseite">
      <header class="spielseite__top">
        <h1 class="visually-hidden">Alle Tore</h1>
        <Back onBack={onBack} label={watch?.back} />
        <Spielmenue items={items} title={watch?.menuTitle(e)} />
      </header>
      <SpieltagStatus relay={state.relay} liveAt={state.liveAt} />
      <div class="spielseite__body">
        <Tafel
          home={t.home}
          away={t.away}
          score={t.score}
          mark={t.mark}
          phase={t.phase}
          line={{ kind: 'ticker', ticker: t.ticker, fresh: offline ? null : t.freshness }}
          foot={resume ? { kind: 'primary', label: 'Weiter tickern', onClick: resume, testId: 'tafel-weiter' } : null}
          flash={flash.has(t.gameId)}
          team={t.team}
          gameId={t.gameId}
        />
        {/* Spec 028: Der Satz der Trainer steht gleich unter der Tafel, damit er auf dem iPhone SE ohne Scrollen sichtbar ist. */}
        {watch && hint && (
          <p class="spielseite__hint" data-testid="spielseite-hinweis">
            {hint}
          </p>
        )}
        {/* Spec 024: scheitert "Spiel übernehmen" aus dem Spielmenü, steht die Meldung hier, nicht im verborgenen Spieltag. */}
        {ticker.errorText}
        <section class="torliste" aria-labelledby="torliste-titel">
          <h2 class="abschnitt__title" id="torliste-titel">
            Tore
          </h2>
          {list.rows.length === 0 ? (
            <div class="torliste__leer" data-testid="torliste-leer">
              <p>Noch keine Tore.</p>
              {hint && !watch && <p data-testid="spielseite-hinweis">{hint}</p>}
            </div>
          ) : (
            <ol class="torliste__list" data-testid="torliste">
              {list.rows.map((r, i) =>
                r.kind === 'trenner' ? (
                  <li key={`t${i}`} class="torliste__trenner" data-testid="trenner">
                    {r.text}
                  </li>
                ) : (
                  <li
                    key={`g${list.rows.length - i}`}
                    class={`torliste__tor torliste__tor--${r.side}`}
                    data-testid="tor"
                  >
                    <span class="torliste__minute">{r.minute}</span>
                    <span class="torliste__who">
                      <span class="torliste__name">{r.who}</span>
                      {r.detail && <span class="torliste__detail">{r.detail}</span>}
                    </span>
                    <span class="torliste__score">{r.score}</span>
                  </li>
                ),
              )}
            </ol>
          )}
          {list.shootout && (
            <p class="torliste__shootout" data-testid="torliste-elfmeter">
              {list.shootout}
            </p>
          )}
          {list.rows.length > 0 && hint && !watch && (
            <p class="torliste__hint" data-testid="spielseite-hinweis">
              {hint}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
