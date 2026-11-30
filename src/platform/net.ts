/**
 * Spec 025 (research.md R-03): Meldet das Handy Netz? "Kein Netz" (Rang 3) gilt nur, wenn der Browser es meldet
 * (`navigator.onLine === false`, z. B. Flugmodus); unzuverlässiges Netz fällt in Rang 4 ("Senden klappt gerade nicht").
 */

export const isOnline = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false;

/** Ruft `cb` bei jedem Wechsel (online/offline) auf; liefert die Abmeldung. */
export function onNetChange(cb: (online: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const on = (): void => cb(true);
  const off = (): void => cb(false);
  window.addEventListener('online', on);
  window.addEventListener('offline', off);
  return () => {
    window.removeEventListener('online', on);
    window.removeEventListener('offline', off);
  };
}
