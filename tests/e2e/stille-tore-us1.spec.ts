import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { MIN, SEC, confirmYes, forward, seedRoster } from './helpers';
import { createLive, pasteLink, recordedOf } from './live-helpers';
import {
  E2,
  E3,
  band,
  countSockets,
  gameIdOf,
  localGame,
  localRunning,
  parentPhone,
  parentsTrainer,
  paulTicks,
  settle,
  tickAs,
  openTakeover,
} from './stille-tore-helpers';

/**
 * Spec 025 US1 (Sofort-Fix, PR 1): Ein lokales Spiel sagt es laut. Band mit Knopf (FR-F03, seit US5 "Eltern-Link
 * einfügen" bzw. "Live-Link für Eltern"),
 * kleine Kennzeichnung bei bewusst lokalem Spiel, Marke "nur hier" an jedem Tor, Meldeband mit Satz.
 * Fiktive Namen: Max, Ben, Paul, Anna.
 */

test.use({ serviceWorkers: 'block' });

/** Berechneter Wert eines Farb-Tokens, z. B. "rgb(200, 38, 28)". */
const token = (page: Page, name: string): Promise<string> =>
  page.evaluate((n) => {
    const el = document.createElement('div');
    el.style.color = `var(--color-${n})`;
    document.body.appendChild(el);
    const c = getComputedStyle(el).color;
    el.remove();
    return c;
  }, name);

const box = async (l: Locator) => {
  const b = await l.boundingBox();
  if (!b) throw new Error('Element nicht sichtbar');
  return b;
};

