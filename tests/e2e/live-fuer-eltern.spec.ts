import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, guardRequests, installMocks, test, type Recorded } from './fixtures';
import { MIN, ROSTER_21, confirmYes, ensureTeam, readStored, seedRoster } from './helpers';
import {
  createLive,
  leadLinkFor,
  onMatchday,
  openTrainerSection,
  openViewer,
  pasteLink,
  type LiveLinks,
} from './live-helpers';
import { shareTrainerWithSquads, squadTab, twoSquads, writes } from './paket-helpers';
import { setupPlan } from './plan-helpers';
import { decodeQr, iphoneSe, zoom200 } from './qr-helpers';
import { RELAY_ORIGIN, type FakeRelay } from './relay';

/**
 * Spec 028 Paket B: "Live für Eltern" mit den Karten "Eltern einladen" (US4, mit QR-Code) und "Eltern dürfen
 * tickern" samt Kader-Status (US5). Trainer-Handy T legt den Live-Spieltag E1/E2 an. Fiktive Namen.
 */

// Service Worker blockieren, damit WebKit die Anfragen an den Vermittlungsdienst durch den Nachbau leitet (fixtures.ts).
test.use({ serviceWorkers: 'block' });

/** Zwölf fiktive Kinder (Spec-Beispiel "Kader (12)"). */
const ROSTER_12 = ROSTER_21.split('\n').slice(0, 12).join('\n');

const toggle = (page: Page): Locator => page.getByTestId('live-trainer-toggle');
const status = (page: Page, team: string): Locator => page.getByTestId(`parent-status-${team}`);
const lastText = async (rec: () => Promise<Recorded>): Promise<string> => (await rec()).shares.at(-1)?.text ?? '';
/** Adresse im geteilten Text "Unser Spieltag live verfolgen: <Adresse>". */
const urlOf = (text: string): string => /(https?:\/\/\S+)$/.exec(text)?.[1] ?? '';
const settle = (p: Page, ms = 6_000): Promise<void> => p.clock.runFor(ms);

/** "Live für Eltern" frisch geöffnet (nach Neustart der App, "Für Trainer" zu). */
async function openLiveFresh(page: Page): Promise<void> {
  await page.goto('./#/live-spieltag');
  await page.reload();
  await expect(page.locator('main.page .live').first()).toBeVisible();
}

/** Seite "Live für Eltern" mit Live-Spieltag E1/E2 (Spieltag 07.11., Serveruhr gleich). */
async function trainer(
  page: Page,
  recorded: () => Promise<Recorded>,
  relay: FakeRelay,
  o: { squads?: 'shared' | 'unshared' | 'none'; title?: string } = {},
): Promise<LiveLinks> {
  const links =
    o.title === undefined
      ? await setupPlan(page, recorded, relay)
      : await (async () => {
          await page.clock.setSystemTime(Date.now());
          const l = await createLive(page, recorded, { teams: ['E1', 'E2'], title: o.title });
          onMatchday(relay);
          return l;
        })();
  if (o.squads === 'shared' || o.squads === 'unshared') await seedRoster(page, ROSTER_12);
  if (o.squads === 'shared') await shareTrainerWithSquads(page);
  await page.goto('./#/live-spieltag');
  await settle(page, 20_000);
  return links;
}

/** E2 spielt mit einem eigenen, leeren Kader (kein Kader angelegt). */
async function emptySquadForE2(page: Page): Promise<void> {
  await page.goto('./#/kader');
  await page.getByTestId('btn-add-squad').click();
  await page.getByTestId('input-squad-name').fill('E2');
  await page.getByTestId('btn-save-squad').click();
  await expect(squadTab(page, /^E2/)).toBeVisible();
  await page.goto('./#/einstellungen');
  await page.getByTestId('team-row-1').click();
  await page.getByTestId('input-team-squad').selectOption({ label: 'E2' });
  await page.getByTestId('btn-save-team').click();
  await expect(page.getByTestId('team-sheet')).toBeHidden();
}

/** Hält Schreibanfragen an den Dienst an, bis `release()` kommt (macht den Zwischenstand "wird verteilt …" sichtbar). */
async function holdWrites(page: Page): Promise<{ release: () => void }> {
  let open = false;
  const waiting: (() => void)[] = [];
  await page.route(`${RELAY_ORIGIN}/**`, async (route) => {
    if (route.request().method() === 'POST' && !open) await new Promise<void>((resolve) => waiting.push(resolve));
    await route.fallback();
  });
  return {
    release: () => {
      open = true;
      waiting.splice(0).forEach((resolve) => resolve());
    },
  };
}

const boxOf = async (l: Locator) => (await l.boundingBox())!;

/* ---------- US4: Eltern einladen, auch per QR-Code ---------- */

