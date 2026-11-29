import { describe, expect, it } from 'vitest';
import { integerModuleWidth, qrPathData } from '../../src/domain/qr-path';

/** Liest den Pfad zurück in Rechtecke (x, y, Breite) der Gestalt "M<x> <y>h<n>v1h-<n>z". */
function runs(d: string): { x: number; y: number; w: number }[] {
  return [...d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)].map((m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
    w: Number(m[3]),
  }));
}

const grid = (rows: string[]) => (x: number, y: number) => rows[y]![x] === '#';

describe('028 US4-S7 FR-C39 qrPathData: Pfad der dunklen Module mit Ruhezone', () => {
  it('Ruhezone von vier Modulen auf jeder Seite verschiebt jedes Modul und weitet die Ansicht', () => {
    const { d, view } = qrPathData(3, grid(['#.#', '...', '###']));
    expect(view).toBe(3 + 2 * 4);
    expect(runs(d)).toEqual([
      { x: 4, y: 4, w: 1 },
      { x: 6, y: 4, w: 1 },
      { x: 4, y: 6, w: 3 },
    ]);
  });

  it('leere Zeilen ergeben nichts, ein leerer Code einen leeren Pfad', () => {
    expect(qrPathData(2, () => false)).toEqual({ d: '', view: 10 });
  });

  it('volle Zeilen und Randmodule ergeben einen Lauf über die ganze Breite', () => {
    const { d } = qrPathData(4, () => true);
    expect(runs(d)).toEqual([0, 1, 2, 3].map((y) => ({ x: 4, y: 4 + y, w: 4 })));
  });

  it('Läufe enden am rechten Rand und beginnen am linken (kein Modul geht verloren)', () => {
    const { d } = qrPathData(5, grid(['#...#', '.###.', '##.##', '.....', '#####']));
    const cells = new Set<string>();
    for (const r of runs(d)) for (let i = 0; i < r.w; i++) cells.add(`${r.x + i - 4},${r.y - 4}`);
    expect(cells.size).toBe(2 + 3 + 4 + 0 + 5);
    expect(cells.has('0,0') && cells.has('4,0') && cells.has('4,4') && cells.has('0,4')).toBe(true);
    expect(cells.has('1,0')).toBe(false);
  });

  it('die Ruhezone ist einstellbar', () => {
    const { d, view } = qrPathData(1, () => true, 2);
    expect(view).toBe(5);
    expect(runs(d)).toEqual([{ x: 2, y: 2, w: 1 }]);
  });
});

describe('028 US4-S8 FR-C39 integerModuleWidth: ganze Gerätepixel je Modul, mindestens 260 pt', () => {
  const view12 = 65 + 8;
  const view13 = 69 + 8;
  const view14 = 73 + 8;

  it('Beispiel aus research.md R-Q2: 311 pt Platz, Faktor 2, Version 14: 7 px je Modul = 283,5 pt', () => {
    expect(integerModuleWidth(311, view14, 2)).toBe(283.5);
  });

  it('jedes Modul ist eine ganze Zahl Gerätepixel breit (Faktoren 1, 2, 2,625, 3)', () => {
    for (const dpr of [1, 2, 2.625, 3]) {
      for (const view of [view12, view13, view14]) {
        // Faktor 1 gibt es nur am Rechner: dort ist das Blatt breiter als 343 pt.
        for (const avail of dpr === 1 ? [343, 360] : [300, 311, 343, 360]) {
          const w = integerModuleWidth(avail, view, dpr);
          const px = (w * dpr) / view;
          expect(Math.abs(px - Math.round(px)), `${dpr} ${view} ${avail}`).toBeLessThan(1e-9);
          expect(w, `${dpr} ${view} ${avail}`).toBeLessThanOrEqual(avail + 1e-9);
          expect(w, `${dpr} ${view} ${avail}`).toBeGreaterThanOrEqual(260);
        }
      }
    }
  });

  it('der Code füllt den Platz (höchstens ein Gerätepixel je Modul darunter) und wird nie breiter als 360 pt', () => {
    expect(integerModuleWidth(343, view12, 3)).toBeGreaterThan(343 - view12 / 3);
    expect(integerModuleWidth(800, view12, 2)).toBeLessThanOrEqual(360);
    expect(integerModuleWidth(800, view12, 2)).toBeGreaterThan(360 - view12 / 2);
  });

  it('knapp unter 260 pt Ergebnis, aber Platz dafür: auf mindestens 260 pt aufrunden', () => {
    // 270 pt Platz, Faktor 1, 81 Module: 3 px = 243 pt < 260, also 4 px = 324 pt (rundet auf, damit der Code lesbar bleibt).
    expect(integerModuleWidth(270, view14, 1)).toBe(324);
  });

  it('kleiner Platz (große Schrift, schmales Fenster): nie breiter als der Platz, mindestens ein Pixel je Modul', () => {
    expect(integerModuleWidth(156, view14, 1)).toBe(81);
    expect(integerModuleWidth(156, view14, 2)).toBe(121.5);
    expect(integerModuleWidth(10, view14, 1)).toBe(81);
  });

  it('eigene Grenzen für Mindest- und Höchstbreite', () => {
    expect(integerModuleWidth(500, 10, 1, 100, 200)).toBe(200);
    expect(integerModuleWidth(150, 10, 1, 100, 200)).toBe(150);
  });
});
