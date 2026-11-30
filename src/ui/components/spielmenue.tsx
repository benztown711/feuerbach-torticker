import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { useDialogFocus } from './dialog-focus';
import { Sheet } from './sheet';

/**
 * Spec 026 FR-W34: Spielmenü "…" oben rechts auf der Spielseite. 026 liefert "Spiel übernehmen" (Eltern), Spec 028
 * ergänzt "Stand als Text teilen" (Trainer) über weitere Einträge, ohne die Komponente zu ändern.
 */

export interface SpielmenueItem {
  label: string;
  /** Erklärung unter dem Eintrag (Spec 028: "Zwischenstand für WhatsApp", Beschreibung von "Spiel übernehmen"). */
  detail?: ComponentChildren;
  onSelect: () => void;
  disabled?: boolean;
  testId?: string;
}

/** Das Blatt ist ein Dialog mit Fokus; er gilt nur, solange das Blatt offen ist (eigene Komponente). */
function MenuSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const dialog = useDialogFocus();
  return (
    <Sheet title={title} testId="spielmenue-sheet" onClose={onClose} dialogRef={dialog} tall>
      {children}
    </Sheet>
  );
}

/**
 * `title` ist der Titel des Blatts (Spec 028: "E2 gegen TSV Musterstadt"), sonst "Spiel". Beim Schließen kehrt der
 * Fokus zum Knopf "Spielmenü" zurück (Spec 028 US2-S17).
 */
export function Spielmenue({ items, title = 'Spiel' }: { items: SpielmenueItem[]; title?: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = (): void => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  };
  if (items.length === 0) return null;
  return (
    <>
      <button
        type="button"
        ref={button}
        class="spielmenue__btn"
        aria-label="Spielmenü"
        aria-haspopup="dialog"
        data-testid="spielmenue"
        onClick={() => setOpen(true)}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" class="icon icon--filled">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open && (
        <MenuSheet title={title} onClose={close}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              class={
                item.detail
                  ? 'btn btn--secondary btn--tall spielmenue__item spielmenue__item--detail'
                  : 'btn btn--secondary btn--tall spielmenue__item'
              }
              data-testid={item.testId}
              disabled={item.disabled}
              onClick={() => {
                close();
                item.onSelect();
              }}
            >
              <span>{item.label}</span>
              {item.detail && (
                <span class="spielmenue__detail" data-testid={item.testId ? `${item.testId}-detail` : undefined}>
                  {item.detail}
                </span>
              )}
            </button>
          ))}
        </MenuSheet>
      )}
    </>
  );
}
