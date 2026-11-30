import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { MIN } from './helpers';
import { openViewer, sendPlan } from './live-helpers';
import { iphoneSe, planGame, settle, zoom200 } from './spieltag-helpers';
import { expectTouchTarget, noMidWordBreak, startAsParent, tickerTrainer } from './tickern-helpers';

/**
 * Spec 027 US3: Torschütze und Vorlage auf Eltern-Handys im angedockten Feld (FR-T17 bis FR-T29, SC-027-03 bis
 * SC-027-06). Uhr der Geräte Sa 07.11.2026, 10:41; Planspiel E1 gegen FV Zuffenhausen um 10:51. Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

/**
 * Zwölf Kinder (wie der "Independent Test" der Spec; statt "Nr. 1" usw. Vornamen mit Kürzel, weil "Liste einfügen"
 * "Nr. 1" als Rückennummer liest). Fiktive Namen.
 */
const FIRST = ['Max', 'Ben', 'Tom', 'Leo', 'Maxi', 'Paul'];
const ALL = [
  ...FIRST.map((n, i) => `${[7, 9, 10, 11, 14, 4][i]} ${n}`),
  ...['K.', 'S.', 'W.', 'M.'].flatMap((l, j) => FIRST.map((n, i) => `${20 + j * 6 + i} ${n} ${l}`)),
];
const roster = (n: number): string => ALL.slice(0, n).join('\n');

/** Eltern-Handy tickert E1 (Kader mit `n` Namen), angepfiffen, Minute 4. */
async function tickingParent(
  page: Page,
  recorded: Parameters<typeof tickerTrainer>[1],
  relay: Parameters<typeof tickerTrainer>[2],
  newDevice: () => Promise<Page>,
  o: { n?: number; scheme?: 'light' | 'dark'; squads?: boolean } = {},
): Promise<Page> {
  const links = await tickerTrainer(page, recorded, relay, {
    roster: roster(o.n ?? 12),
    ...(o.squads === false ? { squads: false } : {}),
  });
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
    // Bestandsfehler: "FV Zuffenhausen" brach auf dem SE im Tor-Knopf mitten im Wort
    await noMidWordBreak(p.locator('.goal-buttons'));
    await p.getByTestId('btn-goal-own').click();
    await expect(field(p)).toBeVisible();
    const m = await measure(p);

    await expectAllInView(p, 12);
    await noMidWordBreak(p.locator('.goal-buttons'));
    // Namen in der flachen Leiste ganz lesbar (nicht abgeschnitten)
    for (const t of await p.locator('.goal-button__team').all()) {
      expect(await t.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight + 1)).toBe(
        true,
      );
    }
    await noMidWordBreak(grid(p));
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

/* ---------- Ablauf (US3-S1, S3 bis S14) ---------- */

const assistField = (p: Page): Locator => p.getByTestId('assist-picker');
const option = (f: Locator, name: string): Locator => f.getByRole('button', { name: new RegExp(`^(\\d+ )?${name}$`) });
const rows = (p: Page): Locator => p.locator('[data-testid^="goal-row-"]');
const names = (f: Locator): Promise<string[]> =>
  f.locator('.pp__name').evaluateAll((els) => els.map((e) => e.textContent ?? ''));

