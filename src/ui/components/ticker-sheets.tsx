import { checkTickerName, MAX_TICKER_NAME, type TickerLine } from '../../domain/live-parent';
import { cardSubtitle, cardTitle } from '../../domain/takeover-text';
import { Tagged } from './tagged';

/**
 * Spec 024: Rückfrage vor dem Übernehmen und hervorgehobener Ticker-Name. Den Start übernimmt seit Spec 027 das
 * Tickern-Blatt (`ticker-start-sheet.tsx`); "Wie heißt du?", "Du tickerst … als …" und "Übernehmen" im Blatt
 * "tickert bereits" entfallen (FR-T07, FR-T43). Teil des nachgeladenen Spieltags (Bundle-Budget).
 */

/** FR-E06: "Paul tickert bereits" mit hervorgehobenem Namen. */
export function TickerText({ line }: { line: TickerLine }) {
  return (
    <>
      {line.before}
      <span class="ticker-tag">{line.tag}</span>
      {line.after}
    </>
  );
}

function Dialog({
  testId,
  title,
  children,
}: {
  testId: string;
  title: preact.ComponentChildren;
  children: preact.ComponentChildren;
}) {
  return (
    <div class="overlay overlay--bottom">
      <div class="overlay__backdrop" />
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby={`${testId}-title`} data-testid={testId}>
        <h2 id={`${testId}-title`} class="sheet__title">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}

/** US2-S3, US2-S8: Rückfrage vor dem Übernehmen; Wortlaut nach Spec 025 FR-F35 Zeile 2. */
export function TakeoverSheet({
  who,
  state,
  staleMinutes,
  me,
  team,
  askName,
  onYes,
  onNo,
}: {
  /** Name des bisherigen Tickers ("Paul", "Trainer Jonas"); null = "Ein anderes Handy". */
  who: string | null;
  /** Stand und Minute, z. B. "1:0, 12'". */
  state: string;
  staleMinutes: number | null;
  /** Ticker-Name dieses Handys ("Anna"), wie er danach im Stand steht. */
  me: string;
  /** Kurzform der Mannschaft ("E2"). */
  team: string;
  /** Spec 027 US6-S3, FR-T43: ohne gemerkten Namen fragt die Rückfrage den Vornamen mit ab. */
  askName?: (name: string) => void;
  onYes: () => void;
  onNo: () => void;
}) {
  const ok = !askName || checkTickerName(me).ok;
  return (
    <Dialog testId="ticker-takeover" title={<Tagged parts={cardTitle(who, state, staleMinutes)} />}>
      <p class="sheet__subtitle">
        <Tagged parts={cardSubtitle(who, me.trim() || '…', team)} />
      </p>
      {askName && (
        <div class="ticker-form">
          <label class="field__label" for="ticker-takeover-name">
            Dein Vorname (sehen alle, nicht den deines Kindes)
          </label>
          <input
            id="ticker-takeover-name"
            class="input"
            data-testid="ticker-takeover-name"
            value={me}
            maxLength={MAX_TICKER_NAME}
            autocomplete="given-name"
            placeholder="z. B. Paul"
            onInput={(e) => askName(e.currentTarget.value)}
          />
        </div>
      )}
      <button
        type="button"
        class="btn btn--primary btn--tall"
        data-testid="ticker-takeover-yes"
        disabled={!ok}
        onClick={onYes}
      >
        Übernehmen
      </button>
      <button type="button" class="btn btn--quiet" data-testid="ticker-takeover-no" onClick={onNo}>
        Abbrechen
      </button>
    </Dialog>
  );
}
