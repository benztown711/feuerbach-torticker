import '../../styles/start-head.css';
import '../../styles/tafel.css';

/**
 * Spec 028 US1 (FR-C02, R-S1): Unsichtbare Platzhalter mit dem längsten Beispielinhalt von Tafel und Sammeltafel. Sie
 * liegen im Hauptbundle und stehen vom ersten Bild an im Kopfbereich eines gekoppelten Handys; so hat er seine endgültige
 * Höhe schon vor dem Nachladen des Live-Teils (`start-head.tsx`), in jeder Schrift- und Breitenlage, und die Knöpfe
 * darunter springen nicht. Bewusst statisches Markup mit denselben Klassen wie `tafel.tsx`, ohne dessen Abhängigkeiten
 * (Farben, Ticker-Texte), damit das Hauptbundle klein bleibt (Budget). Ohne Kennungen, ohne Namen für Screenreader,
 * ohne Fokus.
 */

const Eye = () => (
  <svg class="tafel__foot-icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const Signal = () => (
  <svg class="tafel__icon tafel__icon--no-signal" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 20v-3M9 20v-7M14 20v-11M19 20V5M3 3l18 18" />
  </svg>
);

const Foot = ({ label }: { label: string }) => (
  <button type="button" class="tafel__foot tafel__foot--secondary tafel__foot--icon" tabIndex={-1}>
    <Eye />
    {label}
  </button>
);

const Live = ({ phase, cls }: { phase: string; cls?: string }) => (
  <div class="tafel__head">
    <span class="tafel__mark tafel__mark--live">
      <span class="tafel__dot" aria-hidden="true" />
      Live
    </span>
    <span class={cls ? `tafel__phase ${cls}` : 'tafel__phase'}>{phase}</span>
  </div>
);

/** Längstes Beispiel der einzelnen Tafel: lange Namen, zweistelliger Stand, zweizeilige Warnzeile. */
const GhostTafel = () => (
  <section class="tafel tafel--compact" data-compact="1">
    <div class="tafel__body">
      <div class="tafel__match">
        <span class="tafel__team">
          <span class="team__mark team__mark--none" aria-hidden="true" />
          <span class="tafel__name">Feuerbach E1 Mädchen</span>
        </span>
        <span class="tafel__score">
          <span class="t-ergebnis tafel__digits">10:9</span>
        </span>
        <span class="tafel__team">
          <span class="team__mark team__mark--none" aria-hidden="true" />
          <span class="tafel__name">FV Zuffenhausen II</span>
        </span>
      </div>
      <Live phase="2. Halbzeit · 14'" />
      <p class="tafel__line tafel__line--warn">
        <Signal />
        <span>
          Trainer <span class="ticker-tag">Jonas</span> tickert · Seit 35 Min keine Meldung vom Spielfeld
        </span>
      </p>
    </div>
    <Foot label="Zuschauen" />
  </section>
);

/** Längstes Beispiel der Sammeltafel: zwei lange Zeilen. */
const GhostSammel = () => (
  <section class="tafel tafel--compact tafel--sammel">
    <div class="tafel__body">
      <Live phase="3 Spiele laufen" cls="sammel__count" />
      <ul class="sammel__rows">
        <li>Feuerbach E1 Mädchen 10:9 FV Zuffenhausen II · 14'</li>
        <li>Feuerbach E2 Mädchen 10:9 TSV Musterstadt II · 14'</li>
      </ul>
    </div>
    <Foot label="Zum Spieltag" />
  </section>
);

export function Ghosts() {
  return (
    <div class="start__ghost" aria-hidden="true" inert>
      <GhostTafel />
      <GhostSammel />
    </div>
  );
}
