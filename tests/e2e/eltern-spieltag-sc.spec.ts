import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test, type Recorded } from './fixtures';
import { MATCHDAY, openViewer, sendAs, sendPlan, type LiveLinks } from './live-helpers';
import type { FakeRelay } from './relay';
import {
  abschnitt,
  e1Ended,
  e2Running,
  height,
  noHorizontalScroll,
  openViewerWith,
  operable,
  parentTrainer,
  planGame,
  presetStorage,
  schmal,
  settle,
  spieltag,
  tafel,
  tickButton,
  zoom200,
} from './spieltag-helpers';

/**
 * Spec 026 Erfolgskriterien SC-026-02, SC-026-04, SC-026-05 über den ganzen Eltern-Bildschirm (Spieltag mit Filter,
 * Ton, Hinweis, Spielplan, Spielseite), hell und dunkel. Heute ist Sa 07.11.2026, 10:41 Uhr. Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

const T = MATCHDAY;
const confirmed = (p: Page) => presetStorage(p, { 'torticker-spieltag-hinweis': '1' });
const label = async (l: ReturnType<Page['locator']>): Promise<string[]> =>
  l.evaluateAll((els) =>
    els.map((e) => (e.getAttribute('data-testid') ?? '') + '|' + (e.textContent ?? '').replace(/\s+/g, ' ').trim()),
  );

/** Testdaten US1: E2 läuft, E1 beginnt in 10 Minuten ohne Ticker, "Eltern dürfen tickern" an, ein beendetes Spiel. */
async function scene(page: Page, recorded: () => Promise<Recorded>, relay: FakeRelay): Promise<LiveLinks> {
  const links = await parentTrainer(page, recorded, relay);
  await sendAs(relay, links.trainer, e2Running(T));
  await sendAs(relay, links.trainer, e1Ended(T));
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'p1', team: 'E1', time: '10:51' }),
    planGame({ id: 'f2', team: 'E2', date: '2026-11-14', time: '11:00', opp: 'SKV Rutesheim' }),
  ]);
  return links;
}

test('026 SC-026-02 genau 10 Bedienelemente mit den Testdaten; 6 bei einer Mannschaft ohne Ticker-Regel', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay);
  await sendAs(relay, links.trainer, e2Running(T));
  await sendAs(relay, links.trainer, e1Ended(T));
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const v = await openViewerWith(newDevice, relay, links, confirmed);
  await settle(v);
  // erst auf den geladenen Zustand warten (WebKit: Spiele und Plan kommen nach dem Eltern-Paket), dann zählen
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(tickButton(v, 'E1')).toBeVisible();
  await expect(abschnitt(v, 'vorbei').getByTestId('zeile')).toBeVisible();
  await expect(v.getByTestId('selbst-tickern')).toBeVisible();
  // Teilen, Hilfe, Ton, Filter "Alle", "E1", "E2", "Alle Tore" (E2), "Ich tickere dieses Spiel" (E1),
  // "Spiel nicht dabei? Selbst tickern", die Zeile unter "Vorbei"
  const ten = await label(operable(v));
  expect(ten.map((s) => s.split('|')[0])).toEqual([
    'ton',
    'kopf-teilen',
    'kopf-hilfe',
    'filter-all',
    'filter-E1',
    'filter-E2',
    'alle-tore',
    'tick-p1',
    'selbst-tickern',
    'zeile',
  ]);
  await expect(operable(v)).toHaveCount(10);
  // keine Karten zum Aufklappen, keine Leiste
  await expect(v.locator('[aria-expanded]')).toHaveCount(0);
  await expect(v.getByTestId('viewer-nav')).toHaveCount(0);
});

test('026 SC-026-02 eine Mannschaft ohne Filter, Anstoß erst in über 30 Minuten: 6 Bedienelemente', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay, ['E2']);
  await sendAs(relay, links.trainer, e2Running(T));
  await sendAs(relay, links.trainer, { ...e1Ended(T), team: 'E2', gameId: 'spiel-e2-alt' });
  await sendPlan(relay, links.trainer, [planGame({ id: 'p9', team: 'E2', time: '13:30' })]);
  const v = await openViewerWith(newDevice, relay, links, confirmed);
  await settle(v);
  // erst auf den geladenen Zustand warten, dann zählen
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(abschnitt(v, 'gleich').getByTestId('zeile')).toBeVisible();
  await expect(abschnitt(v, 'vorbei').getByTestId('zeile')).toBeVisible();
  await expect(v.getByTestId('selbst-tickern')).toBeVisible();
  await expect(v.getByTestId('filter')).toHaveCount(0);
  // Teilen, Hilfe, Ton, "Alle Tore", "Spiel nicht dabei? Selbst tickern", die Zeile unter "Vorbei"
  expect((await label(operable(v))).map((s) => s.split('|')[0])).toEqual([
    'ton',
    'kopf-teilen',
    'kopf-hilfe',
    'alle-tore',
    'selbst-tickern',
    'zeile',
  ]);
});

