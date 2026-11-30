import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import type { FakeRelay } from './relay';
import { MIN, startGame } from './helpers';
import { openTrainerSection, openViewer } from './live-helpers';
import {
  E2,
  cardScore,
  line1,
  line2,
  marks,
  ownGoal,
  parentPhone,
  parentsTrainer,
  paulTicks,
  settle,
  statusLine,
  tickerBand,
} from './stille-tore-helpers';

/**
 * Spec 025 US4 (PR 2, ohne US4-S8): Verworfene Tore sichtbar machen. Trainer-Handy T schaltet "Eltern dürfen
 * tickern" aus; Eltern-Handy P (Paul) tickert E2; Handy Z zeigt den Spieltag. Fiktive Namen: Paul.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

const box = async (l: Locator) => {
  const b = await l.boundingBox();
  if (!b) throw new Error('Element nicht sichtbar');
  return b;
};

const offline = (relay: FakeRelay, p: Page, v: boolean) => relay.setOffline(p.context(), v);

/** T schaltet "Eltern dürfen tickern" für eine Mannschaft um (unter "Für Trainer"). */
async function toggleParents(t: Page, team: string): Promise<void> {
  await t.goto('./#/live-spieltag');
  await openTrainerSection(t);
  await t.getByTestId(`parent-allow-${team}`).click();
  await settle(t);
}

test('025 US4-S1 US4-S2 US4-S3 US4-S4 SC-025-03 "aus": Rang 2, Band mit "Zum Spieltag", weitere Tore "nicht sichtbar"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  const z = await openViewer(newDevice, relay, links);
  await paulTicks(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  await p.clock.runFor(10_000);

  // S1: binnen 10 Sekunden nach dem Ausschalten
  await toggleParents(page, 'E2');
  await p.clock.runFor(4_000);
  await expect(line1(p)).toHaveText('Deine Tore erscheinen nicht im Spieltag.');
  await expect(line2(p)).toHaveText('Eltern-Tickern ist für E2 aus');
  await expect(statusLine(p)).toHaveClass(/ticker-status--alert/);
  await expect(p.getByTestId('ticker-status-live')).toHaveAttribute('aria-live', 'assertive');

  // S2: Band mit "Zum Spieltag" (mindestens 64 pt) ersetzt den alten Hinweis
  await expect(tickerBand(p)).toHaveText(/^Eltern-Tickern für E2 ist aus\. Sprich einen Trainer an\./);
  const go = p.getByTestId('ticker-band-spieltag');
  await expect(go).toHaveText('Zum Spieltag');
  expect((await box(go)).height).toBeGreaterThanOrEqual(64);
  await expect(p.getByText('Die Trainer haben das Tickern für Eltern ausgeschaltet.')).toHaveCount(0);

  // S4: ein weiteres Tor wird lokal erfasst, trägt "nicht sichtbar"; das sichtbare Tor behält seinen Platz
  await ownGoal(p);
  // S2: das Tor-Meldeband hat 10 Sekunden Vorrang, danach kehrt das Band zurück
  await expect(p.getByTestId('undo-bar')).toContainText('2:0. Nicht im Spieltag.');
  await expect(tickerBand(p)).toHaveCount(0);
  await p.clock.runFor(10_500);
  await expect(tickerBand(p)).toBeVisible();
  expect(await marks(p)).toEqual(['nicht sichtbar']);
  await expect(p.locator('.goal-row').nth(1).locator('.goal-mark')).toHaveCount(0);
  await settle(p);
  await settle(z);
  await expect(cardScore(z)).toHaveText('1:0');

  // S3: "Zum Spieltag" öffnet die Eltern-Ansicht; das Spiel bleibt auf dem Handy
  const game = p.url();
  await go.click();
  await expect(p.getByTestId('dashboard')).toBeVisible();
  await p.goto(game);
  await expect(p.getByTestId('score')).toContainText('2 : 0');
});

test('025 US4-S5 "aus" während das Eltern-Handy ohne Netz ist: zuerst gilt die neue Konfiguration', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  const z = await openViewer(newDevice, relay, links);
  await paulTicks(p);
  await offline(relay, p, true);
  await toggleParents(page, 'E2');
  await ownGoal(p);
  await expect(line1(p)).toHaveText('Kein Netz. Im Spieltag steht noch 1:0');
  await offline(relay, p, false);
  await p.clock.runFor(31_000);
  await expect(line1(p)).toHaveText('Deine Tore erscheinen nicht im Spieltag.');
  expect(await marks(p)).toEqual(['nicht sichtbar']);
  await settle(z);
  await expect(cardScore(z)).toHaveText('1:0');
});