test('028 US4-S1 Reihenfolge: Titel, Karte "Eltern einladen", Karte "Eltern dürfen tickern", "Für Trainer"; kein "Dashboard ansehen"', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  await openLiveFresh(page);
  const overview = page.getByTestId('live-overview');
  await expect(page.getByTestId('live-title')).toHaveText('Unser Spieltag');
  const order = await overview
    .locator(':scope > *')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  expect(order).toEqual(['live-title', 'invite-card', 'live-parent-card', 'live-trainer-toggle']);
  await expect(page.getByTestId('btn-live-dashboard')).toHaveCount(0);
  await expect(page.locator('main.page')).not.toContainText('Dashboard');

  // Mit dem Hinweis "Neue Links ausgestellt" steht dieser über dem Titel.
  await toggle(page).click();
  await page.getByTestId('btn-live-reissue').click();
  await confirmYes(page);
  await expect(page.getByTestId('live-reissued')).toContainText('Neue Links ausgestellt');
  await toggle(page).click();
  const withNotice = await overview
    .locator(':scope > *')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  expect(withNotice).toEqual(['live-reissued', 'live-title', 'invite-card', 'live-parent-card', 'live-trainer-toggle']);
});

test('028 US4-S1 US5-S1 "Für Trainer" ist nach App-Start und nach Neuladen eingeklappt', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  await openLiveFresh(page);
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('live-trainer')).toHaveCount(0);
  // aufgeklappt, dann Neustart der App: wieder zu (nichts wird gemerkt)
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
  await openLiveFresh(page);
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('live-trainer')).toHaveCount(0);
  // die Karten darüber stehen offen und sichtbar
  await expect(page.getByTestId('invite-card')).toBeVisible();
  await expect(page.getByTestId('live-parent-card')).toBeVisible();
});

test('028 US4-S2 Karte "Eltern einladen": Satz, einziger Hauptknopf, Zweitknopf mit Symbol, je mindestens 64 pt', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  const card = page.getByTestId('invite-card');
  await expect(card.locator('.card__title')).toHaveText('ELTERN EINLADEN');
  await expect(page.getByTestId('invite-text')).toHaveText(
    'Eltern sehen alle Spiele live. Der Link gilt die ganze Saison.',
  );
  const share = page.getByTestId('btn-share-viewer');
  const qr = page.getByTestId('btn-qr');
  await expect(share).toHaveText('Link für Eltern teilen');
  await expect(share).toHaveClass(/btn--primary/);
  await expect(qr).toHaveText('QR-Code für die Halle');
  await expect(qr).not.toHaveClass(/btn--primary/);
  await expect(qr.locator('svg')).toHaveCount(1);
  await expect(page.locator('main.page .btn--primary')).toHaveCount(1);
  expect((await boxOf(share)).height).toBeGreaterThanOrEqual(64);
  expect((await boxOf(qr)).height).toBeGreaterThanOrEqual(64);
  // Zweitknopf unter dem Hauptknopf
  expect((await boxOf(qr)).y).toBeGreaterThan((await boxOf(share)).y);
});

test('028 US4-S3 "Link für Eltern teilen" teilt wie bisher, ohne QR-Blatt', async ({ page, recorded, relay }) => {
  const links = await trainer(page, recorded, relay);
  const before = (await recorded()).shares.length;
  await page.getByTestId('btn-share-viewer').click();
  await expect.poll(async () => (await recorded()).shares.length).toBe(before + 1);
  expect(await lastText(recorded)).toBe(`Unser Spieltag live verfolgen: ${links.viewer}`);
  await expect(page.getByTestId('qr-sheet')).toHaveCount(0);
});

test('028 US4-S4 US4-S5 FR-C37 SC-028-04 QR-Blatt: Titel, Satz, "Schließen"; ein Dekodierer liest genau die geteilte Adresse', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  await page.getByTestId('btn-share-viewer').click();
  await expect.poll(async () => (await recorded()).shares.length).toBeGreaterThan(0);
  const shared = urlOf(await lastText(recorded));
  expect(shared).toMatch(/#\/live\//);

  await page.getByTestId('btn-qr').click();
  const sheet = page.getByTestId('qr-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading')).toHaveText('Eltern scannen und sind dabei');
  await expect(page.getByTestId('qr-text')).toHaveText(
    'Handy hochhalten oder an der Bande zeigen. Gleicher Link wie in WhatsApp.',
  );
  await expect(page.getByTestId('qr-close')).toHaveText('Schließen');
  const code = page.getByTestId('qr-code');
  expect(await decodeQr(page, code)).toBe(shared);
  // Die Adresse öffnet den Spieltag der Eltern (kein Begleittext im Code, keine zweite Adresse).
  expect(shared.length).toBeLessThan(450);

  await page.getByTestId('qr-close').click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId('live-overview')).toBeVisible();
});

test('028 US4-S5 Dekodierung auch mit 40 Umlauten im Titel (Version 13)', async ({ page, recorded, relay }) => {
  const title = Array(5).fill('ÄÖÜäöüß').join(' ') + 'Ä';
  expect(title).toHaveLength(40);
  await trainer(page, recorded, relay, { title });
  await page.getByTestId('btn-share-viewer').click();
  await expect.poll(async () => (await recorded()).shares.length).toBeGreaterThan(0);
  const shared = urlOf(await lastText(recorded));
  expect(shared.length).toBeGreaterThan(380);
  await page.getByTestId('btn-qr').click();
  expect(await decodeQr(page, page.getByTestId('qr-code'))).toBe(shared);
});