test('027 US3-S1 US3-S3 US3-S4 SC-027-03 SC-027-05 "TOR", "Max", "Ben": Tor 1:0 mit Vorlage, Band danach 10 s', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const p = await tickingParent(page, recorded, relay, newDevice);
  await p.getByTestId('btn-goal-own').click();

  // S1: Kopfzeile, Minute, "Rückgängig" 64 × 64, Frage, 12 Namen in drei Spalten, Fußzeile gleich groß
  const f = field(p);
  await expect(f.getByRole('heading')).toHaveText('Tor für Feuerbach E1 · 1:0');
  await expect(f.locator('.pp__minute')).toHaveText("4'");
  await expectTouchTarget(f.getByTestId('btn-undo'));
  await expect(f.getByTestId('pick-question')).toHaveText('Wer hat getroffen?');
  await expect(grid(p).getByRole('button')).toHaveCount(12);
  await expect(grid(p)).toHaveAttribute('role', 'group');
  const cols = await grid(p).evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length);
  expect(cols).toBe(3);
  await expect(option(f, 'Max')).toHaveText('7 Max');
  for (const b of await grid(p).getByRole('button').all()) await expectTouchTarget(b);
  const skip = f.getByTestId('scorer-skip');
  const own = f.getByTestId('scorer-own-goal');
  await expect(skip).toHaveText('Weiß nicht (8 s)');
  await expect(own).toHaveText('Eigentor Gegner');
  const [sb, ob] = [await skip.boundingBox(), await own.boundingBox()];
  expect(sb?.height ?? 0).toBeGreaterThanOrEqual(64);
  expect(Math.abs((sb?.width ?? 0) - (ob?.width ?? 1))).toBeLessThan(1);
  expect(Math.abs((sb?.height ?? 0) - (ob?.height ?? 1))).toBeLessThan(1);
  const look = (l: Locator) =>
    l.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).borderColor]);
  expect(await look(skip)).toEqual(await look(own));
  // ohne Abdunkler (angedockt)
  await expect(p.locator('.overlay__backdrop')).toHaveCount(0);

  // S3: Schritt 2 im selben Feld, Max gesperrt
  const gridBox = await grid(p).boundingBox();
  await option(f, 'Max').click();
  const a = assistField(p);
  await expect(a.getByTestId('pick-question')).toHaveText('Torschütze: Max · Wer hat vorgelegt?');
  // Design-Check #123: Raster positionsstabil, Max gesperrt an seinem Platz, gleiche Höhe
  await expect(a.getByTestId('pick-grid').getByRole('button')).toHaveCount(12);
  await expect(option(a, 'Max')).toHaveAttribute('aria-disabled', 'true');
  await expect(option(a, 'Max')).toHaveText('7 Max');
  const box2 = await a.getByTestId('pick-grid').boundingBox();
  for (const k of ['x', 'y', 'width', 'height'] as const)
    expect(Math.abs((box2?.[k] ?? 0) - (gridBox?.[k] ?? 9))).toBeLessThan(1);
  await option(a, 'Max').click({ force: true });
  await expect(a).toBeVisible();
  await expect(a.getByTestId('assist-skip')).toHaveText('Keine / weiß nicht (5 s)');
  await expectTouchTarget(a.getByTestId('assist-skip'));
  await expect(a.getByTestId('scorer-own-goal')).toHaveCount(0);

  // S4: "Ben" schließt, Torliste "Max (Vorlage: Ben)" beim 1:0, Band danach 10 s mit "Rückgängig"
  await p.clock.runFor(4_000);
  await option(a, 'Ben').click();
  await expect(a).toHaveCount(0);
  await expect(rows(p).first()).toContainText('Max (Vorlage: Ben)');
  await expect(rows(p).first()).toContainText('1:0');
  const band = p.getByTestId('undo-bar');
  await expect(band.getByRole('button', { name: 'Rückgängig' })).toBeVisible();
  await p.clock.runFor(9_000);
  await expect(band.getByRole('button', { name: 'Rückgängig' })).toBeVisible();
  await p.clock.runFor(2_000);
  await expect(band.getByRole('button', { name: 'Rückgängig' })).toHaveCount(0);
});

test('027 US3-S5 US3-S6 "Weiß nicht", "Keine / weiß nicht" und "Eigentor Gegner"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const p = await tickingParent(page, recorded, relay, newDevice);
  // S5: "Weiß nicht" schließt ohne Schritt 2
  await p.getByTestId('btn-goal-own').click();
  await field(p).getByTestId('scorer-skip').click();
  await expect(field(p)).toHaveCount(0);
  await expect(assistField(p)).toHaveCount(0);
  await expect(rows(p).first()).toContainText('Feuerbach E1');

  // S5: "Keine / weiß nicht" lässt Max stehen
  await p.clock.runFor(3_000);
  await p.getByTestId('btn-goal-own').click();
  await option(field(p), 'Ben').click();
  await assistField(p).getByTestId('assist-skip').click();
  await expect(assistField(p)).toHaveCount(0);
  await expect(rows(p).first()).toContainText('Ben');
  await expect(rows(p).first()).not.toContainText('Vorlage');

  // S6: "Eigentor Gegner" ohne Schritt 2
  await p.clock.runFor(3_000);
  await p.getByTestId('btn-goal-own').click();
  await field(p).getByTestId('scorer-own-goal').click();
  await expect(field(p)).toHaveCount(0);
  await expect(assistField(p)).toHaveCount(0);
  await expect(rows(p).first()).toContainText('Eigentor');
});