test('025 US1-S1 Band unter der Kopfzeile: Telefon-Symbol, Satz mit fettem Anfang, rot-hell, Knopf "Eltern-Link einfügen" (FR-F03, ab US5)', async ({
  page,
}) => {
  const sockets = countSockets(page);
  await localGame(page);
  const b = band(page);
  await expect(b).toBeVisible();
  await expect(b).toContainText('Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.');
  await expect(b.locator('strong')).toHaveText('Nur auf diesem Handy.');
  await expect(b.locator('.local-band__icon svg')).toHaveCount(1);
  // Fläche rot-hell, Rand rot-text (nur Tokens)
  await expect(b).toHaveCSS('background-color', await token(page, 'rot-hell'));
  await expect(b).toHaveCSS('border-top-color', await token(page, 'rot-text'));
  await expect(b).toHaveCSS('border-top-width', '2px');
  // direkt unter der Kopfzeile
  const header = await box(page.locator('.game__header'));
  const bb = await box(b);
  expect(bb.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
  expect(bb.y).toBeLessThanOrEqual(header.y + header.height + 2);
  // FR-F03 (US5 ersetzt "Was kann ich tun?" an derselben Stelle): "Eltern-Link einfügen", mindestens 64 pt, neben
  // dem Text; sonst nichts zum Schließen
  const action = b.getByTestId('local-band-action');
  await expect(action).toHaveText('Eltern-Link einfügen');
  await expect(b.getByText('Was kann ich tun?')).toHaveCount(0);
  const ab = await box(action);
  expect(ab.height).toBeGreaterThanOrEqual(64);
  expect(ab.x).toBeGreaterThan((await box(b.locator('.local-band__text'))).x + 100);
  expect(bb.height).toBeLessThanOrEqual(88);
  await expect(b.getByRole('button')).toHaveCount(1);
  await action.click();
  await expect(page.getByTestId('eltern-link-sheet-title')).toHaveText('Eltern-Link einfügen');
  // Constitution II: ein Handy ohne Kopplung baut keine Verbindung auf (auch nicht beim Öffnen des Blatts)
  expect(sockets()).toBe(0);
});

test('025 US1-S2 US1-S3 das Band bleibt in jedem Zustand und nach dem Neuladen, ohne Schließen', async ({ page }) => {
  await localGame(page);
  const b = band(page);
  await expect(b).toBeVisible();
  // angepfiffen
  await page.getByTestId('btn-kickoff').click();
  await expect(page.getByTestId('btn-pause')).toBeVisible();
  await expect(b).toBeVisible();
  // angehalten
  await page.getByTestId('btn-pause').click();
  await confirmYes(page);
  await expect(page.getByTestId('btn-resume')).toBeVisible();
  await expect(b).toBeVisible();
  await page.getByTestId('btn-resume').click();
  // S3: Neuladen, das Band hängt am Zustand des Spiels
  await expect(page.getByTestId('btn-pause')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('btn-pause')).toBeVisible();
  await expect(b).toBeVisible();
  // Pause
  await forward(page, 25 * MIN + 11 * SEC);
  await page.getByTestId('btn-section-end').click();
  await confirmYes(page);
  await expect(page.getByTestId('section-label')).toHaveText('Halbzeitpause');
  await expect(b).toBeVisible();
  // kein Schließen, kein Wegwischen, keine Bestätigungsfrage (der einzige Knopf ist "Eltern-Link einfügen")
  await expect(b.getByRole('button')).toHaveCount(1);
  await expect(b.getByRole('button')).toHaveText('Eltern-Link einfügen');
  await b.locator('.local-band__text').click();
  await expect(page.getByTestId('confirm-dialog')).toHaveCount(0);
  await expect(b).toBeVisible();
});

/** 1 × 12 Minuten, 1:1, Schlusspfiff; die Abfrage bei Unentschieden ist offen. */
async function drawnGame(page: Page): Promise<void> {
  await localRunning(page, { sections: 1, minutes: 12 });
  await forward(page, 2 * MIN);
  await page.getByTestId('btn-goal-own').click();
  await forward(page, 2 * MIN);
  await page.getByTestId('btn-goal-opp').click();
  await forward(page, 11 * SEC);
  await page.getByTestId('btn-section-end').click();
  await confirmYes(page);
  await expect(page.getByTestId('draw-dialog')).toBeVisible();
}

test('025 US1-S2 US1-S5 Verlängerung und Elfmeterschießen: Band bis zum Ende, danach nicht mehr', async ({ page }) => {
  await drawnGame(page);
  await page.getByTestId('draw-extra').click();
  await page.getByTestId('extra-min-5').click();
  await page.getByTestId('btn-start-extra').click();
  await expect(page.getByTestId('section-label')).toHaveText('1. Hälfte Verlängerung');
  await expect(band(page)).toBeVisible();
  await forward(page, 5 * MIN + 11 * SEC);
  await page.getByTestId('btn-section-end').click();
  await confirmYes(page);
  await expect(page.getByTestId('section-label')).toHaveText('Pause');
  await expect(band(page)).toBeVisible();
  await page.getByTestId('btn-kickoff').click();
  await forward(page, 5 * MIN + 11 * SEC);
  await page.getByTestId('btn-section-end').click();
  await confirmYes(page);
  await expect(page.getByTestId('draw-dialog')).toBeVisible();
  await page.getByTestId('draw-shootout').click();
  await page.getByTestId('first-own').click();
  await expect(page.getByTestId('section-label')).toHaveText('Elfmeterschießen');
  await expect(band(page)).toBeVisible();
  // S5: nach dem Ende des Elfmeterschießens entfällt das Band
  for (const step of ['pen-hit', 'pen-miss', 'pen-hit', 'pen-miss', 'pen-hit', 'pen-miss']) {
    await page.getByTestId(step).click();
  }
  await page.getByTestId('pen-end').click();
  await confirmYes(page);
  await expect(page.getByTestId('shootout-result')).toBeVisible();
  await expect(band(page)).toHaveCount(0);
});

test('025 US1-S4 jedes Tor trägt "nur hier"; Meldeband "Tor Feuerbach, 1:0. Nur auf diesem Handy."', async ({
  page,
}) => {
  await localRunning(page);
  await forward(page, 2 * MIN);
  await page.getByTestId('btn-goal-own').click();
  const flash = page.getByTestId('undo-bar');
  await expect(flash).toContainText('Tor Feuerbach, 1:0. Nur auf diesem Handy.');
  const undo = await box(page.getByTestId('btn-undo'));
  expect(undo.width).toBeGreaterThanOrEqual(64);
  expect(undo.height).toBeGreaterThanOrEqual(64);
  const row = page.locator('[data-testid^="goal-row-"]').first();
  await expect(row).toContainText('nur hier');
  await expect(row.locator('.goal-mark svg')).toHaveCount(1);
  // das Gegentor trägt ebenfalls die Marke und steht in Heim:Gast
  await forward(page, 2 * MIN);
  await page.getByTestId('btn-goal-opp').click();
  await expect(page.getByTestId('undo-bar')).toContainText('Tor FV Zuffenhausen, 1:1. Nur auf diesem Handy.');
  const marks = page.locator('[data-testid^="goal-row-"] .goal-mark');
  await expect(marks).toHaveCount(2);
  // Rückgängig nimmt das Tor samt Marke zurück
  await page.getByTestId('btn-undo').click();
  await expect(marks).toHaveCount(1);
});

test('025 US1-S4 mit Torschütze: "Tor Max, 1:0. Nur auf diesem Handy."', async ({ page }) => {
  await seedRoster(page, '7 Max\n9 Ben');
  await localRunning(page);
  await forward(page, MIN);
  await page.getByTestId('btn-goal-own').click();
  await page
    .getByTestId('scorer-picker')
    .getByRole('button', { name: /^7\s*Max$/ })
    .click();
  await expect(page.getByTestId('undo-bar')).toContainText('Tor Max, 1:0. Nur auf diesem Handy.');
  await expect(page.locator('[data-testid^="goal-row-"]').first()).toContainText('nur hier');
});

test('025 US1-S5 nach dem Schlusspfiff entfällt das Band, "Nächstes Spiel" und "Ergebnis teilen" bleiben', async ({
  page,
}) => {
  await localRunning(page, { sections: 1, minutes: 12 });
  await forward(page, 2 * MIN);
  await page.getByTestId('btn-goal-own').click();
  await expect(band(page)).toBeVisible();
  await forward(page, 11 * SEC);
  await page.getByTestId('btn-section-end').click();
  await confirmYes(page);
  await expect(page.getByTestId('section-label')).toHaveText('Schlusspfiff');
  await expect(band(page)).toHaveCount(0);
  await expect(page.getByTestId('btn-next-game')).toBeVisible();
  await expect(page.getByTestId('btn-share')).toBeVisible();
});

test('025 US1-S6 US5-S19 Trainer-Handy mit Spieltag (E1, E2) und Spiel der E3: dasselbe Band, Knopf "Live-Link für Eltern"', async ({
  page,
  recorded,
  relay,
}) => {
  void relay;
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await localGame(page, { ownTeam: E3 });
  await expect(band(page)).toContainText('Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.');
  const action = band(page).getByTestId('local-band-action');
  await expect(action).toHaveText('Live-Link für Eltern');
  expect((await box(action)).height).toBeGreaterThanOrEqual(64);
  // F9: das Blatt "Eltern-Link einfügen" gibt es hier nicht
  await expect(page.getByText('Eltern-Link einfügen')).toHaveCount(0);
  // der bestehende Weg (Spec 020 FR-E60): Link für Eltern teilen und die Mannschaft hinzufügen
  const before = (await recorded()).shares.length;
  await action.click();
  await expect(page.getByTestId('eltern-link-sheet')).toHaveCount(0);
  await expect.poll(async () => (await recorded()).shares.length).toBe(before + 1);
  expect((await recorded()).shares.at(-1)?.text).toContain(links.viewer);
  await expect(band(page)).toHaveCount(0);
  await expect(page.getByTestId('ticker-status')).toBeVisible();
});

test('025 US1-S7 "Nicht live senden" und "Live aufs Dashboard" aus: kleine Kennzeichnung statt Band, kein "nur hier"', async ({
  page,
  recorded,
  relay,
}) => {
  void relay;
  await createLive(page, recorded, { teams: ['E1', 'E2'] });
  // Spiel der E2 sendet: weder Band noch Kennzeichnung
  await localRunning(page, { ownTeam: E2 });
  await expect(band(page)).toHaveCount(0);
  await expect(page.getByTestId('local-tag')).toHaveCount(0);
  await page.getByTestId('btn-goal-own').click();
  // "Nicht live senden" im Spielmenü
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('menu-live-toggle').click();
  const tag = page.getByTestId('local-tag');
  await expect(tag).toHaveText('Nur auf diesem Handy');
  await expect(tag.locator('svg')).toHaveCount(1);
  await expect(tag.getByRole('button')).toHaveCount(0);
  await expect(band(page)).toHaveCount(0);
  await expect(tag).toHaveCSS('color', await token(page, 'ink-muted'));
  await expect(page.locator('[data-testid^="goal-row-"] .goal-mark')).toHaveCount(0);
  await forward(page, 2 * MIN);
  await page.getByTestId('btn-goal-opp').click();
  await expect(page.getByTestId('undo-bar')).toContainText('Tor FV Zuffenhausen, 1:1.');
  await expect(page.getByTestId('undo-bar')).not.toContainText('Nur auf diesem Handy');
  // "Live senden" nimmt es zurück: Kennzeichnung weg
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('menu-live-toggle').click();
  await expect(page.getByTestId('local-tag')).toHaveCount(0);

  // "Live aufs Dashboard" aus beim Anlegen
  await page.goto('./#/neu');
  await page.getByTestId('team-chips').getByRole('button', { name: 'E2', exact: true }).click();
  await page.getByTestId('new-live-switch').click();
  await expect(page.getByTestId('new-live-switch')).toHaveAttribute('aria-checked', 'false');
  await page.getByTestId('input-opponent').fill('SV Beispielstadt');
  await page.getByTestId('btn-create').click();
  await expect(page.getByTestId('btn-kickoff')).toBeVisible();
  await expect(page.getByTestId('local-tag')).toBeVisible();
  await expect(band(page)).toHaveCount(0);
});

test('025 US1-S8 Kopplung während des laufenden lokalen Spiels: das Band verschwindet', async ({ page, newDevice }) => {
  const trainer = await newDevice();
  const links = await createLive(trainer, recordedOf(trainer), { teams: ['E1', 'E2'] });
  await localRunning(page, { ownTeam: E2 });
  const id = gameIdOf(page);
  await expect(band(page)).toBeVisible();
  await pasteLink(page, links.trainer);
  await page.goto(`./#/spiel/${id}`);
  await expect(page.getByTestId('btn-pause')).toBeVisible();
  await expect(band(page)).toHaveCount(0);
  await expect(page.getByTestId('local-tag')).toHaveCount(0);
});

test('025 US1-S12 abgelöstes Eltern-Handy: kein Band, sondern "Nur noch lokal erfasst"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  test.slow();
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  const a = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  await settle(a);
  await openTakeover(a);
  // Spec 027 US6-S3: ohne gemerkten Namen fragt die Rückfrage ihn mit ab
  await a.getByTestId('ticker-takeover-name').fill('Anna');
  await a.getByTestId('ticker-takeover-yes').click();
  await expect(a.getByTestId('btn-goal-own')).toBeVisible();
  await settle(a);
  await settle(p);
  await expect(p.getByTestId('live-handed-over')).toContainText('Anna tickert jetzt E2.');
  // PR 2 (Analyse A-02): Statuszeile Rang 1 statt des Blocks parent-as
  await expect(p.getByTestId('ticker-status-line1')).toHaveText('Nur noch lokal erfasst');
  await expect(band(p)).toHaveCount(0);
  await expect(p.getByTestId('local-tag')).toHaveCount(0);
  // auch ein Eltern-Handy, das noch tickert, trägt kein Band
  await expect(band(a)).toHaveCount(0);
});