test('028 US4-S5 Der gescannte Link öffnet den Spieltag der Eltern', async ({ page, recorded, relay, newDevice }) => {
  const links = await trainer(page, recorded, relay);
  await page.getByTestId('btn-qr').click();
  const scanned = (await decodeQr(page, page.getByTestId('qr-code')))!;
  expect(scanned).toBe(links.viewer);
  const parent = await openViewer(newDevice, relay, { viewer: scanned, trainer: '' });
  // 026: der Link für Eltern öffnet den Eltern-Spieltag
  await expect(parent.getByTestId('spieltag')).toBeVisible();
  await expect(parent.getByTestId('spieltag-kopf').getByRole('heading', { level: 1 })).toHaveText('Spieltag');
});

test('028 US4-S6 FR-C38 ohne Netz: das Blatt zeigt denselben Code, keine Anfrage verlässt das Gerät', async ({
  page,
  context,
  recorded,
  relay,
}) => {
  const links = await trainer(page, recorded, relay);
  // Einmal online öffnen (lädt den nachgeladenen Teil mit dem Erzeuger), schließen.
  await page.getByTestId('btn-qr').click();
  const online = await decodeQr(page, page.getByTestId('qr-code'));
  expect(online).toBe(links.viewer);
  await page.getByTestId('qr-close').click();

  relay.fail = true;
  await context.setOffline(true);
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.getByTestId('btn-qr').click();
  await expect(page.getByTestId('qr-sheet')).toBeVisible();
  expect(await decodeQr(page, page.getByTestId('qr-code'))).toBe(links.viewer);
  expect(requests.filter((u) => !u.startsWith('data:') && !u.startsWith('blob:'))).toEqual([]);
  // Der Netzwerk-Wächter der Fixture (kein Drittanbieter) prüft zusätzlich jeden Request des ganzen Tests.
  await context.setOffline(false);
});

test('028 US4-S6 FR-C38 der Erzeuger liegt im Service-Worker-Cache und nicht im Einstieg', async ({
  request,
  baseURL,
}) => {
  const sw = await (await request.get(`${baseURL}sw.js`)).text();
  expect(sw).toMatch(/assets\/qr-sheet-[\w-]+\.js/);
  const html = await (await request.get(baseURL!)).text();
  expect(html).not.toMatch(/qr-sheet/);
});

test('028 US4-S6 ohne Netz und mit aktivem Service Worker: der Code erscheint nach kaltem Start', async ({
  page,
  recorded,
  relay,
  browser,
  baseURL,
  allowedOrigins,
}, testInfo) => {
  const links = await trainer(page, recorded, relay);
  const stored = (await readStored<Record<string, unknown>>(page, 'settings', 'app'))!;
  // Zweites Handy mit aktivem Service Worker: Lead-Stand ohne Senden, damit nichts den Dienst braucht.
  const live = stored.live as { teams: { sends: boolean }[]; orgKey?: unknown };
  const seeded = {
    ...stored,
    live: { ...live, orgKey: undefined, teams: live.teams.map((t) => ({ ...t, sends: false })) },
  };
  const u = testInfo.project.use;
  const context = await browser.newContext({
    baseURL,
    serviceWorkers: 'allow',
    viewport: u.viewport,
    userAgent: u.userAgent,
    deviceScaleFactor: u.deviceScaleFactor,
    isMobile: u.isMobile,
    hasTouch: u.hasTouch,
    locale: u.locale,
    timezoneId: u.timezoneId,
  });
  try {
    const foreign: string[] = [];
    allowedOrigins.add(RELAY_ORIGIN);
    const p = await context.newPage();
    guardRequests(p, new URL(baseURL!).origin, foreign, allowedOrigins);
    await installMocks(p);
    await p.goto('./');
    await p.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await p.evaluate(
      (settings) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('torticker');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const tx = open.result.transaction('settings', 'readwrite');
            tx.objectStore('settings').put(settings, 'app');
            tx.oncomplete = () => {
              open.result.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error);
          };
        }),
      seeded,
    );
    await p.reload();
    await expect
      .poll(() => p.evaluate(() => navigator.serviceWorker.controller !== null), { timeout: 15_000 })
      .toBe(true);
    await context.setOffline(true);
    await p.goto('./#/live-spieltag');
    await p.reload();
    await expect(p.getByTestId('btn-qr')).toBeVisible();
    await p.getByTestId('btn-qr').click();
    await expect(p.getByTestId('qr-sheet')).toBeVisible();
    expect(await decodeQr(p, p.getByTestId('qr-code'))).toBe(links.viewer);
    expect(foreign).toEqual([]);
  } finally {
    await context.close();
  }
});

