import { expect, test } from './fixtures';
import { MIN, SEC, confirmYes, forward, startGame } from './helpers';

/**
 * Spec 025 R-09 (Bundle-Budget): Teile des Spielbildschirms werden nachgeladen. Fällt ein Teil aus (ohne Precache,
 * kurz kein Netz), bleibt das Spiel bedienbar: Ladehinweis, neuer Versuch, danach der volle Bildschirm.
 */

test.use({ serviceWorkers: 'block' });

test('025 R-09 Elfmeterschießen: fällt der nachgeladene Teil aus, steht ein Ladehinweis und es lädt erneut', async ({
  page,
}) => {
  let blocked = true;
  // Wie ein echter Ausfall: Fehlerantwort ohne Zwischenspeicher. Die erste Adresse bleibt gesperrt, wie WebKit einen
  // fehlgeschlagenen Import unter seiner Adresse merkt (R-13); nur ein Versuch unter neuer Adresse kann gelingen.
  const tried: string[] = [];
  await page.route(/\/assets\/shootout-[^/?]*\.js(\?.*)?$/, (r) => {
    const url = r.request().url();
    tried.push(url);
    const fresh = url.includes('?r=');
    return !fresh || blocked
      ? r.fulfill({ status: 503, headers: { 'cache-control': 'no-store' }, body: '' })
      : r.continue();
  });
  await startGame(page, { sections: 1, minutes: 12 });
  await forward(page, 2 * MIN);
  await page.getByTestId('btn-goal-own').click();
  await forward(page, 2 * MIN);
  await page.getByTestId('btn-goal-opp').click();
  await forward(page, 11 * SEC);
  await page.getByTestId('btn-section-end').click();
  await confirmYes(page);
  await page.getByTestId('draw-shootout').click();
  await page.getByTestId('first-own').click();
  await expect(page.getByTestId('section-label')).toHaveText('Elfmeterschießen');
  await expect(page.getByTestId('shootout-loading')).toHaveText('Elfmeterschießen wird geladen …');
  // nach dem ersten Fehlschlag: neue Versuche und "Neu laden" (neuer Versuch unter neuer Adresse)
  await page.clock.runFor(2_500);
  const reload = page.getByTestId('shootout-reload');
  await expect(reload).toHaveText('Neu laden');
  expect((await reload.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(64);
  blocked = false;
  await reload.click();
  await expect(page.getByTestId('pen-score')).toHaveText('0 : 0');
  await expect(page.getByTestId('shootout-loading')).toHaveCount(0);
  // der gelungene Versuch kam unter neuer Adresse
  expect(tried.at(-1)).toMatch(/\?r=\d+$/);
});
