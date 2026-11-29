import { useState } from 'preact/hooks';
import { Sheet } from './sheet';

/**
 * Spec 026 FR-W34: Spielmenü "…" oben rechts auf der Spielseite. 026 liefert "Spiel übernehmen" (Eltern), Spec 028
 * ergänzt "Stand als Text teilen" (Trainer) über weitere Einträge, ohne die Komponente zu ändern.
 */

export interface SpielmenueItem {
  label: string;
  /** Erklärung unter dem Eintrag (z. B. 028). */
  detail?: string;
  onSelect: () => void;
  disabled?: boolean;
  testId?: string;
}

export function Spielmenue({ items }: { items: SpielmenueItem[] }) {
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;
  return (
    <>
      <button
        type="button"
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
        <Sheet title="Spiel" testId="spielmenue-sheet" onClose={() => setOpen(false)}>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              class="btn btn--secondary btn--tall spielmenue__item"
              data-testid={item.testId}
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              <span>{item.label}</span>
              {item.detail && <span class="spielmenue__detail">{item.detail}</span>}
            </button>
          ))}
        </Sheet>
      )}
    </>
  );
}