test('028 US4-S7 FR-C39 dunkles Theme: dunkle Module auf hellem Grund, Ruhezone von vier Modulen, Blatt folgt dem Theme', async ({
  page,
  recorded,
  relay,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const links = await trainer(page, recorded, relay);
  await page.getByTestId('btn-qr').click();
  const code = page.getByTestId('qr-code');
  await expect(code).toBeVisible();
  const colors = await code.evaluate((node) => {
    const svg = node as unknown as SVGSVGElement;
    const rgb = (el: Element) => getComputedStyle(el).fill;
    const path = svg.querySelector('path')!;
    const bg = svg.querySelector('rect')!;
    const view = svg.viewBox.baseVal;
    const box = path.getBBox();
    return {
      module: rgb(path),
      ground: rgb(bg),
      sheet: getComputedStyle(svg.closest('[role=dialog]')!).backgroundColor,
      left: box.x,
      top: box.y,
      right: view.width - (box.x + box.width),
      bottom: view.height - (box.y + box.height),
      view: view.width,
    };
  });
  expect(colors.module).toBe('rgb(20, 20, 20)');
  expect(colors.ground).toBe('rgb(245, 245, 245)');
  expect(colors.sheet).toBe('rgb(31, 31, 31)');
  for (const gap of [colors.left, colors.top, colors.right, colors.bottom]) expect(gap).toBeGreaterThanOrEqual(4);
  expect(await decodeQr(page, code)).toBe(links.viewer);

  // hell: umgekehrte Rollen von Tinte und Fläche, trotzdem dunkel auf hell
  await page.emulateMedia({ colorScheme: 'light' });
  const light = await code.evaluate((svg) => ({
    module: getComputedStyle(svg.querySelector('path')!).fill,
    ground: getComputedStyle(svg.querySelector('rect')!).fill,
  }));
  expect(light.module).toBe('rgb(35, 31, 32)');
  expect(light.ground).toBe('rgb(255, 255, 255)');
});

test('028 US4-S8 FR-C39 iPhone SE: der Code ist mindestens 260 pt breit, quadratisch, "Schließen" ohne Scrollen sichtbar', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  await iphoneSe(page);
  await page.getByTestId('btn-qr').click();
  const code = page.getByTestId('qr-code');
  const box = await boxOf(code);
  expect(box.width).toBeGreaterThanOrEqual(260);
  expect(Math.abs(box.width - box.height)).toBeLessThan(0.5);
  const close = await boxOf(page.getByTestId('qr-close'));
  expect(close.height).toBeGreaterThanOrEqual(64);
  expect(close.y + close.height).toBeLessThanOrEqual(667);
  // ganze Gerätepixel je Modul
  const px = await code.evaluate((node) => {
    const svg = node as unknown as SVGSVGElement;
    const dpr = window.devicePixelRatio;
    return (svg.getBoundingClientRect().width * dpr) / svg.viewBox.baseVal.width;
  });
  expect(Math.abs(px - Math.round(px))).toBeLessThan(0.01);
});

test('028 US4-S9 FR-C40 200 %: Text bricht nur zwischen Wörtern, der Code bleibt quadratisch und unbeschnitten, "Schließen" erreichbar', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  await zoom200(page);
  await page.getByTestId('btn-qr').click();
  const sheet = page.getByTestId('qr-sheet');
  const code = page.getByTestId('qr-code');
  const box = await boxOf(code);
  const sheetBox = await boxOf(sheet);
  expect(Math.abs(box.width - box.height)).toBeLessThan(0.5);
  expect(box.x).toBeGreaterThanOrEqual(sheetBox.x);
  expect(box.x + box.width).toBeLessThanOrEqual(sheetBox.x + sheetBox.width + 0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByTestId('qr-close').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('qr-close')).toBeInViewport();
  const wrap = await page.getByTestId('qr-text').evaluate((el) => getComputedStyle(el).overflowWrap);
  expect(wrap).not.toBe('anywhere');
  await page.getByTestId('qr-close').click();
  await expect(sheet).toHaveCount(0);
});

