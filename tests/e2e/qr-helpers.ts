import { createRequire } from 'node:module';
import type { Locator, Page } from '@playwright/test';

/**
 * Spec 028 US4 (research.md R-Q3): QR-Code im Test lesen. Screenshot des Codes (echte Pixel mit den Farben des
 * Themes), `jsQR` aus `node_modules` lokal in die Seite eingefügt (kein Request an Dritte, Netzwerk-Wächter),
 * Dekodierung im Browser. Liefert den Text des Codes oder null, wenn kein Standard-Dekodierer ihn liest.
 */

const JSQR = createRequire(import.meta.url).resolve('jsqr/dist/jsQR.js');

export async function decodeQr(page: Page, code: Locator): Promise<string | null> {
  const png = await code.screenshot();
  const loaded = await page.evaluate(() => typeof (window as unknown as { jsQR?: unknown }).jsQR === 'function');
  if (!loaded) await page.addScriptTag({ path: JSQR });
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const jsQR = (
      window as unknown as { jsQR: (d: Uint8ClampedArray, w: number, h: number) => { data: string } | null }
    ).jsQR;
    return jsQR(image.data, image.width, image.height)?.data ?? null;
  }, png.toString('base64'));
}

/** 200 % Systemschrift als Seitenzoom (research.md R-S5): iPhone SE bei 200 %, 188 × 334 CSS-Pixel. */
export const zoom200 = (page: Page): Promise<void> => page.setViewportSize({ width: 188, height: 334 });

/** Kleinstes unterstütztes iPhone (Constitution, FR-033): 375 × 667 pt. */
export const iphoneSe = (page: Page): Promise<void> => page.setViewportSize({ width: 375, height: 667 });
