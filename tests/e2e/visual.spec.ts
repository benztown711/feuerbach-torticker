import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';
import { MIN, ROSTER_21, SEC, confirmYes, forward, seedRoster, startGame } from './helpers';
import { createLive, onMatchday, pasteLink, sampleDashboard, sendAs } from './live-helpers';
import { e2Running } from './spieltag-helpers';
import { fieldScene, freeGameScene } from './tickern-helpers';

/**
 * T083 Screenshot-Vergleich der Kernbildschirme in allen Profilen (iPhone, iPhone SE, Android).
 * Referenzbilder werden in der CI-Linux-Umgebung erzeugt (research.md R-22) und liegen im Repo.
 * Kleine Toleranz für Kantenglättung; Layout- oder Farbänderungen schlagen weiterhin fehl.
 */
const shot = { animations: 'disabled' as const, maxDiffPixelRatio: 0.01 };

async function ready(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

async function playedFirstHalf(page: Page): Promise<void> {
  await startGame(page);
  await forward(page, 6 * MIN);
  await page.getByTestId('btn-goal-own').click();
  await forward(page, 5 * MIN);
  await page.getByTestId('btn-goal-opp').click();
  await forward(page, 3 * MIN);
  await page.getByTestId('btn-goal-own').click();
  // Undo-Leiste (10 s) abwarten
  await forward(page, 15 * SEC);
}

test.describe('Visueller Vergleich Spielbildschirm (T083)', () => {
  test('Spiel läuft, hell', async ({ page }) => {
    await playedFirstHalf(page);
    await ready(page);
    await expect(page).toHaveScreenshot('spiel-laeuft-hell.png', shot);
  });

  test('Spiel läuft, dunkel', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await playedFirstHalf(page);
    await ready(page);
    await expect(page).toHaveScreenshot('spiel-laeuft-dunkel.png', shot);
  });

  test('Nachspielzeit, hell', async ({ page }) => {
    await playedFirstHalf(page);
    // bis etwa +0:26 Nachspielzeit: das Blinken der Schwelle bei 0:00 (3 s) ist vorbei
    await forward(page, 11 * MIN + 10 * SEC);
    await ready(page);
    await expect(page).toHaveScreenshot('spiel-nachspielzeit-hell.png', shot);
  });

  test('Halbzeitpause, hell', async ({ page }) => {
    await playedFirstHalf(page);
    await forward(page, 11 * MIN + 10 * SEC);
    await page.getByTestId('btn-section-end').click();
    await confirmYes(page);
    await ready(page);
    await expect(page).toHaveScreenshot('spiel-halbzeit-hell.png', shot);
  });
});