test('028 US4-S10 Screenreader: Code mit Beschriftung, Blatt ist ein Dialog mit Titel, Fokus kehrt zum Knopf zurück', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  await page.getByTestId('btn-qr').click();
  const dialog = page.getByRole('dialog', { name: 'Eltern scannen und sind dabei' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  const code = page.getByTestId('qr-code');
  await expect(code).toHaveAttribute('role', 'img');
  await expect(code).toHaveAttribute('aria-label', 'QR-Code mit dem Link für Eltern');
  await page.getByTestId('qr-close').click();
  await expect(page.getByTestId('btn-qr')).toBeFocused();
  // Escape schließt ebenfalls; der Weg ohne Kamera bleibt "Link für Eltern teilen".
  await page.getByTestId('btn-qr').click();
  await expect(page.getByTestId('qr-sheet')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('qr-sheet')).toHaveCount(0);
  await expect(page.getByTestId('btn-qr')).toBeFocused();
  await expect(page.getByTestId('btn-share-viewer')).toBeVisible();
});

test('028 US4-S10b Escape gleich beim Erscheinen des QR-Blatts schließt es und der Fokus kehrt zum Knopf zurück', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  // Escape im selben Augenblick, in dem das Blatt im Dokument erscheint (vor dem ersten Bild).
  await page.evaluate(() => {
    const obs = new MutationObserver(() => {
      if (!document.querySelector('[data-testid="qr-sheet"]')) return;
      obs.disconnect();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    obs.observe(document.body, { childList: true, subtree: true });
  });
  await page.getByTestId('btn-qr').click();
  await expect(page.getByTestId('qr-sheet')).toHaveCount(0);
  await expect(page.getByTestId('btn-qr')).toBeFocused();
});

test('028 US4-S11 Lead-Handy der ersten Version: Karte "Eltern einladen" mit beiden Knöpfen, ohne "Eltern dürfen tickern", "Spieltag ansehen"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  const b = await newDevice();
  await pasteLink(b, await leadLinkFor(links.trainer, 'E2'));
  await openLiveFresh(b);
  await expect(b.getByTestId('live-lead-info')).toContainText('DIESES HANDY SENDET LIVE');
  await expect(b.getByTestId('invite-card')).toBeVisible();
  await expect(b.getByTestId('btn-share-viewer')).toBeVisible();
  await expect(b.getByTestId('btn-qr')).toBeVisible();
  await expect(b.getByTestId('live-parent-card')).toHaveCount(0);
  await expect(b.getByTestId('btn-live-dashboard')).toHaveText('Spieltag ansehen');
  await expect(b.locator('main.page .btn--primary')).toHaveCount(1);
  await b.getByTestId('btn-qr').click();
  expect(await decodeQr(b, b.getByTestId('qr-code'))).toBe(links.viewer);
});

test('028 US4-S12 ohne Live-Spieltag: Spec 020 FR-E15 ohne QR-Knopf; ein gemerkter Link zeigt "Spieltag „<Titel>“ ansehen"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'], title: 'Hallenturnier' });
  onMatchday(relay);
  const b = await newDevice();
  await ensureTeam(b, 'Sportvg Feuerbach E1');
  await b.goto('./#/live-spieltag');
  await expect(b.getByTestId('live-empty')).toBeVisible();
  await expect(b.getByTestId('btn-share-viewer')).toBeVisible();
  await expect(b.getByTestId('btn-qr')).toHaveCount(0);
  await expect(b.getByTestId('invite-card')).toHaveCount(0);
  await expect(b.getByTestId('live-parent-card')).toHaveCount(0);

  // Ein gemerkter Link der Eltern: nur "Spieltag „<Titel>“ ansehen".
  const c = await openViewer(newDevice, relay, links);
  await c.goto('./#/live-spieltag');
  await expect(c.getByTestId('btn-live-dashboard')).toHaveText('Spieltag „Hallenturnier“ ansehen');
  await expect(c.getByTestId('btn-qr')).toHaveCount(0);
});

test('028 US4-S13 neu ausgestellt: keine Karten, nur der Hinweis und "Trainer-Link einfügen"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const old = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  const b = await newDevice();
  await pasteLink(b, old.trainer);
  await page.getByTestId('btn-live-reissue').click();
  await confirmYes(page);
  await expect(page.getByTestId('live-reissued')).toBeVisible();
  await b.goto('./#/live-spieltag');
  await expect(b.getByTestId('live-retired')).toBeVisible();
  await expect(b.getByTestId('invite-card')).toHaveCount(0);
  await expect(b.getByTestId('live-parent-card')).toHaveCount(0);
  await expect(b.getByTestId('btn-qr')).toHaveCount(0);
  await expect(b.getByTestId('btn-paste-link')).toHaveText('Trainer-Link einfügen');
});

test('028 US4-S14 FR-C56 nichts verschachtelt, alle Bedienelemente mindestens 64 pt', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'unshared' });
  await expect(page.getByTestId('parent-share-E1')).toBeVisible();
  expect(
    await page
      .locator('main.page')
      .evaluate((main) => main.querySelectorAll('button button, [role=switch] button, a button, button a').length),
  ).toBe(0);
  const controls = page.locator(
    '[data-testid=btn-share-viewer], [data-testid=btn-qr], [data-testid^=parent-allow-], [data-testid^=parent-share-], [data-testid=live-trainer-toggle]',
  );
  const n = await controls.count();
  expect(n).toBeGreaterThanOrEqual(6);
  for (let i = 0; i < n; i++) {
    const c = controls.nth(i);
    expect((await boxOf(c)).height, (await c.getAttribute('data-testid')) ?? '').toBeGreaterThanOrEqual(64);
  }
});

/* ---------- US5: Ein Schalter je Mannschaft, der den Kader einschließt ---------- */

test('028 US5-S1 Karte "Eltern dürfen tickern" außerhalb von "Für Trainer", ganze Zeile ist der Schalter, Vorgabe an', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  await openLiveFresh(page);
  const card = page.getByTestId('live-parent-card');
  await expect(card.locator('.card__title')).toHaveText('ELTERN DÜRFEN TICKERN');
  await expect(page.getByTestId('live-trainer')).toHaveCount(0);
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false');
  for (const team of ['E1', 'E2']) {
    const sw = page.getByTestId(`parent-allow-${team}`);
    await expect(sw).toHaveAttribute('role', 'switch');
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    expect((await boxOf(sw)).height).toBeGreaterThanOrEqual(64);
    await expect(page.getByRole('switch', { name: team })).toHaveAttribute('aria-checked', 'true');
  }
  // Die ganze Zeile schaltet: ein Tipp auf den Namen genügt.
  await page.getByTestId('live-parent-row-E2').locator('strong').click();
  await expect(page.getByTestId('parent-allow-E2')).toHaveAttribute('aria-checked', 'false');
  await page.getByTestId('parent-allow-E2').click();
  await expect(page.getByTestId('parent-allow-E2')).toHaveAttribute('aria-checked', 'true');
});

