import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { MIN } from './helpers';
import { openViewer, sendPlan } from './live-helpers';
import { iphoneSe, planGame, settle } from './spieltag-helpers';
import { startAsParent, tickerTrainer } from './tickern-helpers';

/**
 * Spec 027 US3: Torschütze und Vorlage auf Eltern-Handys im angedockten Feld (FR-T17 bis FR-T29, SC-027-03 bis
 * SC-027-06). Uhr der Geräte Sa 07.11.2026, 10:41; Planspiel E1 gegen FV Zuffenhausen um 10:51. Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

/** Kader wie im "Independent Test" der Spec: sechs Vornamen und sechs Nummern. */
const NAMES12 = [
  '7 Max',
  '9 Ben',
  '10 Tom',
  '11 Leo',
  '14 Maxi',
  '4 Paul',
  'Nr. 1',
  'Nr. 3',
  'Nr. 5',
  'Nr. 6',
  'Nr. 8',
  'Nr. 12',
];
const roster = (n: number): string =>
  [...NAMES12, ...Array.from({ length: 30 }, (_, i) => `Nr. ${20 + i}`)].slice(0, n).join('\n');

/** Eltern-Handy tickert E1 (Kader mit `n` Namen), angepfiffen, Minute 4. */
async function tickingParent(
  page: Page,
  recorded: Parameters<typeof tickerTrainer>[1],
  relay: Parameters<typeof tickerTrainer>[2],
  newDevice: () => Promise<Page>,
  o: { n?: number; scheme?: 'light' | 'dark' } = {},
): Promise<Page> {
  const links = await tickerTrainer(page, recorded, relay, { roster: roster(o.n ?? 12) });
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links, o.scheme ?? 'light');
  await settle(p);
  await startAsParent(p, 'p1', 'Paul');
  await p.getByTestId('btn-kickoff').click();
  await p.clock.runFor(3 * MIN + 10_000);
  return p;
}

const field = (p: Page): Locator => p.getByTestId('scorer-picker');
const grid = (p: Page): Locator => field(p).getByTestId('pick-grid');

/** Liegt das Element vollständig im Bild (375 × 667)? */
async function fullyInView(p: Page, l: Locator): Promise<boolean> {
  const b = await l.boundingBox();
  const vp = p.viewportSize();
  return (
    !!b && !!vp && b.y >= -0.5 && b.x >= -0.5 && b.y + b.height <= vp.height + 0.5 && b.x + b.width <= vp.width + 0.5
  );
}

/** Messwerte für research.md R-T1 (erscheinen im Bericht des Laufs). */
interface Messung {
  viewport: number;
  header: number;
  status: number;
  field: number;
  gridNeeds: number;
  gridHas: number;
  goalZone: number;
  goalButton: number;
  goalButtonBottom: number;
  pageScroll: number;
}

async function measure(p: Page): Promise<Messung> {
  const m = await p.evaluate((): Messung => {
    const h = (s: string): number => document.querySelector(s)?.getBoundingClientRect().height ?? -1;
    const g = document.querySelector<HTMLElement>('[data-testid="pick-grid"]');
    const bottom = (s: string): number => document.querySelector(s)?.getBoundingClientRect().bottom ?? -1;
    return {
      viewport: window.innerHeight,
      header: h('.game__header'),
      status: h('[data-testid="ticker-status"]'),
      field: h('[data-testid="scorer-picker"]'),
      gridNeeds: g?.scrollHeight ?? -1,
      gridHas: g?.clientHeight ?? -1,
      goalZone: h('.goal-zone'),
      goalButton: h('[data-testid="btn-goal-own"]'),
      goalButtonBottom: bottom('[data-testid="btn-goal-own"]'),
      pageScroll: document.scrollingElement ? document.scrollingElement.scrollHeight - window.innerHeight : -1,
    };
  });
  test.info().annotations.push({ type: 'R-T1', description: JSON.stringify(m) });
  console.log(`R-T1 ${test.info().project.name}: ${JSON.stringify(m)}`);
  return m;
}

