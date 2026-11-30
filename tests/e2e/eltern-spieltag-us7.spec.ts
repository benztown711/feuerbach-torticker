import { expect, test } from './fixtures';
import { createLive, MATCHDAY, onMatchday, openViewer, sendAs, sendPlan } from './live-helpers';
import {
  blockStorage,
  e2Running,
  height,
  inView,
  iphoneSe,
  noHorizontalScroll,
  openViewerWith,
  planGame,
  tafel,
  zoom200,
} from './spieltag-helpers';

/**
 * Spec 026 US7: einmaliger Hinweis beim ersten Öffnen. Heute ist Sa 07.11.2026, 10:41 Uhr. Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });

const T = MATCHDAY;
const KEY = 'torticker-spieltag-hinweis';
const TEXT = 'Hier siehst du alle Spiele von heute, live. Tippe auf „Alle Tore“ für Torschützen.';

test('026 US7-S1 US7-S4 erster Hinweis zwischen Kopf und Filter, "OK" mindestens 64 pt, keine Warnung', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  const v = await openViewer(newDevice, relay, links);
  const hinweis = v.getByTestId('hinweis');
  await expect(hinweis).toContainText(TEXT);
  await expect(hinweis.getByRole('button')).toHaveText('OK');
  expect(await height(hinweis.getByRole('button'))).toBeGreaterThanOrEqual(64);
  expect((await hinweis.getByRole('button').boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(64);

  // S4: Lesereihenfolge: Kopf, Hinweis, Filter, "Jetzt"
  const order = await v
    .locator(
      '[data-testid="spieltag-kopf"], [data-testid="hinweis"], [data-testid="filter"], [data-testid="abschnitt-jetzt"]',
    )
    .evaluateAll((l) => l.map((e) => e.getAttribute('data-testid')));
  expect(order).toEqual(['spieltag-kopf', 'hinweis', 'filter', 'abschnitt-jetzt']);
  // keine Warnung: Dialog ohne Alarm, nicht modal, keine Ansage; unten angedockt über dem Inhalt
  await expect(hinweis).toHaveAttribute('role', 'dialog');
  await expect(hinweis).toHaveAccessibleName('Hinweis');
  await expect(hinweis).not.toHaveAttribute('aria-modal', /.+/);
  expect(await hinweis.evaluate((e) => getComputedStyle(e).position)).toBe('fixed');
  const box = await hinweis.boundingBox();
  const vh = v.viewportSize()?.height ?? 0;
  expect(vh - ((box?.y ?? 0) + (box?.height ?? 0))).toBeLessThan(24);
  expect(await hinweis.evaluate((e) => e.closest('[role="alert"], [role="status"], [aria-live]') === null)).toBe(true);
  await expect(v.getByRole('alert')).toHaveCount(0);
  await expect(v.getByTestId('dash-goal-announce')).toHaveText('');
});

test('026 US7-S1 SC-026-03 der Hinweis liegt über dem Inhalt: "Gleich" auf dem iPhone SE steht mit und ohne Hinweis an derselben Stelle', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const v = await openViewer(newDevice, relay, links);
  await iphoneSe(v);
  const gleich = v.getByTestId('abschnitt-gleich').getByRole('heading');
  await expect(v.getByTestId('hinweis')).toBeVisible();
  const withHint = (await gleich.boundingBox())?.y ?? -1;
  expect(await inView(v, gleich)).toBe(true);
  await v.getByTestId('hinweis-ok').click();
  await expect(v.getByTestId('hinweis')).toHaveCount(0);
  expect((await gleich.boundingBox())?.y ?? -2).toBe(withHint);
  expect(await inView(v, gleich)).toBe(true);
});

test('026 US7-S2 "OK" bestätigt, auch nach Neuladen; ein Tipp auf "Alle Tore" bestätigt ebenfalls', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  const v = await openViewer(newDevice, relay, links);
  await v.getByTestId('hinweis-ok').click();
  await expect(v.getByTestId('hinweis')).toHaveCount(0);
  expect(await v.evaluate((k) => window.localStorage.getItem(k), KEY)).toBe('1');
  await v.reload();
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(v.getByTestId('hinweis')).toHaveCount(0);

  // ein anderes Gerät: Tipp auf "Alle Tore"
  const w = await openViewer(newDevice, relay, links);
  await expect(w.getByTestId('hinweis')).toBeVisible();
  await tafel(w, 'E2').getByTestId('alle-tore').click();
  await expect(w.getByTestId('spielseite')).toBeVisible();
  await w.getByTestId('spielseite-zurueck').click();
  await expect(w.getByTestId('hinweis')).toHaveCount(0);
  await w.reload();
  await expect(tafel(w, 'E2')).toBeVisible();
  await expect(w.getByTestId('hinweis')).toHaveCount(0);

  // ohne nutzbaren Speicher kommt er nach dem Neuladen wieder
  const x = await openViewerWith(newDevice, relay, links, blockStorage);
  await x.getByTestId('hinweis-ok').click();
  await expect(x.getByTestId('hinweis')).toHaveCount(0);
  await x.reload();
  await expect(x.getByTestId('hinweis')).toBeVisible();
});

test('026 US7-S3 ohne Tafel kein Hinweis; er erscheint beim ersten Öffnen mit Tafel', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '12:30' })]);
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('abschnitt-gleich')).toBeVisible();
  await expect(v.getByTestId('hinweis')).toHaveCount(0);
  // nichts läuft: noch nicht bestätigt, also kommt er mit der ersten Tafel
  expect(await v.evaluate((k) => window.localStorage.getItem(k), KEY)).toBeNull();
  await sendAs(relay, links.trainer, e2Running(relay.nowMs()));
  await v.clock.runFor(8_000);
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(v.getByTestId('hinweis')).toBeVisible();
});

test('026 US7-S4 200 % Schrift: der Hinweis ist vollständig lesbar, "OK" bleibt sichtbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  const v = await openViewer(newDevice, relay, links);
  await zoom200(v);
  const hinweis = v.getByTestId('hinweis');
  await expect(hinweis).toContainText(TEXT);
  const ok = v.getByTestId('hinweis-ok');
  await expect(ok).toBeVisible();
  const box = await ok.boundingBox();
  expect((box?.x ?? -1) + (box?.width ?? 0)).toBeLessThanOrEqual(188);
  expect(await height(ok)).toBeGreaterThanOrEqual(64);
  // der Text steht ganz im Hinweis, nichts abgeschnitten
  expect(await hinweis.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight)).toBe(true);
  await noHorizontalScroll(v);
});
