import type { ComponentChildren, Ref } from 'preact';

interface Props {
  title: string;
  subtitle?: string;
  testId: string;
  onClose: () => void;
  /** Spec 028: Dialog mit Fokus (`useDialogFocus`); ohne bleibt das Blatt wie bisher. */
  dialogRef?: Ref<HTMLDivElement>;
  /** "Schließen" mindestens 64 pt hoch (Spielmenü, Spec 028 FR-C15). */
  tall?: boolean;
  children: ComponentChildren;
}

/** Aktionsblatt am unteren Rand (Menü "…", Tor-Aktionen). */
export function Sheet({ title, subtitle, testId, onClose, dialogRef, tall, children }: Props) {
  return (
    <div class="overlay overlay--bottom">
      <div class="overlay__backdrop" onClick={onClose} />
      <div
        class="sheet"
        ref={dialogRef}
        tabIndex={dialogRef ? -1 : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${testId}-title`}
        data-testid={testId}
      >
        <h2 id={`${testId}-title`} class="sheet__title">
          {title}
        </h2>
        {subtitle && <p class="sheet__subtitle">{subtitle}</p>}
        {children}
        <button type="button" class={tall ? 'btn btn--quiet btn--tall' : 'btn btn--quiet'} onClick={onClose}>
          Schließen
        </button>
      </div>
    </div>
  );
}