test.describe('Visueller Vergleich Blatt "Eltern-Link einfügen" (025 US5)', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const name = scheme === 'light' ? 'hell' : 'dunkel';
    test(`Blatt "Eltern-Link einfügen", ${name}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await playedFirstHalf(page);
      await page.getByTestId('local-band-action').click();
      await expect(page.getByTestId('eltern-link-sheet')).toBeVisible();
      await ready(page);
      await expect(page).toHaveScreenshot(`eltern-link-${name}.png`, shot);
    });
  }
});

test.describe('Visueller Vergleich Eltern-Spieltag und Spielseite (006 US3, 026 US1, US2)', () => {
  // Relay-Nachbau braucht blockierte Service Worker (fixtures.ts).
  test.use({ serviceWorkers: 'block' });
  for (const scheme of ['light', 'dark'] as const) {
    const name = scheme === 'light' ? 'hell' : 'dunkel';
    test(`Spieltag, ${name}`, async ({ page, recorded, relay, newDevice }) => {
      const v = await sampleDashboard(page, recorded, relay, newDevice, scheme);
      await ready(v);
      await expect(v).toHaveScreenshot(`spieltag-${name}.png`, shot);
    });
    test(`Spielseite "Alle Tore", ${name}`, async ({ page, recorded, relay, newDevice }) => {
      const v = await sampleDashboard(page, recorded, relay, newDevice, scheme, { goals: true });
      await ready(v);
      await expect(v).toHaveScreenshot(`spielseite-${name}.png`, shot);
    });
  }
});

test.describe('Visueller Vergleich "Live für Eltern" und QR-Blatt (028 US4, US5)', () => {
  // Relay-Nachbau braucht blockierte Service Worker (fixtures.ts).
  test.use({ serviceWorkers: 'block' });
  /** Standardtitel, zwölf fiktive Kinder, Kader nicht geteilt (keine Uhrzeit im Bild, deterministisch). */
  async function liveEltern(
    page: Page,
    recorded: Parameters<typeof createLive>[1],
    scheme: 'light' | 'dark',
  ): Promise<void> {
    await page.emulateMedia({ colorScheme: scheme });
    await createLive(page, recorded, { teams: ['E1', 'E2'] });
    await seedRoster(page, ROSTER_21.split('\n').slice(0, 12).join('\n'));
    await page.goto('./#/live-spieltag');
    await expect(page.getByTestId('parent-status-E1')).toContainText('Kader (12) ist nicht geteilt');
    await ready(page);
  }
  for (const scheme of ['light', 'dark'] as const) {
    const name = scheme === 'light' ? 'hell' : 'dunkel';
    test(`Live für Eltern, ${name}`, async ({ page, recorded, relay }) => {
      void relay; // Dienst-Attrappe einhängen: keine echte Verbindung
      await liveEltern(page, recorded, scheme);
      await expect(page).toHaveScreenshot(`live-eltern-${name}.png`, shot);
    });

    test(`QR-Blatt, ${name} (Code maskiert: die Schlüssel des Links sind zufällig)`, async ({
      page,
      recorded,
      relay,
    }) => {
      void relay; // Dienst-Attrappe einhängen: keine echte Verbindung
      await liveEltern(page, recorded, scheme);
      await page.getByTestId('btn-qr').click();
      await expect(page.getByTestId('qr-code')).toBeVisible();
      await ready(page);
      await expect(page).toHaveScreenshot(`qr-blatt-${name}.png`, { ...shot, mask: [page.getByTestId('qr-code')] });
    });
  }
});

test.describe('Visueller Vergleich Start mit Tafel (028 US1)', () => {
  // Relay-Nachbau braucht blockierte Service Worker (fixtures.ts).
  test.use({ serviceWorkers: 'block' });
  for (const scheme of ['light', 'dark'] as const) {
    const name = scheme === 'light' ? 'hell' : 'dunkel';
    /** Trainer-Handy B: E2 läuft 2:1 in der 2. Halbzeit (14'), Paul tickert; Uhren fest auf dem Spieltag (10:41). */
    test(`Start mit Tafel, ${name}`, async ({ page, recorded, relay, newDevice }) => {
      const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
      onMatchday(relay);
      await sendAs(relay, links.trainer, e2Running(Date.now() + relay.offsetMs));
      const b = await newDevice();
      await b.emulateMedia({ colorScheme: scheme });
      await b.clock.setSystemTime(Date.now() + relay.offsetMs);
      await pasteLink(b, links.trainer);
      await b.goto('./');
      await expect(b.getByTestId('tafel')).toBeVisible();
      await expect(b.getByTestId('start-follow-line')).toHaveText('Unser Spieltag · E1, E2 · 1 läuft');
      await ready(b);
      await expect(b).toHaveScreenshot(`start-tafel-${name}.png`, shot);
    });
  }
});

test.describe('Visueller Vergleich Spieltag der Trainer (028 US3)', () => {
  // Relay-Nachbau braucht blockierte Service Worker (fixtures.ts).
  test.use({ serviceWorkers: 'block' });
  for (const scheme of ['light', 'dark'] as const) {
    const name = scheme === 'light' ? 'hell' : 'dunkel';
    /** Trainer-Handy B über "Spiele verfolgen": E2 läuft 2:1 (Paul tickert); Uhren fest auf dem Spieltag (10:41). */
    test(`Spieltag der Trainer, ${name}`, async ({ page, recorded, relay, newDevice }) => {
      const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
      onMatchday(relay);
      await sendAs(relay, links.trainer, e2Running(Date.now() + relay.offsetMs));
      const b = await newDevice();
      await b.emulateMedia({ colorScheme: scheme });
      await b.clock.setSystemTime(Date.now() + relay.offsetMs);
      await pasteLink(b, links.trainer);
      await b.goto('./#/live-spieltag/dashboard');
      await expect(b.getByTestId('tafel')).toBeVisible();
      await expect(b.getByTestId('spieltag-titel')).toHaveText('Spieltag');
      await ready(b);
      await expect(b).toHaveScreenshot(`spieltag-trainer-${name}.png`, shot);
    });
  }
});

test.describe('Visueller Vergleich freie Spielseite und Tickern-Blatt (027 US1, US2)', () => {
  test.use({ serviceWorkers: 'block' });
  for (const scheme of ['light', 'dark'] as const) {
    const name = scheme === 'light' ? 'hell' : 'dunkel';
    test(`Freie Spielseite, ${name}`, async ({ page, recorded, relay, newDevice }) => {
      const { v } = await freeGameScene(page, recorded, relay, newDevice, scheme);
      await ready(v);
      await expect(v).toHaveScreenshot(`tickern-frei-${name}.png`, shot);
    });
    test(`Tickern-Blatt mit gemerktem Namen und 12 Kindern, ${name}`, async ({ page, recorded, relay, newDevice }) => {
      const { v } = await freeGameScene(page, recorded, relay, newDevice, scheme);
      await v.getByTestId('free-game-tick').click();
      await expect(v.getByTestId('ticker-start-saved')).toBeVisible();
      await ready(v);
      await expect(v).toHaveScreenshot(`tickern-blatt-${name}.png`, shot);
    });
  }
});

test.describe('Visueller Vergleich "Dein Spiel" im Spieltag der Eltern (027 US4)', () => {
  test.use({ serviceWorkers: 'block' });
  for (const scheme of ['light', 'dark'] as const) {
    const name = scheme === 'light' ? 'hell' : 'dunkel';
    /** Paul tickert E1 gegen FV Zuffenhausen (angepfiffen, 1:0) und ist über "‹ Spieltag" zurück auf dem Spieltag. */
    test(`Dein Spiel, ${name}`, async ({ page, recorded, relay, newDevice }) => {
      const { v } = await freeGameScene(page, recorded, relay, newDevice, scheme);
      await v.getByTestId('free-game-tick').click();
      await v.getByTestId('ticker-go').click();
      await v.getByTestId('btn-kickoff').click();
      await v.clock.runFor(3 * MIN);
      await v.getByTestId('btn-goal-own').click();
      const picker = v.getByTestId('scorer-picker');
      if (await picker.isVisible().catch(() => false))
        await picker.getByRole('button', { name: /^\d*\s*Max$/ }).click();
      await v.clock.runFor(15 * SEC);
      await v.getByTestId('parent-back').click();
      await expect(v.getByTestId('own-games').getByTestId('tafel-stand')).toHaveText('1:0');
      await ready(v);
      await expect(v).toHaveScreenshot(`dein-spiel-${name}.png`, shot);
    });
  }
});

test.describe('Visueller Vergleich Feld für Torschütze und Vorlage auf Eltern-Handys (027 US3)', () => {
  test.use({ serviceWorkers: 'block' });
  for (const scheme of ['light', 'dark'] as const) {
    const name = scheme === 'light' ? 'hell' : 'dunkel';
    /** iPhone SE, 12 Kinder: Schritt 1 "Wer hat getroffen?", nach "Max" Schritt 2 "Wer hat vorgelegt?". */
    test(`Tickern-Feld Schritt 1 und 2, ${name}`, async ({ page, recorded, relay, newDevice }) => {
      const v = await fieldScene(page, recorded, relay, newDevice, scheme);
      // Uhr anhalten, damit der Countdown im Bild nicht vom Takt abhängt.
      await v.clock.pauseAt((await v.evaluate(() => Date.now())) + 500);
      await ready(v);
      await expect(v).toHaveScreenshot(`tickern-feld-1-${name}.png`, shot);
      await v
        .getByTestId('scorer-picker')
        .getByRole('button', { name: /^\d*\s*Max$/ })
        .click();
      await expect(v.getByTestId('assist-picker')).toBeVisible();
      await ready(v);
      await expect(v).toHaveScreenshot(`tickern-feld-2-${name}.png`, shot);
    });
  }
});
