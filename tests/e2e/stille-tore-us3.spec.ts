import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import type { FakeRelay } from './relay';
import { MIN, newGame, seedRoster, startGame } from './helpers';
import { createLive, e3Ended, onMatchday, openViewer, sendAs } from './live-helpers';
import {
  E2,
  cardScore,
  line1,
  line2,
  marks,
  ownGoal,
  parentPhone,
  parentsTrainer,
  paulKicksOff,
  paulTicks,
  settle,
  statusLine,
  tickerBand,
} from './stille-tore-helpers';

/**
 * Spec 025 US3 (PR 2): Hallen-Netz weg, ehrlich sagen. "Kein Netz" = das Handy meldet es (`context.setOffline`),
 * "Senden klappt gerade nicht" = Netz da, Dienst antwortet nicht (`relay.fail`). Fiktive Namen: Paul.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

const box = async (l: Locator) => {
  const b = await l.boundingBox();
  if (!b) throw new Error('Element nicht sichtbar');
  return b;
};

const offline = (relay: FakeRelay, p: Page, v: boolean) => relay.setOffline(p.context(), v);
/** Nach dem Tor hat das Meldeband "Rückgängig" 10 Sekunden Vorrang, danach steht das Band (US4-S2). */
const afterUndo = (p: Page) => p.clock.runFor(10_500);

test('025 US3-S1 US3-S2 US3-S3 Kein Netz: Stand im Spieltag, wartende Tore, Band; Rückgängig senkt n', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulKicksOff(p);
  await settle(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 0:0');

  // S1
  await offline(relay, p, true);
  await ownGoal(p);
  await expect(line1(p)).toHaveText('Kein Netz. Im Spieltag steht noch 0:0');
  await expect(line2(p)).toHaveText('1 Tor wartet, geht automatisch raus');
  await expect(statusLine(p)).toHaveClass(/ticker-status--alert/);
  expect(await marks(p)).toEqual(['wartet']);
  // FR-F27 (Design-Check PR #113): kein zusätzliches Band, die Statuszeile trägt die Aussage allein
  await afterUndo(p);
  await expect(tickerBand(p)).toHaveCount(0);
  await expect(p.getByTestId('message-band')).toHaveCount(0);

  // S2
  await ownGoal(p);
  await expect(line2(p)).toHaveText('2 Tore warten, gehen automatisch raus');
  await expect(line1(p)).toHaveText('Kein Netz. Im Spieltag steht noch 0:0');

  // S3: "Rückgängig" senkt n
  await p.getByTestId('btn-undo').click();
  await expect(line2(p)).toHaveText('1 Tor wartet, geht automatisch raus');

  // S2: Band im Plural
  await ownGoal(p);
  await afterUndo(p);
  await expect(line2(p)).toHaveText('2 Tore warten, gehen automatisch raus');
  await expect(tickerBand(p)).toHaveCount(0);

  // S3: alle wartenden Tore zurückgenommen, nichts anderes wartet: wieder der Rang des bestätigten Stands
  for (let i = 0; i < 2; i++) {
    await p.locator('.goal-row:not(.goal-row--removed)').first().click();
    await p.getByTestId('goal-remove').click();
    await p.getByTestId('confirm-yes').click();
  }
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 0:0');
  await expect(tickerBand(p)).toHaveCount(0);
  expect(await marks(p)).toEqual([]);
  await offline(relay, p, false);
});

test('025 US3-S4 Änderung ohne Tor bei n = 0: "Änderungen warten", kein Band', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  await p.clock.runFor(10_000);
  await offline(relay, p, true);
  await p.getByTestId('btn-pause').click();
  await p.getByTestId('confirm-yes').click();
  await expect(line1(p)).toHaveText('Kein Netz. Im Spieltag steht noch 1:0');
  await expect(line2(p)).toHaveText('Änderungen warten, gehen automatisch raus');
  await p.clock.runFor(11_000);
  await expect(tickerBand(p)).toHaveCount(0);
  await offline(relay, p, false);
});

test('025 US3-S5 SC-025-04 Netz zurück: alles geht automatisch raus, Z zeigt 2:0, kein Tor doppelt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  const z = await openViewer(newDevice, relay, links);
  await paulKicksOff(p);
  await settle(p);
  await offline(relay, p, true);
  await ownGoal(p);
  await p.clock.runFor(3_000);
  await ownGoal(p);
  await afterUndo(p);
  await expect(line2(p)).toHaveText('2 Tore warten, gehen automatisch raus');
  await settle(z);
  await expect(cardScore(z)).toHaveText('0:0');
  await offline(relay, p, false);
  await p.clock.runFor(30_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 2:0');
  await expect(tickerBand(p)).toHaveCount(0);
  expect(await marks(p)).toEqual(['sichtbar']);
  await settle(z);
  await expect(cardScore(z)).toHaveText('2:0');
});