test('027 US3-S7 US3-S8 Gegentor ohne Feld; Tor-Knopf bei offenem Feld zählt sofort, "Rückgängig" nur für das neue Tor', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const p = await tickingParent(page, recorded, relay, newDevice);
  // S7
  await p.getByTestId('btn-goal-opp').click();
  await expect(field(p)).toHaveCount(0);
  await expect(p.getByTestId('score')).toContainText('0');

  // S8: offenes Feld, erneut "TOR Feuerbach": neues Tor, Feld für das neue Tor
  await p.clock.runFor(3_000);
  await p.getByTestId('btn-goal-own').click();
  await expect(field(p).getByRole('heading')).toHaveText('Tor für Feuerbach E1 · 1:1');
  await p.clock.runFor(2_000);
  await p.getByTestId('btn-goal-own').click();
  await expect(field(p).getByRole('heading')).toHaveText('Tor für Feuerbach E1 · 2:1');
  await expect(rows(p)).toHaveCount(3);
  // "Rückgängig" nimmt nur das neue Tor zurück
  await field(p).getByTestId('btn-undo').click();
  await expect(field(p)).toHaveCount(0);
  await expect(rows(p)).toHaveCount(2);
  await expect(rows(p).first()).toContainText('1:1');

  // Gegentor bei offenem Feld schließt es
  await p.clock.runFor(3_000);
  await p.getByTestId('btn-goal-own').click();
  await expect(field(p)).toBeVisible();
  await p.clock.runFor(2_000);
  await p.getByTestId('btn-goal-opp').click();
  await expect(field(p)).toHaveCount(0);
  await expect(rows(p)).toHaveCount(4);
});

test('027 US3-S9 Countdown: 8 s wie "Weiß nicht", 5 s wie "Keine / weiß nicht"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const p = await tickingParent(page, recorded, relay, newDevice);
  await p.getByTestId('btn-goal-own').click();
  await p.clock.runFor(8_500);
  await expect(field(p)).toHaveCount(0);
  await expect(assistField(p)).toHaveCount(0);

  await p.getByTestId('btn-goal-own').click();
  await option(field(p), 'Max').click();
  await p.clock.runFor(5_500);
  await expect(assistField(p)).toHaveCount(0);
  await expect(rows(p).first()).toContainText('Max');
  await expect(rows(p).first()).not.toContainText('Vorlage');
});

