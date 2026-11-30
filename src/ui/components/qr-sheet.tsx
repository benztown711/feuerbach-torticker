import { correction, generate } from 'lean-qr';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { integerModuleWidth, qrPathData } from '../../domain/qr-path';

/**
 * Spec 028 US4 (FR-C36 bis FR-C40, research.md R-Q1, R-Q3): Blatt "Eltern scannen und sind dabei". Wird nachgeladen,
 * damit `lean-qr` nicht im Einstieg landet; der Code entsteht auf dem Handy, ohne Anfrage an Dritte, und kodiert
 * nur die Adresse. Niedrigste Fehlerkorrekturstufe, damit der Code grob bleibt (Festlegung 16).
 */

interface Props {
  /** Genau die Adresse, die "Link für Eltern teilen" teilt. */
  url: string;
  onClose: () => void;
}

export function QrSheet({ url, onClose }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);

  // Die Adresse ändert sich nicht, solange das Blatt offen ist: einmal erzeugen.
  const [code] = useState(() => {
    try {
      const bits = generate(url, { minCorrectionLevel: correction.L, maxCorrectionLevel: correction.L });
      return qrPathData(bits.size, (x, y) => bits.get(x, y));
    } catch {
      return null;
    }
  });

  // Breite des Platzes im Blatt, damit jedes Modul ganze Gerätepixel breit wird (scharfe Kanten, FR-C39).
  useEffect(() => {
    const measure = (): void => setRoom(ground.current?.clientWidth ?? 0);
    measure();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (ground.current) ro?.observe(ground.current);
    return () => ro?.disconnect();
  }, []);

  // Dialog: Fokus ins Blatt, Escape schließt (der Fokus kehrt zum Knopf zurück, das übernimmt die Karte). Im Layout-Effekt,
  // damit beides schon steht, wenn das Blatt zu sehen ist: ein sofortiges Escape (oder Schließen) geht sonst unter Last
  // ins Leere, solange der Effekt nach dem ersten Bild noch aussteht.
  const closer = useRef(onClose);
  closer.current = onClose;
  useLayoutEffect(() => {
    dialog.current?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closer.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const width = code && room > 0 ? integerModuleWidth(room, code.view, window.devicePixelRatio || 1) : 0;

  return (
    <div class="overlay overlay--bottom">
      <div class="overlay__backdrop" onClick={onClose} />
      <div
        class="sheet qr-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-sheet-title"
        data-testid="qr-sheet"
        tabIndex={-1}
        ref={dialog}
      >
        <h2 id="qr-sheet-title" class="sheet__title qr-sheet__title">
          Eltern scannen und sind dabei
        </h2>
        <div class="qr" ref={ground}>
          {code ? (
            <svg
              class="qr__code"
              data-testid="qr-code"
              role="img"
              aria-label="QR-Code mit dem Link für Eltern"
              viewBox={`0 0 ${code.view} ${code.view}`}
              width={width || undefined}
              height={width || undefined}
              shape-rendering="crispEdges"
            >
              <rect class="qr__ground" width={code.view} height={code.view} />
              <path class="qr__modules" d={code.d} />
            </svg>
          ) : (
            <p class="sheet__text" role="alert" data-testid="qr-failed">
              Der Link ist zu lang für einen QR-Code. Teile ihn mit „Link für Eltern teilen“.
            </p>
          )}
        </div>
        <p class="sheet__text qr-sheet__text" data-testid="qr-text">
          Handy hochhalten oder an der Bande zeigen. Gleicher Link wie in WhatsApp.
        </p>
        <button type="button" class="btn btn--quiet qr-sheet__close" data-testid="qr-close" onClick={onClose}>
          Schließen
        </button>
      </div>
    </div>
  );
}
