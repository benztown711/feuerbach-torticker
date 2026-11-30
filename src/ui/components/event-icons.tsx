import { getColor } from '../../domain/jersey-colors';
import type { CardColor } from '../../domain/types';

export function BookmarkIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" class="icon">
      <path d="M6.5 3.5h11v17l-5.5-4.2-5.5 4.2z" />
    </svg>
  );
}

/** Spec 003 FR-E09: neutrale Karte (Umriss) für den Knopf "Karte". */
export function CardIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" class="icon">
      <path d="M7 4.5h10v15H7z" />
    </svg>
  );
}

/** Wechsel: Pfeil hoch (rein), Pfeil runter (raus). */
export function SubIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" class="icon">
      <path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4" />
    </svg>
  );
}

/**
 * Spec 003 FR-E03: Kartensymbol in Gelb/Rot aus der Trikotpalette (design/trikot-farben.json),
 * Gelb-Rot als zwei Karten, Zeitstrafe als Uhr.
 */
export function CardGlyph({ card, size = 16 }: { card: CardColor; size?: number }) {
  if (card === 'zeit') {
    return (
      <svg width={size + 2} height={size + 2} viewBox="0 0 24 24" aria-hidden="true" class="icon">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </svg>
    );
  }
  const w = Math.round(size * 0.72);
  const fill = (id: string): string => getColor(id, true).value;
  if (card === 'gelbrot') {
    return (
      <svg width={w + 5} height={size + 3} viewBox={`0 0 ${w + 5} ${size + 3}`} aria-hidden="true" class="card-glyph">
        <rect x="0.5" y="0.5" width={w - 1} height={size - 1} style={{ fill: fill('gelb') }} />
        <rect x="5.5" y="3.5" width={w - 1} height={size - 1} style={{ fill: fill('rot') }} />
      </svg>
    );
  }
  return (
    <svg width={w} height={size} viewBox={`0 0 ${w} ${size}`} aria-hidden="true" class="card-glyph">
      <rect x="0.5" y="0.5" width={w - 1} height={size - 1} style={{ fill: fill(card) }} />
    </svg>
  );
}

/** Spec 025: Telefon (Umriss) für "Nur auf diesem Handy" in Band, Kennzeichnung und Torliste. */
export function PhoneIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" class="icon">
      <rect x="6" y="2" width="12" height="20" />
      <path d="M11 18h2" />
    </svg>
  );
}

/** Spec 025 FR-F21: Symbole der Zustände (Linien wie im Mockup), immer zusammen mit dem Wort. */
const STATE_PATHS = {
  /** "sichtbar": Haken */
  check: ['M20 6 9 17l-5-5'],
  /** "gesendet": Papierflieger */
  send: ['m22 2-7 20-4-9-9-4z', 'M22 2 11 13'],
  /** "wartet": Uhr */
  wait: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', 'M12 7v5l3 2'],
  /** "nicht sichtbar", Warnung: Dreieck */
  warn: ['M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', 'M12 9v4M12 17h.01'],
  /** "Kein Netz": durchgestrichenes Funksignal */
  off: [
    'm2 2 20 20',
    'M8.5 16.5a5 5 0 0 1 7 0',
    'M2 8.8a15 15 0 0 1 4.2-2.6',
    'M10.7 5.1A15 15 0 0 1 22 8.8',
    'M16.9 10.4a10 10 0 0 1 2 1.5',
    'M5 12a10 10 0 0 1 5.2-2.7',
    'M12 20h.01',
  ],
} as const;
export type StateIconName = keyof typeof STATE_PATHS;

export function StateIcon({ name, size = 16 }: { name: StateIconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" class="icon icon--round">
      {STATE_PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