test('025 US1-S12 Eltern-Handy tickert ohne Übernahme: kein Band', async ({ page, recorded, relay, newDevice }) => {
  test.slow();
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await settle(p);
  await tickAs(p, 'Paul');
  await p.getByTestId('ticker-go').click();
  await expect(p.getByTestId('btn-kickoff')).toBeVisible();
  await expect(band(p)).toHaveCount(0);
});

test('025 US1-S13 iPhone SE: Tor-Flächen mindestens 64 pt und ganz sichtbar, Band höchstens 88 px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await localRunning(page);
  const b = band(page);
  await expect(b).toBeVisible();
  const bb = await box(b);
  expect(bb.height).toBeLessThanOrEqual(88);
  const scroll = await page.evaluate(() => {
    const el = document.scrollingElement as HTMLElement;
    return { sh: el.scrollHeight, ih: window.innerHeight, sw: el.scrollWidth, iw: window.innerWidth };
  });
  expect(scroll.sh).toBeLessThanOrEqual(scroll.ih);
  expect(scroll.sw).toBeLessThanOrEqual(scroll.iw);
  for (const id of ['btn-goal-own', 'btn-goal-opp']) {
    const g = await box(page.getByTestId(id));
    expect(g.width).toBeGreaterThanOrEqual(64);
    expect(g.height).toBeGreaterThanOrEqual(64);
    expect(g.y + g.height).toBeLessThanOrEqual(667);
  }
  for (const id of ['score', 'clock']) {
    const c = await box(page.getByTestId(id));
    expect(c.y).toBeGreaterThanOrEqual(0);
    expect(c.y + c.height).toBeLessThanOrEqual(667);
  }
});