test('025 US3-S6 Netz da, Dienst antwortet 30 Sekunden nicht: "Senden klappt gerade nicht", nie "Kein Netz"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulKicksOff(p);
  await settle(p);
  relay.fail = true;
  await ownGoal(p);
  await p.clock.runFor(29_000);
  await expect(line1(p)).toHaveText('Wird gesendet: 1:0');
  await p.clock.runFor(2_000);
  await expect(line1(p)).toHaveText('Senden klappt gerade nicht. Im Spieltag steht noch 0:0');
  await expect(line2(p)).toHaveText('1 Tor wartet, geht automatisch raus');
  await expect(statusLine(p)).toHaveClass(/ticker-status--alert/);
  await expect(tickerBand(p)).toHaveCount(0);
  await expect(p.getByText(/Kein Netz/)).toHaveCount(0);
  relay.fail = false;
  await p.clock.runFor(31_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
});

test('025 US3-S7 Spiel ohne Netz angelegt, nie gesendet: "Kein Netz. Dieses Spiel ist noch nicht im Spieltag"', async ({
  page,
  recorded,
  relay,
}) => {
  await createLive(page, recorded, { teams: ['E1', 'E2'] });
  relay.fail = true;
  await newGame(page, { ownTeam: E2, opponent: 'TSV Musterstadt' });
  await offline(relay, page, true);
  await page.getByTestId('btn-kickoff').click();
  await page.clock.runFor(MIN);
  await ownGoal(page);
  await expect(line1(page)).toHaveText('Kein Netz. Dieses Spiel ist noch nicht im Spieltag');
  await expect(line2(page)).toHaveText('1 Tor wartet, geht automatisch raus');
  await offline(relay, page, false);
});

test('025 US3-S8 kurzer Aussetzer unter 30 Sekunden: kein rotes "Kein Netz", die Zeile steht bei "Wird gesendet"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulKicksOff(p);
  await settle(p);
  relay.fail = true;
  await ownGoal(p);
  // Wiederholungen nach 5, 10, 20 s (Spec 006): Aussetzer von 8 s, danach kommt die nächste Wiederholung durch (vor 30 s)
  await p.clock.runFor(8_000);
  await expect(line1(p)).toHaveText('Wird gesendet: 1:0');
  await expect(statusLine(p)).not.toHaveClass(/ticker-status--alert/);
  relay.fail = false;
  await p.clock.runFor(14_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  await expect(p.getByText(/Kein Netz/)).toHaveCount(0);
});