/** Ein Band aus 025 (FR-F27/F30, 72 pt) über den Tor-Knöpfen nachstellen. */
async function simulateBand(p: Page): Promise<void> {
  await p.evaluate(() => {
    const dock = document.querySelector('.goal-dock');
    const b = document.createElement('div');
    b.className = 'band';
    b.style.height = '72px';
    b.style.flex = 'none';
    dock?.append(b);
  });
}

async function expectAllInView(p: Page, n: number): Promise<void> {
  const options = grid(p).getByRole('button');
  await expect(options).toHaveCount(n);
  const items = [
    p.getByTestId('parent-back'),
    p.getByTestId('ticker-status'),
    field(p).getByRole('heading'),
    field(p).getByTestId('btn-undo'),
    field(p).getByTestId('pick-question'),
    ...(await options.all()),
    p.getByTestId('scorer-skip'),
    p.getByTestId('scorer-own-goal'),
    p.getByTestId('btn-goal-own'),
    p.getByTestId('btn-goal-opp'),
  ];
  for (const l of items) expect(await fullyInView(p, l), await l.evaluate((e) => e.outerHTML.slice(0, 80))).toBe(true);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`027 US3-S2 SC-027-04 Höhenbudget: 12 Namen auf 375 × 667 ohne Scrollen (${scheme})`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const p = await tickingParent(page, recorded, relay, newDevice, { scheme });
    await iphoneSe(p);
    await p.getByTestId('btn-goal-own').click();
    await expect(field(p)).toBeVisible();
    const m = await measure(p);

    await expectAllInView(p, 12);
    // Weder Seite noch Raster scrollen.
    expect(m.pageScroll).toBeLessThanOrEqual(0);
    expect(m.gridNeeds).toBeLessThanOrEqual(m.gridHas + 1);
    await expect(field(p).getByTestId('pick-more')).toHaveCount(0);
    // Tor-Knöpfe als flache Leiste, mindestens 64 pt hoch, nebeneinander.
    for (const id of ['btn-goal-own', 'btn-goal-opp']) {
      expect((await p.getByTestId(id).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(64);
    }
    const [a, b] = [
      await p.getByTestId('btn-goal-own').boundingBox(),
      await p.getByTestId('btn-goal-opp').boundingBox(),
    ];
    expect(Math.abs((a?.y ?? 0) - (b?.y ?? 1))).toBeLessThan(1);

    // Mit einem Band aus 025 scrollt das Raster; Kopf, Fußzeile und Tor-Knöpfe bleiben im Bild (FR-T25).
    await simulateBand(p);
    const mb = await measure(p);
    expect(mb.pageScroll).toBeLessThanOrEqual(0);
    expect(mb.gridNeeds).toBeGreaterThan(mb.gridHas);
    for (const id of ['scorer-skip', 'scorer-own-goal', 'btn-goal-own', 'btn-goal-opp', 'btn-undo']) {
      expect(await fullyInView(p, p.getByTestId(id))).toBe(true);
    }
  });
}

test('027 US3-S2 SC-027-04 Höhenbudget: 9 Namen, auch mit Band (Messung)', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const p = await tickingParent(page, recorded, relay, newDevice, { n: 9 });
  await iphoneSe(p);
  await p.getByTestId('btn-goal-own').click();
  await expect(field(p)).toBeVisible();
  const m = await measure(p);
  await expectAllInView(p, 9);
  expect(m.gridNeeds).toBeLessThanOrEqual(m.gridHas + 1);

  // Mit Band (Messung für R-T1): Kopf, Fußzeile und Tor-Knöpfe bleiben im Bild.
  await simulateBand(p);
  const mb = await measure(p);
  expect(mb.pageScroll).toBeLessThanOrEqual(0);
  for (const id of ['scorer-skip', 'scorer-own-goal', 'btn-goal-own', 'btn-goal-opp', 'btn-undo']) {
    expect(await fullyInView(p, p.getByTestId(id))).toBe(true);
  }
});