test('028 US5-S2 US5-S3 Kader geteilt: "Ticker sehen den Kader (12) · vor 2 Min verteilt", Zeitangaben', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'shared' });
  await page.goto('./#/live-spieltag');
  await settle(page, 6_000);
  // Gerade eben verteilt, dann vor 2 Min (die Zeit läuft ohne Neuladen weiter)
  await expect(status(page, 'E1')).toHaveText(/^Ticker sehen den Kader \(12\) · (gerade eben|vor [1-2] Min) verteilt$/);
  await page.clock.runFor(2 * MIN);
  await expect(status(page, 'E1')).toHaveText(/^Ticker sehen den Kader \(12\) · vor [2-3] Min verteilt$/);
  await expect(status(page, 'E2')).toHaveText(/^Ticker sehen den Kader \(12\) · vor [2-3] Min verteilt$/);
  // später am selben Tag: Uhrzeit. Die Uhr springt (wie bei einem Handy, das in der Tasche lag); jeden Ping der zwei
  // Verbindungen einzeln durchzuspielen kostet in WebKit rund 130 ms je Runde und sprengt die 30 s des Tests.
  await page.clock.fastForward(61 * MIN);
  await expect(status(page, 'E1')).toHaveText(/^Ticker sehen den Kader \(12\) · heute \d\d:\d\d Uhr verteilt$/);
});

test('028 US5-S4 kein Kader angelegt: "Kein Kader angelegt. Ticker wählen Torschützen ohne Liste."', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'shared' });
  await emptySquadForE2(page);
  await page.goto('./#/live-spieltag');
  await settle(page);
  await expect(status(page, 'E2')).toHaveText('Kein Kader angelegt. Ticker wählen Torschützen ohne Liste.');
  await expect(page.getByTestId('parent-share-E2')).toHaveCount(0);
  await expect(status(page, 'E1')).toContainText('Ticker sehen den Kader (12)');
});

test('028 US5-S5 US5-S6 SC-028-06 Kader nicht geteilt: "Kader verteilen" teilt den Kader, nicht den Trainer-Link; danach "wird verteilt …" und höchstens 10 s später "verteilt"', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'unshared' });
  await expect(status(page, 'E1')).toHaveText('Kader (12) ist nicht geteilt. Ticker wählen Torschützen ohne Liste.');
  const distribute = page.getByTestId('parent-share-E1');
  await expect(distribute).toHaveText('Kader verteilen');
  // eigener Knopf unter der Zeile, nicht in der Zeile
  const row = await boxOf(page.getByTestId('parent-allow-E1'));
  const btn = await boxOf(distribute);
  expect(btn.y).toBeGreaterThanOrEqual(row.y + row.height - 1);
  expect(btn.height).toBeGreaterThanOrEqual(64);

  const shares = (await recorded()).shares.length;
  const hold = await holdWrites(page);
  await distribute.click();
  const sheet = page.getByTestId('squad-share-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('checkbox').first()).toBeChecked();
  await page.getByTestId('squad-share-yes').click();
  await expect(sheet).toBeHidden();
  // Der Trainer-Link wird dabei nicht geteilt.
  expect((await recorded()).shares.length).toBe(shares);
  await expect(status(page, 'E1')).toHaveText('Kader (12) wird verteilt …');
  await page.clock.runFor(10_000);
  await expect(status(page, 'E1')).toHaveText('Kader (12) wird verteilt …');
  hold.release();
  await page.clock.runFor(10_000);
  await expect(status(page, 'E1')).toHaveText(/^Ticker sehen den Kader \(12\) · (gerade eben|vor 1 Min) verteilt$/);
  await expect(page.getByTestId('parent-share-E1')).toHaveCount(0);
  // Es steht tatsächlich eine Kopie beim Dienst (SC-028-06: nie "verteilt" ohne Kopie).
  expect(writes(relay, 'squad').filter((w) => !w.gone).length).toBeGreaterThan(0);
});

test('028 US5-S6 Einschalten: "wird verteilt …" und mit Netz höchstens 10 s später "verteilt"; nie "verteilt" ohne Kopie beim Dienst', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'shared' });
  await page.getByTestId('parent-allow-E1').click();
  await expect(status(page, 'E1')).toHaveText('Aus. Ticker sehen den Kader nicht.');
  await settle(page);
  const hold = await holdWrites(page);
  await page.getByTestId('parent-allow-E1').click();
  await expect(page.getByTestId('live-msg')).toHaveText('Eltern dürfen für E1 tickern.');
  await expect(status(page, 'E1')).toHaveText('Kader (12) wird verteilt …');
  // Solange der Dienst die Kopie nicht hat, steht nie "verteilt".
  await page.clock.runFor(10_000);
  await expect(status(page, 'E1')).toHaveText('Kader (12) wird verteilt …');
  const before = relay.all().length;
  hold.release();
  await page.clock.runFor(10_000);
  expect(relay.all().length).toBeGreaterThan(before);
  await expect(status(page, 'E1')).toHaveText(/^Ticker sehen den Kader \(12\) · (gerade eben|vor 1 Min) verteilt$/);
});

