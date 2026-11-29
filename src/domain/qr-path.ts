/**
 * Spec 028 US4 (FR-C39, research.md R-Q2, R-Q3): Darstellung des QR-Codes für "Link für Eltern". Rein rechnerisch,
 * damit sich Ruhezone und ganze Gerätepixel testen lassen; die Module liefert `lean-qr` im nachgeladenen Blatt.
 */

/** Ruhezone in Modulen (QR-Norm: mindestens vier). */
export const QUIET_MODULES = 4;

/**
 * Pfad aller dunklen Module für ein `<path>`: je Zeile ein Rechteck pro Lauf dunkler Module, um `quiet` Module
 * eingerückt. `view` ist die Kantenlänge der `viewBox` (Code samt Ruhezone).
 */
export function qrPathData(
  size: number,
  dark: (x: number, y: number) => boolean,
  quiet: number = QUIET_MODULES,
): { d: string; view: number } {
  let d = '';
  for (let y = 0; y < size; y++) {
    let start = -1;
    for (let x = 0; x <= size; x++) {
      const on = x < size && dark(x, y);
      if (on && start < 0) start = x;
      if (!on && start >= 0) {
        d += `M${start + quiet} ${y + quiet}h${x - start}v1h-${x - start}z`;
        start = -1;
      }
    }
  }
  return { d, view: size + 2 * quiet };
}

/**
 * Breite des Codes in pt, bei der jedes Modul eine ganze Zahl Gerätepixel breit ist (scharfe Kanten, bessere
 * Lesbarkeit). `modules` zählt die Ruhezone mit. Der Code füllt den Platz, höchstens `max` pt; wird er dabei schmaler
 * als `min` pt und ist so viel Platz da, rundet er auf, aber nie über den Platz hinaus (lieber unter `min` als
 * unscharf skaliert). Ist weniger Platz da (schmales Fenster), ist er so breit wie möglich, mindestens ein Pixel je
 * Modul.
 */
export function integerModuleWidth(availablePt: number, modules: number, dpr: number, min = 260, max = 360): number {
  let px = Math.max(1, Math.floor((Math.min(availablePt, max) * dpr) / modules));
  // Aufrunden nie über den Platz hinaus (sonst skaliert CSS den Code unscharf): lieber unter `min` als überlaufen.
  const fit = Math.max(1, Math.floor((availablePt * dpr) / modules));
  if ((px * modules) / dpr < min && availablePt >= min) px = Math.min(Math.ceil((min * dpr) / modules), fit);
  return (px * modules) / dpr;
}