test('025 US3-S9 Neustart mit wartenden Toren ohne Netz: sofort "Kein Netz …" mit S und n, danach Nachsenden', async ({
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
  await offline(relay, p, true);
  await ownGoal(p);
  await expect(line1(p)).toHaveText('Kein Netz. Im Spieltag steht noch 1:0');
  // Neustart (die Seite selbst lädt vom Handy, der Dienst bleibt unerreichbar), danach wieder ohne Netz
  await p.context().setOffline(false);
  await p.reload();
  // nachgeladene Teile liegen auf dem Handy im Precache; ohne Service Worker im Test erst laden lassen
  await expect(statusLine(p).locator('svg')).toHaveCount(1);
  await p.waitForLoadState('networkidle');
  await offline(relay, p, true);
  await expect(line1(p)).toHaveText('Kein Netz. Im Spieltag steht noch 1:0');
  await expect(line2(p)).toHaveText('1 Tor wartet, geht automatisch raus');
  expect(await marks(p)).toEqual(['wartet']);
  await offline(relay, p, false);
  await p.clock.runFor(30_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 2:0');
  await settle(z);
  await expect(cardScore(z)).toHaveText('2:0');
});

test('025 US3-S10 Trainer-Handy ohne Netz: dieselben Texte, kein "Wartet auf Netz"', async ({
  page,
  recorded,
  relay,
}) => {
  void relay;
  await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await startGame(page, { ownTeam: E2, opponent: 'TSV Musterstadt' });
  await settle(page);
  await expect(line1(page)).toHaveText('Im Spieltag sichtbar: 0:0');
  await offline(relay, page, true);
  await page.clock.runFor(MIN);
  await ownGoal(page);
  await expect(line1(page)).toHaveText('Kein Netz. Im Spieltag steht noch 0:0');
  await expect(line2(page)).toHaveText('1 Tor wartet, geht automatisch raus');
  await afterUndo(page);
  await expect(tickerBand(page)).toHaveCount(0);
  await expect(page.getByText('Wartet auf Netz')).toHaveCount(0);
  await offline(relay, page, false);
});

test('025 US3-S11 ohne Netz bleibt jeder Tor-Tipp sofort möglich, nichts verdeckt oder fragt nach', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulKicksOff(p);
  await offline(relay, p, true);
  await ownGoal(p);
  await p.getByTestId('btn-goal-opp').click();
  await afterUndo(p);
  await p.getByTestId('btn-goal-opp').click();
  await expect(p.getByTestId('score')).toContainText('1 : 2');
  await expect(p.getByTestId('confirm-dialog')).toHaveCount(0);
  // Statuszeile und Meldeband liegen nicht über den Tor-Flächen
  const goal = await box(p.getByTestId('btn-goal-opp'));
  for (const l of [statusLine(p), p.getByTestId('undo-bar')]) {
    const b = await box(l);
    expect(b.y + b.height).toBeLessThanOrEqual(goal.y + 1);
  }
  await offline(relay, p, false);
});

test('025 US3-S12 iPhone SE und 200 %: einzeilige Statuszeile "· 1 Tor wartet", Tor-Flächen ganz im Bild, Umbruch zwischen Wörtern', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await p.setViewportSize({ width: 375, height: 667 });
  await paulKicksOff(p);
  await offline(relay, p, true);
  await ownGoal(p);
  await afterUndo(p);
  // FR-F27: bei geringer Höhe Zeile 1 und kurzer Zusatz statt Zeile 2
  await expect(line1(p)).toHaveText('Kein Netz. Im Spieltag steht noch 0:0');
  await expect(p.getByTestId('ticker-status-short')).toBeVisible();
  await expect(p.getByTestId('ticker-status-short')).toHaveText('· 1 Tor wartet');
  await expect(line2(p)).toBeHidden();
  for (const zoom of ['100%', '200%']) {
    if (zoom === '200%') await p.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const s = statusLine(p);
    expect(await s.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect(await s.evaluate((el) => getComputedStyle(el).overflowWrap)).not.toBe('anywhere');
    const sb = await box(s);
    for (const id of ['btn-goal-own', 'btn-goal-opp']) {
      const g = await box(p.getByTestId(id));
      expect(g.height).toBeGreaterThanOrEqual(64);
      expect(g.y + g.height).toBeLessThanOrEqual(667);
      expect(sb.y + sb.height).toBeLessThanOrEqual(g.y + 1);
    }
    const sw = await p.evaluate(() => (document.scrollingElement as HTMLElement).scrollWidth);
    expect(sw).toBeLessThanOrEqual(375);
  }
  await offline(relay, p, false);
});

test('025 US3-S12 FR-F37 iPhone SE 375 × 667 mit Statuszeile, Zeile "andere Spiele" und Ereignis-Zeile: beide Tor-Knöpfe ganz im Bild, ohne Scrollen', async ({
  page,
  recorded,
  relay,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'] });
  onMatchday(relay);
  await seedRoster(page, '7 Max\n9 Ben\n10 Tom\n5 Moritz');
  await page.goto('./#/einstellungen');
  for (const k of ['cards', 'subs', 'marks']) {
    await page.getByTestId(`feature-${k}`).click();
    await expect(page.getByTestId(`feature-${k}`)).toHaveAttribute('aria-checked', 'true');
  }
  await startGame(page, { ownTeam: 'Sportvg Feuerbach E1', opponent: 'TSV Musterstadt' });
  await sendAs(relay, links.trainer, e3Ended());
  await expect(page.getByTestId('live-other-E3')).toBeVisible();
  await expect(page.getByTestId('event-row')).toBeVisible();
  await settle(page);
  await expect(statusLine(page)).toBeVisible();
  const scroll = await page.evaluate(() => {
    const g = document.querySelector('.game') as HTMLElement;
    const d = document.scrollingElement as HTMLElement;
    return { game: g.scrollHeight - g.clientHeight, doc: d.scrollHeight - window.innerHeight };
  });
  expect(scroll.game).toBeLessThanOrEqual(0);
  expect(scroll.doc).toBeLessThanOrEqual(0);
  const nav = await box(page.getByTestId('nav'));
  for (const id of ['btn-goal-own', 'btn-goal-opp']) {
    const g = await box(page.getByTestId(id));
    expect(g.height).toBeGreaterThanOrEqual(64);
    expect(g.y).toBeGreaterThanOrEqual(0);
    expect(g.y + g.height).toBeLessThanOrEqual(nav.y + 0.5);
  }
});
