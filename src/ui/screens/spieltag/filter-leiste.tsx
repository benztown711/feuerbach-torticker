import { FILTER_ALL } from '../../../domain/spieltag';

/**
 * Spec 026 US4, FR-W24: Leiste "Alle · E1 · E2" (Gruppe "Mannschaft"). Die Wahl wird auf dem Gerät gemerkt (ohne Konto,
 * ohne Dienst); ohne nutzbaren Speicher (privates Surfen) gilt sie bis zum Neuladen (US4-S3).
 */

/** Je Link getrennt (Thema des Live-Spieltags): Kürzel wie "E2" gelten nur für diesen Spieltag. */
const key = (topic: string): string => `torticker-spieltag-filter:${topic}`;

export function savedFilter(topic: string): string {
  try {
    return window.localStorage.getItem(key(topic)) ?? FILTER_ALL;
  } catch {
    return FILTER_ALL;
  }
}

export function saveFilter(topic: string, team: string): void {
  try {
    window.localStorage.setItem(key(topic), team);
  } catch {
    // Speicher gesperrt: die Wahl gilt nur bis zum Neuladen.
  }
}

/** Nur bei mindestens zwei Mannschaften (US4-S1, US4-S5); Knöpfe mindestens 64 × 64 pt, umbrechend (US4-S7). */
export function FilterLeiste({
  teams,
  value,
  onPick,
}: {
  teams: string[];
  value: string;
  onPick: (key: string) => void;
}) {
  if (teams.length < 2) return null;
  return (
    <div class="filter" role="group" aria-label="Mannschaft" data-testid="filter">
      {[FILTER_ALL, ...teams].map((key) => (
        <button
          key={key}
          type="button"
          class="filter__btn"
          aria-pressed={key === value}
          data-testid={`filter-${key}`}
          onClick={() => onPick(key)}
        >
          {key === FILTER_ALL ? 'Alle' : key}
        </button>
      ))}
    </div>
  );
}