test('028 US5-S7 kein Netz: "Kein Netz. Geht raus, sobald Netz da ist."; ohne offene Änderung der letzte Status mit "Stand unklar (kein Netz)"', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'shared' });
  await expect(status(page, 'E1')).toContainText('verteilt');
  relay.fail = true;
  await settle(page, 20_000);
  // nichts Offenes: letzter Status mit Zusatz
  await expect(status(page, 'E1')).toHaveText(
    /^Ticker sehen den Kader \(12\) · .+ verteilt · Stand unklar \(kein Netz\)$/,
  );
  // offene Änderung: Schalter aus und wieder an ohne Netz, der Schalter bleibt bedienbar
  await page.getByTestId('parent-allow-E1').click();
  await expect(status(page, 'E1')).toHaveText('Aus. Ticker sehen den Kader nicht.');
  await page.getByTestId('parent-allow-E1').click();
  await expect(page.getByTestId('parent-allow-E1')).toHaveAttribute('aria-checked', 'true');
  await expect(status(page, 'E1')).toHaveText('Kein Netz. Geht raus, sobald Netz da ist.');
  // Netz zurück: die Änderung geht raus, der Status wechselt ohne Neuladen auf "verteilt"
  relay.fail = false;
  await settle(page, 60_000);
  await expect(status(page, 'E1')).toHaveText(/^Ticker sehen den Kader \(12\) · .+ verteilt$/);
});

test('028 US5-S8 Ausschalten: Meldung, Status "Aus. Ticker sehen den Kader nicht.", Kader-Kopie wird entfernt', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'shared' });
  await page.getByTestId('parent-allow-E1').click();
  await expect(page.getByTestId('live-msg')).toHaveText('Eltern tickern für E1 nicht mehr.');
  await expect(status(page, 'E1')).toHaveText('Aus. Ticker sehen den Kader nicht.');
  await expect(page.getByTestId('parent-allow-E1')).toHaveAttribute('aria-checked', 'false');
  await settle(page);
  // E2 ist weiter an: die Kopie (gemeinsamer Kader) bleibt; erst wenn auch E2 aus ist, wird sie entfernt.
  await expect(status(page, 'E2')).toContainText('verteilt');
  await page.getByTestId('parent-allow-E2').click();
  await settle(page);
  // Speichern, Signieren und der Nachlauf für die Kopien sind echte asynchrone Arbeit, die die Testuhr nicht vorspult
  // (in WebKit dauert sie länger als `settle`): auf den Grabstein warten statt einmal sofort zu prüfen.
  await expect.poll(() => writes(relay, 'squad').some((w) => w.gone === true)).toBe(true);
});

test('028 US5-S9 Einschalten: Meldung "Eltern dürfen für E1 tickern." und Status über "wird verteilt …" auf "verteilt"', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'shared' });
  await page.getByTestId('parent-allow-E1').click();
  await page.getByTestId('parent-allow-E2').click();
  await settle(page);
  const hold = await holdWrites(page);
  await page.getByTestId('parent-allow-E1').click();
  await expect(page.getByTestId('live-msg')).toHaveText('Eltern dürfen für E1 tickern.');
  await expect(status(page, 'E1')).toHaveText('Kader (12) wird verteilt …');
  hold.release();
  await settle(page, 10_000);
  await expect(status(page, 'E1')).toContainText('Ticker sehen den Kader (12)');
  await expect(status(page, 'E1')).toContainText('verteilt');
});

test('028 US5-S10 Sätze unter der Karte', async ({ page, recorded, relay }) => {
  await trainer(page, recorded, relay);
  const help = page.getByTestId('parent-help');
  await expect(help).toContainText('Aus: Tore von Eltern erscheinen nicht. Tickernde Eltern sehen dann einen Hinweis.');
  await expect(help).toContainText('An: Ticker sehen den Kader der Mannschaft (nur Vornamen und Rückennummern).');
});

test('028 US5-S11 zwei Trainer-Handys: die jüngste Änderung gilt', async ({ page, recorded, relay, newDevice }) => {
  const links = await trainer(page, recorded, relay, { squads: 'shared' });
  const b = await newDevice();
  await b.clock.setSystemTime(Date.now() + relay.offsetMs);
  await pasteLink(b, links.trainer);
  await b.goto('./#/live-spieltag');
  await settle(b, 10_000);
  await expect(b.getByTestId('parent-allow-E1')).toHaveAttribute('aria-checked', 'true');
  // A schaltet aus, B bekommt es und schaltet danach wieder an: A zeigt "an".
  await page.getByTestId('parent-allow-E1').click();
  await settle(page);
  await settle(b, 10_000);
  await expect(b.getByTestId('parent-allow-E1')).toHaveAttribute('aria-checked', 'false');
  await b.clock.runFor(2_000);
  await b.getByTestId('parent-allow-E1').click();
  await expect(b.getByTestId('parent-allow-E1')).toHaveAttribute('aria-checked', 'true');
  await settle(b);
  await settle(page, 10_000);
  await expect(page.getByTestId('parent-allow-E1')).toHaveAttribute('aria-checked', 'true');
});