test('027 US3-S10 20 Namen auf dem iPhone SE: nur das Raster scrollt, "und <n> weitere", alle Namen lesbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const p = await tickingParent(page, recorded, relay, newDevice, { n: 20 });
  await iphoneSe(p);
  await p.getByTestId('btn-goal-own').click();
  const g = grid(p);
  await expect(g.getByRole('button')).toHaveCount(20);
  const more = field(p).getByTestId('pick-more');
  await expect(more).toHaveText(/^und \d+ weitere · nach unten wischen$/);
  const hidden = await g.evaluate((el) => {
    const bottom = el.getBoundingClientRect().bottom;
    const kids = [...el.children].map((c) => c.getBoundingClientRect());
    return {
      notFull: kids.filter((r) => r.bottom > bottom + 1).length,
      cut: kids.some((r) => r.top < bottom - 8 && r.bottom > bottom + 8),
      scrolls: el.scrollHeight > el.clientHeight,
    };
  });
  expect(await more.textContent()).toContain(`und ${hidden.notFull} weitere`);
  expect(hidden.cut).toBe(true);
  expect(hidden.scrolls).toBe(true);
  for (const id of ['btn-undo', 'scorer-skip', 'scorer-own-goal', 'btn-goal-own', 'btn-goal-opp']) {
    expect(await fullyInView(p, p.getByTestId(id))).toBe(true);
  }
  await expect(field(p).getByRole('heading')).toBeInViewport();
  // Screenreader: alle 20 Namen der Reihe nach, keiner versteckt
  const a11y = await g.evaluate(
    (el) => [...el.querySelectorAll('button')].filter((b) => !b.closest('[aria-hidden="true"]')).length,
  );
  expect(a11y).toBe(20);
  // Seite scrollt nicht
  expect(await p.evaluate(() => document.scrollingElement!.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
});

test('027 US3-S11 SC-027-06 große Schrift (200 %): weniger Spalten, kein Umbruch mitten im Wort', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const p = await tickingParent(page, recorded, relay, newDevice);
  await zoom200(p);
  await p.getByTestId('btn-goal-own').click();
  const g = grid(p);
  await expect(g.getByRole('button')).toHaveCount(12);
  const cols = await g.evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length);
  expect(cols).toBeLessThan(3);
  await noMidWordBreak(g);
  await noMidWordBreak(field(p).locator('.pp__foot'));
  await noMidWordBreak(field(p).getByRole('heading'));
  for (const id of ['scorer-skip', 'scorer-own-goal', 'btn-goal-own', 'btn-goal-opp']) {
    expect(await fullyInView(p, p.getByTestId(id))).toBe(true);
  }

  // Höhe (R-T9): Android-Chrome skaliert die Schrift (Pixel 7 bei 200 % wie 206 × 457); iOS skaliert px-Schrift in
  // der Home-Bildschirm-App nicht. Eine ganze Reihe ist durch Wischen im Feld erreichbar, Fußzeile und Tor-Knöpfe
  // bleiben dabei stehen.
  await p.setViewportSize({ width: 206, height: 457 });
  await g.getByRole('button').first().scrollIntoViewIfNeeded();
  const firstRow = await g.evaluate((el) => {
    const main = el.closest('.pp__main')!.getBoundingClientRect();
    const c = el.children[0]!.getBoundingClientRect();
    return c.top >= main.top - 1 && c.bottom <= main.bottom + 1;
  });
  expect(firstRow).toBe(true);
  for (const id of ['scorer-skip', 'scorer-own-goal', 'btn-goal-own', 'btn-goal-opp']) {
    expect(await fullyInView(p, p.getByTestId(id))).toBe(true);
  }
  expect(await p.evaluate(() => document.scrollingElement!.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  await p.screenshot({ path: test.info().outputPath('s11.png') });
});

test('027 US3-S12 "Torschütze ändern" und "Vorlage ändern" aus der Torliste: Blatt mit demselben Raster', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const p = await tickingParent(page, recorded, relay, newDevice);
  await p.getByTestId('btn-goal-own').click();
  await field(p).getByTestId('scorer-skip').click();
  await rows(p).first().click();
  await p.getByTestId('goal-edit-scorer').click();
  const f = field(p);
  await expect(p.locator('.overlay__backdrop')).toHaveCount(1);
  await expect(f.getByTestId('pick-grid').getByRole('button')).toHaveCount(12);
  await expect(f.getByTestId('scorer-clear')).toHaveText('Weiß nicht');
  await expect(f.getByRole('button', { name: 'Abbrechen' })).toBeVisible();
  await expectTouchTarget(option(f, 'Max'));
  await option(f, 'Max').click();
  await expect(f).toHaveCount(0);
  await expect(rows(p).first()).toContainText('Max');

  await rows(p).first().click();
  await p.getByTestId('goal-edit-assist').click();
  const a = assistField(p);
  await expect(a.getByTestId('assist-clear')).toHaveText('Keine / weiß nicht');
  await expect(option(a, 'Max')).toHaveAttribute('aria-disabled', 'true');
  await option(a, 'Tom').click();
  await expect(rows(p).first()).toContainText('Max (Vorlage: Tom)');
  await settle(p);
});

test('027 US3-S13 ohne verteilten Kader zählt das Tor ohne Feld', async ({ page, recorded, relay, newDevice }) => {
  const p = await tickingParent(page, recorded, relay, newDevice, { squads: false });
  await p.getByTestId('btn-goal-own').click();
  await expect(rows(p)).toHaveCount(1);
  await expect(field(p)).toHaveCount(0);
});

test('027 US3-S14 Reihenfolge nach Spec 013 (Vorname)', async ({ page, recorded, relay, newDevice }) => {
  const p = await tickingParent(page, recorded, relay, newDevice, { n: 6 });
  await p.getByTestId('btn-goal-own').click();
  expect(await names(grid(p))).toEqual(['Ben', 'Leo', 'Max', 'Maxi', 'Paul', 'Tom']);
});
