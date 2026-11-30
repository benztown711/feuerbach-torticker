/**
 * Spec 028 US2 (FR-C14): Unteradresse der Spielseite "Zuschauen", `#/live-spieltag/tore/<Mannschaft>/<Spiel-ID>/<von>`.
 * Der Router reicht den Rest (`sub`) unausgewertet durch (Bundle-Budget); hier wird er im nachgeladenen Bildschirm gelesen.
 * Kürzel wie "E1 (2)" kommen kodiert; ein kaputt kodiertes Segment oder ein unbekannter Ursprung gilt als unbekannte Adresse.
 */
export interface WatchRoute {
  team: string;
  id: string;
  /** Herkunft: bestimmt Beschriftung und Ziel des Pfeils ("‹ Start" bzw. "‹ Spieltag"). */
  from: 'start' | 'spieltag';
}

export function parseWatchSub(sub: string): WatchRoute | null {
  const m = /^([^/]+)\/([^/]+)\/(start|spieltag)$/.exec(sub);
  if (!m) return null;
  try {
    return {
      team: decodeURIComponent(m[1] as string),
      id: decodeURIComponent(m[2] as string),
      from: m[3] as WatchRoute['from'],
    };
  } catch {
    return null;
  }
}