test('025 US4-S6 Konfiguration unbekannt (Neustart ohne Netz): weder "sichtbar" noch "verworfen", sondern "Kein Netz"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  await offline(relay, p, true);
  await toggleParents(page, 'E2');
  await ownGoal(p);
  await p.context().setOffline(false);
  await p.reload();
  // nachgeladene Teile liegen auf dem Handy im Precache; ohne Service Worker im Test erst laden lassen
  await expect(statusLine(p).locator('svg')).toHaveCount(1);
  await p.waitForLoadState('networkidle');
  await p.context().setOffline(true);
  await expect(line1(p)).toHaveText('Kein Netz. Im Spieltag steht noch 1:0');
  await expect(p.getByText('Im Spieltag sichtbar')).toHaveCount(0);
  await expect(p.getByText('Deine Tore erscheinen nicht im Spieltag.')).toHaveCount(0);
  await offline(relay, p, false);
  await p.clock.runFor(31_000);
  await expect(line1(p)).toHaveText('Deine Tore erscheinen nicht im Spieltag.');
});

test('025 US4-S7 gesendet, als die Konfiguration noch "an" meldete; "aus" kommt danach: Wechsel zu Rang 2', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  await p.clock.runFor(10_000);
  // das Echo des nächsten Stands bleibt aus: P steht bei "Gesendet"
  relay.echo = false;
  await ownGoal(p);
  await settle(p);
  await expect(line1(p)).toHaveText('Gesendet: 2:0');
  await toggleParents(page, 'E2');
  await p.clock.runFor(4_000);
  await expect(line1(p)).toHaveText('Deine Tore erscheinen nicht im Spieltag.');
  // das nie gesehene Tor steht nicht im Spieltag
  expect(await marks(p)).toEqual(['nicht sichtbar']);
});

test('025 US4-S9 FR-F33 Trainer-Handy tickert bei "aus" bis "Im Spieltag sichtbar", nie Rang 2', async ({
  page,
  recorded,
  relay,
}) => {
  await parentsTrainer(page, recorded, relay, { plan: false });
  await toggleParents(page, 'E2');
  await startGame(page, { ownTeam: E2, opponent: 'TSV Musterstadt' });
  await page.clock.runFor(MIN);
  await ownGoal(page);
  await settle(page);
  await expect(line1(page)).toHaveText('Im Spieltag sichtbar: 1:0');
  await expect(page.getByText('Deine Tore erscheinen nicht im Spieltag.')).toHaveCount(0);
  await expect(tickerBand(page)).toHaveCount(0);
});

test('025 US4-S10 "aus" nur für E1: auf Pauls Handy (E2) ändert sich nichts', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  await toggleParents(page, 'E1');
  await p.clock.runFor(4_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  await p.clock.runFor(10_000);
  await ownGoal(p);
  await settle(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 2:0');
  await expect(tickerBand(p)).toHaveCount(0);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`025 US4-S11 Rang 2 auf dem iPhone SE, 200 % (${scheme === 'light' ? 'hell' : 'dunkel'}): Layoutregeln, Symbol und Wort, axe ohne Verstöße`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const links = await parentsTrainer(page, recorded, relay, { plan: true });
    const p = await parentPhone(newDevice, relay, links);
    await p.setViewportSize({ width: 375, height: 667 });
    await p.emulateMedia({ colorScheme: scheme });
    await paulTicks(p);
    await p.clock.runFor(10_000);
    await toggleParents(page, 'E2');
    await p.clock.runFor(4_000);
    await expect(line1(p)).toHaveText('Deine Tore erscheinen nicht im Spieltag.');
    await expect(statusLine(p).locator('svg')).toHaveCount(1);
    await expect(tickerBand(p).locator('svg')).toHaveCount(1);
    expect((await box(statusLine(p))).height).toBeLessThanOrEqual(56);
    expect((await new AxeBuilder({ page: p }).analyze()).violations).toEqual([]);
    for (const zoom of ['100%', '200%']) {
      if (zoom === '200%') await p.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      for (const l of [statusLine(p), tickerBand(p)]) {
        expect(await l.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
        expect(await l.evaluate((el) => getComputedStyle(el).overflowWrap)).not.toBe('anywhere');
      }
      for (const id of ['btn-goal-own', 'btn-goal-opp']) {
        const g = await box(p.getByTestId(id));
        expect(g.height).toBeGreaterThanOrEqual(64);
        expect(g.y + g.height).toBeLessThanOrEqual(667);
      }
      const sw = await p.evaluate(() => (document.scrollingElement as HTMLElement).scrollWidth);
      expect(sw).toBeLessThanOrEqual(375);
    }
  });
}
