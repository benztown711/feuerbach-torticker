import { useEffect, useRef } from 'preact/hooks';

/**
 * Ein Dialog (Blatt, Rückfrage): Beim Öffnen liegt der Fokus im Dialog (Screenreader lesen den Titel vor), beim
 * Schließen kehrt er dorthin zurück, wo er vorher war (Spec 028 US2-S17). Der Dialog braucht `tabIndex={-1}` und das
 * zurückgegebene `ref`. Eigene Datei: nur nachgeladene Bildschirme nutzen sie (Bundle-Budget).
 */
export function useDialogFocus() {
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = dialog.current;
    const before = document.activeElement;
    // Liegt der Fokus schon im Dialog (Eingabefeld mit Vorauswahl), bleibt er dort.
    if (el && !el.contains(before)) el.focus({ preventScroll: true });
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  return dialog;
}