test('025 US1-S13 bei 200 % Schrift: Text untereinander, Umbruch zwischen Wörtern, nur die Torliste scrollt', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await localRunning(page);
  await forward(page, MIN);
  await page.getByTestId('btn-goal-own').click();
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  const b = band(page);
  await expect(b).toBeVisible();
  const text = b.locator('.local-band__text');
  // mehr Zeilen als bei Standardschrift, nichts abgeschnitten, kein Umbruch mitten im Wort
  expect(await text.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  expect(await b.evaluate((el) => getComputedStyle(el).overflowWrap)).not.toBe('anywhere');
  const scroll = await page.evaluate(() => {
    const el = document.scrollingElement as HTMLElement;
    return { sh: el.scrollHeight, ih: window.innerHeight, sw: el.scrollWidth, iw: window.innerWidth };
  });
  expect(scroll.sw).toBeLessThanOrEqual(scroll.iw);
  expect(scroll.sh).toBeLessThanOrEqual(scroll.ih);
  for (const id of ['btn-goal-own', 'btn-goal-opp']) {
    const g = await box(page.getByTestId(id));
    expect(g.height).toBeGreaterThanOrEqual(64);
    expect(g.y + g.height).toBeLessThanOrEqual(667);
  }
});

for (const scheme of ['light', 'dark'] as const) {
  test(`025 US1-S14 Band, Kennzeichnung und Marken (${scheme === 'light' ? 'hell' : 'dunkel'}) ohne axe-Verstöße, mit Symbol und Wort`, async ({
    page,
    recorded,
    relay,
  }) => {
    void relay;
    await page.emulateMedia({ colorScheme: scheme });
    await localRunning(page);
    await forward(page, MIN);
    await page.getByTestId('btn-goal-own').click();
    await expect(band(page)).toBeVisible();
    await expect(page.locator('.goal-mark').first()).toContainText('nur hier');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    // kleine Kennzeichnung (bewusst lokal): Trainer-Handy mit "Nicht live senden"
    await createLive(page, recorded, { teams: ['E1', 'E2'] });
    await localRunning(page, { ownTeam: E2 });
    await page.getByTestId('btn-menu').click();
    await page.getByTestId('menu-live-toggle').click();
    await expect(page.getByTestId('local-tag')).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test('025 US1-S15 Lesereihenfolge: Band vor dem Spielstand, "nur hier" wird als "nur auf diesem Handy" gelesen', async ({
  page,
}) => {
  await localRunning(page);
  await forward(page, MIN);
  await page.getByTestId('btn-goal-own').click();
  const before = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="local-band"]');
    const s = document.querySelector('[data-testid="score"]');
    return !!b && !!s && !!(b.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(before).toBe(true);
  // zugänglicher Name der Torzeile enthält "nur auf diesem Handy", das sichtbare Wort ist für Screenreader verborgen
  await expect(page.getByRole('button', { name: /nur auf diesem Handy/ }).first()).toBeVisible();
  await expect(page.locator('.goal-mark > span[aria-hidden="true"]')).toHaveText('nur hier');
});

test('025 US1-S1 Der nachgeladene Teil lädt nicht: das Band steht trotzdem (nie still)', async ({ page }) => {
  await page.route(/\/assets\/ticker-ui-[^/]*\.js$/, (r) => r.abort());
  await localGame(page);
  const b = band(page);
  await expect(b).toBeVisible();
  await expect(b).toContainText('Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.');
  await expect(b.getByTestId('local-band-action')).toHaveText('Eltern-Link einfügen');
  await page.getByTestId('btn-kickoff').click();
  await page.getByTestId('btn-goal-own').click();
  await expect(page.getByTestId('undo-bar')).toContainText('Tor Feuerbach, 1:0. Nur auf diesem Handy.');
  await expect(band(page)).toBeVisible();
  // der Knopf führt dann zur Hilfe statt ins Leere (Review #118)
  await b.getByTestId('local-band-action').click();
  await expect(page).toHaveURL(/#\/hilfe\/eltern-link-einfuegen$/);
  await expect(
    page.getByRole('heading', { name: 'Wie schalte ich ein Spiel live, das nur auf meinem Handy läuft?' }),
  ).toBeVisible();
});
