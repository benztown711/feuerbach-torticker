import type { ComponentType } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { LiveSpieltag } from '../../domain/types';
import { viewerLinkUrl } from '../../platform/live-setup';

/**
 * Spec 028 US4 (FR-C35, FR-C41): Karte "Eltern einladen" auf "Live für Eltern": Satz, Hauptknopf "Link für Eltern
 * teilen" (einziger Hauptknopf der Seite) und Zweitknopf "QR-Code für die Halle". Das Blatt mit dem Erzeuger wird erst
 * beim Tipp nachgeladen und liegt im Service-Worker-Cache (offline verfügbar).
 */

type SheetProps = { url: string; onClose: () => void };

/** Symbol "QR-Code" (Linien-Icon, design/README.md). */
function QrIcon() {
  return (
    <svg class="icon" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" />
      <path d="M7 7h0M17 7h0M7 17h0M14 14h2v2h-2zM18 14h2M14 18h2v2M18 18h2v2" />
    </svg>
  );
}

export function InviteCard({
  live,
  onShare,
  onMsg,
}: {
  live: LiveSpieltag;
  onShare: () => void;
  onMsg: (text: string) => void;
}) {
  const [Sheet, setSheet] = useState<ComponentType<SheetProps> | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const close = (): void => setSheet(null);
  // Der Fokus kehrt erst zum Knopf zurück, wenn das Blatt aus dem Dokument ist: davor holt ihn WebKit beim Entfernen
  // des Blatts (Dialog mit `tabIndex`) wieder weg.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (Sheet) wasOpen.current = true;
    else if (wasOpen.current) {
      wasOpen.current = false;
      opener.current?.focus();
    }
  }, [Sheet]);

  const open = (): void => {
    void import('./qr-sheet')
      // Funktionskomponente als Wert im Zustand: in eine Funktion packen, sonst ruft der Setter sie auf.
      .then((m) => setSheet(() => m.QrSheet))
      .catch(() => onMsg('Der QR-Code lässt sich gerade nicht laden. Teile den Link mit „Link für Eltern teilen“.'));
  };

  return (
    <>
      <section class="field card invite" data-testid="invite-card">
        <span class="t-label card__title">ELTERN EINLADEN</span>
        <p class="live__text" data-testid="invite-text">
          Eltern sehen alle Spiele live. Der Link gilt die ganze Saison.
        </p>
        <button type="button" class="btn btn--primary live__main" data-testid="btn-share-viewer" onClick={onShare}>
          Link für Eltern teilen
        </button>
        <button
          type="button"
          class="btn btn--secondary live__main invite__qr"
          data-testid="btn-qr"
          ref={opener}
          onClick={open}
        >
          <QrIcon />
          QR-Code für die Halle
        </button>
      </section>
      {Sheet && <Sheet url={viewerLinkUrl(live)} onClose={close} />}
    </>
  );
}