for (const scheme of ['light', 'dark'] as const) {
  const name = scheme === 'light' ? 'hell' : 'dunkel';

  test(`026 SC-026-04 SC-026-05 Spieltag mit Filter, Ton, Hinweis, Spielplan und Spielseite ${name}: Größen, nichts verschachtelt, axe`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const links = await scene(page, recorded, relay);
    const v = await openViewer(newDevice, relay, links, scheme);
    await settle(v);
    await v.getByTestId('spielplan-toggle').click();
    const axe = async (): Promise<void> => {
      expect((await new AxeBuilder({ page: v }).analyze()).violations).toEqual([]);
    };
    // mit Hinweis (erstes Öffnen)
    await expect(v.getByTestId('hinweis')).toBeVisible();
    await axe();

    // SC-026-05: alle Aktionen mit Gewicht mindestens 64 pt hoch, Kopf- und Filterknöpfe mindestens 64 × 64 pt
    const boxes = await operable(v).evaluateAll((els) =>
      els.map((e) => {
        const b = e.getBoundingClientRect();
        return { id: e.getAttribute('data-testid') ?? e.textContent ?? '', w: b.width, h: b.height };
      }),
    );
    for (const b of boxes) expect(b.h, b.id).toBeGreaterThanOrEqual(64);
    for (const id of ['ton', 'kopf-teilen', 'kopf-hilfe', 'filter-all', 'filter-E1', 'filter-E2', 'hinweis-ok'])
      expect(boxes.find((b) => b.id === id)?.w ?? 0, id).toBeGreaterThanOrEqual(64);
    // kein Bedienelement liegt in einem anderen
    await expect(v.locator('button button, button a, a button, a a, [role="switch"] button')).toHaveCount(0);

    await v.getByTestId('hinweis-ok').click();
    await v.getByTestId('filter-E2').click();
    await axe();
    await v.getByTestId('ton').click();
    await expect(v.getByTestId('ton')).toHaveText('Ton an');
    await axe();
    await v.getByTestId('filter-E1').click();
    await expect(v.getByTestId('spieltag-leer')).toHaveCount(0);
    await axe();
    // Spielseite
    await v.getByTestId('filter-all').click();
    await v.getByTestId('alle-tore').click();
    await expect(v.getByTestId('torliste')).toBeVisible();
    await axe();
  });
}

test('026 SC-026-04 Spieltag mit Filter, Hinweis und Zustand ohne Spiel bei 320 pt und 200 %: kein waagrechtes Scrollen, kein Bedienelement fehlt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await scene(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  await settle(v);
  await v.getByTestId('spielplan-toggle').click();
  for (const size of [schmal, zoom200]) {
    await size(v);
    await noHorizontalScroll(v);
    // alles, was operabel ist, liegt im Bildschirm (nicht rechts abgeschnitten) und ist mindestens 64 pt hoch
    const width = v.viewportSize()?.width ?? 0;
    for (const b of await operable(v).evaluateAll((els) =>
      els.map((e) => ({
        id: e.getAttribute('data-testid') ?? '',
        x: e.getBoundingClientRect().right,
        h: e.getBoundingClientRect().height,
      })),
    )) {
      expect(b.x, b.id).toBeLessThanOrEqual(width);
      expect(b.h, b.id).toBeGreaterThanOrEqual(64);
    }
    for (const id of ['ton', 'kopf-teilen', 'kopf-hilfe', 'filter-all', 'filter-E1', 'filter-E2'])
      await expect(v.getByTestId(id)).toBeVisible();
  }
  expect(await height(v.getByTestId('filter-E1'))).toBeGreaterThanOrEqual(64);
  // Name bricht nicht mitten im Wort: Zeilen und Spielplan nutzen nur Wortgrenzen (overflow-wrap normal)
  expect(await spieltag(v).evaluate((e) => getComputedStyle(e).overflowWrap)).not.toBe('anywhere');
});
