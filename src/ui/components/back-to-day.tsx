/**
 * Spec 027 FR-T36, FR-T37: Zurück-Pfeil "‹ Spieltag" der Eltern (Spielbildschirm, "Neues Spiel"). Pfeil als Symbol
 * und das Wort "Spieltag", Bedienfläche mindestens 64 × 64 pt, zugänglicher Name "Zurück zum Spieltag" (enthält das
 * sichtbare Wort, WCAG 2.5.3). Liegt im Hauptbundle, deshalb ohne eigene Abhängigkeiten.
 */
export function BackToDay({ onClick, testId }: { onClick: () => void; testId: string }) {
  return (
    <button type="button" class="back-day" data-testid={testId} aria-label="Zurück zum Spieltag" onClick={onClick}>
      <span class="back-day__arrow" aria-hidden="true">
        ‹
      </span>
      Spieltag
    </button>
  );
}
