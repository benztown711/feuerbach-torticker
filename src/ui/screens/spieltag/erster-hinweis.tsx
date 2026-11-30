/**
 * Spec 026 US7, FR-W28: Einmaliger Hinweis beim ersten Öffnen. "OK" oder ein Tipp auf "Alle Tore" bestätigt ihn; die
 * Quittung steht auf dem Gerät (ohne Konto, ohne Dienst), ohne nutzbaren Speicher erscheint er nach dem Neuladen
 * wieder (US7-S2).
 */

const KEY = 'torticker-spieltag-hinweis';

export function hinweisBestaetigt(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function saveHinweis(): void {
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {
    // Speicher gesperrt: der Hinweis kommt nach dem Neuladen wieder.
  }
}

/** Keine Warnung: kein Alarm, keine Ansage (US7-S4); für Screenreader vor dem Filter. */
export function ErsterHinweis({ onOk }: { onOk: () => void }) {
  return (
    <div class="hinweis" data-testid="hinweis">
      <p class="hinweis__text">Hier siehst du alle Spiele von heute, live. Tippe auf „Alle Tore“ für Torschützen.</p>
      <button type="button" class="hinweis__ok" data-testid="hinweis-ok" onClick={onOk}>
        OK
      </button>
    </div>
  );
}