test('028 US5-S12 FR-C51 Blatt "Kader mit den Trainern teilen?" nennt auch Eltern', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'unshared' });
  // über "Trainer-Link teilen" (Spec 016 FR-B02)
  await openTrainerSection(page);
  await page.getByTestId('btn-share-trainer').click();
  const sheet = page.getByTestId('squad-share-sheet');
  await expect(sheet).toContainText(
    'Alle mit dem Trainer-Link sehen diese Vornamen und Rückennummern. Eltern sehen sie nur beim Tickern, solange „Eltern dürfen tickern“ für die Mannschaft an ist.',
  );
  await page.getByTestId('squad-share-no').click();
  // und über "Kader verteilen"
  await page.getByTestId('parent-share-E1').click();
  await expect(page.getByTestId('squad-share-sheet')).toContainText('Eltern sehen sie nur beim Tickern');
});

test('028 US5-S5 FR-C47 zwei ungeteilte Kader: "Kader verteilen" für E2 kreuzt nur den Kader von E2 an, nicht alle', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  // Kader "E1/E2" (E1) und "E3" (E2), beide nicht geteilt
  await page.goto('./#/kader');
  await twoSquads(page, 1);
  await page.goto('./#/live-spieltag');
  await settle(page);
  await expect(status(page, 'E1')).toContainText('ist nicht geteilt');
  await expect(status(page, 'E2')).toContainText('ist nicht geteilt');
  await page.getByTestId('parent-share-E2').click();
  const sheet = page.getByTestId('squad-share-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByLabel(/^E3/)).toBeChecked();
  await expect(sheet.getByLabel(/^E1\/E2/)).not.toBeChecked();
  await page.getByTestId('squad-share-yes').click();
  await expect(sheet).toBeHidden();
  // nur der Kader von E2 ist verteilt; der von E1 bleibt nicht geteilt
  await expect(status(page, 'E1')).toContainText('ist nicht geteilt');
  await expect(status(page, 'E2')).not.toContainText('ist nicht geteilt');
});

test('028 US5-S13 FR-C52 200 %: Mannschaft und Status brechen nur zwischen Wörtern, der Schalter bleibt sichtbar, "Kader verteilen" mindestens 64 pt', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay, { squads: 'unshared' });
  await zoom200(page);
  await expect(page.getByTestId('parent-share-E1')).toBeVisible();
  for (const team of ['E1', 'E2']) {
    const sw = page.getByTestId(`parent-allow-${team}`);
    await sw.scrollIntoViewIfNeeded();
    const knob = sw.locator('.switch');
    const k = await boxOf(knob);
    expect(k.x).toBeGreaterThanOrEqual(0);
    expect(k.x + k.width).toBeLessThanOrEqual(188);
    const wrap = await status(page, team).evaluate((el) => getComputedStyle(el).overflowWrap);
    expect(wrap).not.toBe('anywhere');
    expect(wrap).not.toBe('break-word');
  }
  await page.getByTestId('parent-share-E1').scrollIntoViewIfNeeded();
  expect((await boxOf(page.getByTestId('parent-share-E1'))).height).toBeGreaterThanOrEqual(64);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('028 US5-S14 FR-C43 "Für Trainer" enthält nicht mehr "ELTERN DÜRFEN TICKERN"; bleibt bis zum Neustart aufgeklappt', async ({
  page,
  recorded,
  relay,
}) => {
  await trainer(page, recorded, relay);
  await openLiveFresh(page);
  await toggle(page).click();
  const trainerBox = page.getByTestId('live-trainer');
  await expect(trainerBox).toBeVisible();
  await expect(trainerBox).not.toContainText('ELTERN DÜRFEN TICKERN');
  await expect(trainerBox.locator('[data-testid^=parent-allow-]')).toHaveCount(0);
  for (const label of ['MANNSCHAFTEN', 'SPIELPLAN', 'VERWALTEN']) await expect(trainerBox).toContainText(label);
  await expect(page.getByTestId('btn-share-trainer')).toBeVisible();
  await expect(page.getByTestId('btn-live-reissue')).toBeVisible();
  // Die Karte steht weiter oberhalb, außerhalb des Bereichs.
  await expect(page.getByTestId('live-parent-card')).toBeVisible();
  // aufgeklappt bis zum Neustart: Seite verlassen und zurück
  await page.getByRole('button', { name: 'Zurück' }).click();
  await page.getByTestId('more-live').click();
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true');
});

/* ---------- axe ---------- */

for (const scheme of ['light', 'dark'] as const) {
  test(`028 US4 US5 FR-C57 "Live für Eltern" und QR-Blatt ohne axe-Verstöße (${scheme === 'light' ? 'hell' : 'dunkel'})`, async ({
    page,
    recorded,
    relay,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await trainer(page, recorded, relay, { squads: 'unshared' });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByTestId('btn-qr').click();
    await expect(page.getByTestId('qr-sheet')).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByTestId('qr-close').click();
    await page.getByTestId('parent-share-E1').click();
    await expect(page.getByTestId('squad-share-sheet')).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
