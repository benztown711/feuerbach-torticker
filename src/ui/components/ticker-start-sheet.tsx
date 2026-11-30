import { useEffect, useRef } from 'preact/hooks';
import type { StartSheetCase } from '../../domain/free-game';
import { checkTickerName, MAX_TICKER_NAME, type TickerLine } from '../../domain/live-parent';
import '../../styles/ticker-start.css';

/**
 * Spec 027 US2, US5 (FR-T07 bis FR-T16, FR-T38): ein Tickern-Blatt statt "Wie heißt du?" und "Du tickerst … als …".
 * Titel, Vorname (gemerkt), Kader nur als Anzahl, "Los geht’s", "Abbrechen"; die Fälle "aus", "tickert bereits",
 * "nicht mehr frei", "Kein Netz" und "Wird gestartet …" im selben Fenster. Nur in nachgeladenen Teilen.
 */

export const NO_NET_TEXT =
  'Kein Netz. Zum Starten braucht die App kurz Netz, damit nicht zwei Handys dasselbe Spiel tickern.';

export interface TickerStartProps {
  /** "E1 gegen FV Zuffenhausen tickern". */
  title: string;
  /** Kürzel der Mannschaft ("E1"). */
  team: string;
  kase: StartSheetCase;
  /** Eingabe im Feld. */
  name: string;
  /** Gespeicherter Ticker-Name ("" = noch keiner). */
  saved: string;
  /** Kinder in der geteilten Kader-Kopie beim Öffnen; 0 = kein Kader verteilt (FR-T08). */
  squad: number;
  /** Fall `busy`: wer schon tickert. */
  busy: TickerLine | null;
  error: string;
  onName: (v: string) => void;
  onGo: () => void;
  onCancel: () => void;
  /** Fall `busy`: "Zuschauen". */
  onWatch: () => void;
  /** Weg "Selbst tickern": "Trotzdem neues Spiel" (Spec 024 US3-S3). */
  onNew?: () => void;
}

export function TickerStartSheet(p: TickerStartProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  // FR-T16: Fokus ins Feld nur ohne gemerkten Namen, sonst auf den Dialog; danach zurück an den Auslöser.
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    if (p.name === '' && field.current) field.current.focus();
    else sheet.current?.focus();
    return () => {
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);
  const k = p.kase;
  const close = k === 'starting' ? () => undefined : p.onCancel;
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  const check = checkTickerName(p.name);
  const form = k === 'form' || k === 'offline' || k === 'starting';
  const title =
    k === 'off' ? (
      `Eltern-Tickern für ${p.team} ist aus.`
    ) : k === 'gone' ? (
      'Dieses Spiel ist nicht mehr frei.'
    ) : k === 'busy' ? (
      p.busy ? (
        <>
          <span class="ticker-tag">{p.busy.tag}</span> tickert bereits.
        </>
      ) : (
        'Dieses Spiel wird schon getickert.'
      )
    ) : (
      p.title
    );
  const submit = (e: Event): void => {
    e.preventDefault();
    if (k === 'form' && check.ok) p.onGo();
  };
  return (
    <div class="overlay overlay--bottom" onKeyDown={onKey}>
      <div class="overlay__backdrop" data-testid="ticker-start-backdrop" onClick={close} />
      <div
        ref={sheet}
        class="sheet ticker-start"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticker-start-title"
        tabIndex={-1}
        data-testid="ticker-start"
        data-case={k}
      >
        <h2 id="ticker-start-title" class="sheet__title ticker-start__title">
          {title}
        </h2>
        {form && (
          <form class="ticker-start__form" id="ticker-start-form" onSubmit={submit}>
            {/* Design-Check: kurze Beschriftung, die Klammer als eigene Zeile; der zugängliche Name bleibt ganz. */}
            <label class="ticker-start__label" for="ticker-start-name">
              Dein Vorname <span class="ticker-start__hint">(sehen alle, nicht den deines Kindes)</span>
            </label>
            <div class="ticker-start__field">
              <input
                ref={field}
                id="ticker-start-name"
                class="input ticker-start__input"
                data-testid="ticker-start-name"
                value={p.name}
                maxLength={MAX_TICKER_NAME}
                autocomplete="given-name"
                placeholder="z. B. Paul"
                disabled={k === 'starting'}
                aria-describedby={k === 'offline' ? 'ticker-start-net' : undefined}
                onInput={(e) => p.onName(e.currentTarget.value)}
              />
              {p.saved !== '' && check.name === p.saved && (
                <span class="ticker-start__saved" data-testid="ticker-start-saved">
                  gemerkt
                </span>
              )}
            </div>
            {k === 'offline' && (
              <p class="ticker-start__net" id="ticker-start-net" role="status" data-testid="ticker-start-offline">
                {NO_NET_TEXT}
              </p>
            )}
            <p class="ticker-start__squad" data-testid="ticker-start-squad">
              {p.squad > 0
                ? `Kader ${p.team} ist da (${p.squad}). Bei jedem Tor kannst du den Torschützen antippen.`
                : `Kein Kader für ${p.team} verteilt. Tore zählen dann ohne Torschützen.`}
            </p>
            {p.error && (
              <p class="field__error" role="status" data-testid="ticker-start-error">
                {p.error}
              </p>
            )}
          </form>
        )}
        {k === 'off' && <p class="sheet__subtitle">Sprich einen Trainer an.</p>}
        {k === 'busy' && <p class="sheet__subtitle">Meist reicht Zuschauen.</p>}
        {/* Design-Check: Hauptknopf und "Abbrechen" stehen am Blattende fest, auch mit Tastatur bzw. großer Schrift. */}
        <div class="ticker-start__foot">
          {form && (
            <button
              type="submit"
              form="ticker-start-form"
              class="btn ticker-start__go"
              data-testid="ticker-go"
              disabled={k !== 'form' || !check.ok}
            >
              {k === 'starting' ? 'Wird gestartet …' : 'Los geht’s'}
            </button>
          )}
          {k === 'busy' && (
            <button type="button" class="btn ticker-start__go" data-testid="ticker-busy-watch" onClick={p.onWatch}>
              Zuschauen
            </button>
          )}
          {k === 'busy' && p.onNew && (
            <button type="button" class="btn btn--secondary btn--tall" data-testid="ticker-busy-new" onClick={p.onNew}>
              Trotzdem neues Spiel
            </button>
          )}
          {(k === 'off' || k === 'gone') && (
            <button
              type="button"
              class="btn ticker-start__go"
              data-testid={k === 'off' ? 'ticker-off-ok' : 'ticker-gone-ok'}
              onClick={p.onCancel}
            >
              OK
            </button>
          )}
          {k !== 'off' && k !== 'gone' && (
            <button
              type="button"
              class="btn ticker-start__cancel"
              data-testid="ticker-cancel"
              disabled={k === 'starting'}
              onClick={p.onCancel}
            >
              Abbrechen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
