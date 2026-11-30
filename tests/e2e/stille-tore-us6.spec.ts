import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { MIN, forward, startGame } from './helpers';
import { MATCHDAY, createLive, later, latestState, liveSnap, pasteLink, sendAs } from './live-helpers';
import { addGame, openPlan, row, setupPlan, sync } from './plan-helpers';
import type { FakeRelay } from './relay';
import { E2, paulTicks, parentPhone, parentsTrainer, settle, openTakeover } from './stille-tore-helpers';

/**
 * Spec 025 US6 (Sofort-Fix, PR 1): Die Rückfrage "übernehmen" nennt den Namen, Wortlaut je Kontext nach FR-F35 (seit Spec 028 steht die Rückfrage des Starts auf der Spielseite "Zuschauen").
 * Trainer-Handy T ist der Organisator (Seite `page`). Fiktive Namen: Paul, Anna, Trainer Jonas.
 */

test.use({ serviceWorkers: 'block' });

type State = Record<string, unknown> & { gameId?: string; h?: number; goals?: unknown[] };

/** S10 (SC-025-07): kein "Das andere Handy" und keine Fürwörter "er" oder "sie" für Menschen. */
async function neutral(l: Locator): Promise<void> {
  const text = await l.innerText();
  expect(text).not.toContain('Das andere Handy');
  expect(text).not.toMatch(/\b(er|sie)\b/i);
}

/** Schließt das Blatt des Spielplans, falls es noch offen ist. */
async function closePlanSheet(p: Page): Promise<void> {
  const sheet = p.getByTestId('plan-sheet');
  if (await sheet.isVisible()) await sheet.getByRole('button', { name: 'Schließen' }).click();
  await expect(sheet).toBeHidden();
}

/** Setzt den Namen des Trainers in den Einstellungen und lädt neu (der Sender übernimmt ihn beim Start). */
async function nameTrainer(p: Page, name: string): Promise<void> {
  await p.goto('./#/einstellungen');
  const input = p.getByTestId('settings-trainer-name');
  await input.fill(name);
  await input.blur();
  await p.reload();
  await expect(input).toHaveValue(name);
}

/** Trainer-Handy `a` überträgt E2 gegen TSV Musterstadt, 1:0 nach 3 Minuten. */
async function transmitsE2(a: Page, relay: FakeRelay, viewer: string): Promise<string> {
  await startGame(a, { ownTeam: E2, opponent: 'TSV Musterstadt' });
  await forward(a, 3 * MIN);
  await a.getByTestId('btn-goal-own').click();
  await settle(a);
  await expect.poll(async () => ((await latestState(relay, viewer)) as State | undefined)?.goals?.length).toBe(1);
  return (await latestState(relay, viewer))?.gameId as string;
}

/** Zweites Trainer-Handy mit dem Trainer-Link, Uhr auf dem Spieltag. */
async function secondTrainer(newDevice: () => Promise<Page>, trainerLink: string): Promise<Page> {
  const b = await newDevice();
  await b.clock.setSystemTime(MATCHDAY);
  await pasteLink(b, trainerLink);
  return b;
}

test('025 US6-S1 US6-S8 US6-S10 Paul tickert E2: die Start-Rückfrage nennt Paul; danach nennt Paul den Namen des Trainers', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  test.slow();
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  await nameTrainer(page, 'Jonas');
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  await settle(page);

  await page.goto('./');
  await page.clock.runFor(3_000);
  // Spec 028: statt "E2 übernehmen" auf dem Start: "Zuschauen", "…", "Spiel übernehmen" (FR-C07)
  await page.getByTestId('start-zuschauen').click();
  await page.getByTestId('spielmenue').click();
  await page.getByTestId('spielmenue-uebernehmen').click();
  const dialog = page.getByTestId('watch-take-dialog');
  await expect(dialog).toContainText('E2 gegen TSV Musterstadt übernehmen?');
  await expect(dialog).toContainText('Ab dann sendet nur noch dieses Handy. Paul erfasst nur noch für sich.');
  await expect(dialog.locator('.ticker-tag')).toHaveText('Paul');
  await neutral(dialog);
  await page.getByTestId('watch-take-yes').click();

  // S8: auf dem abgelösten Handy steht, wer übernommen hat (Trainer mit hinterlegtem Namen)
  await expect(page.getByTestId('btn-goal-own')).toBeVisible();
  await page.getByTestId('btn-goal-own').click();
  await settle(page);
  await settle(p);
  await expect(p.getByTestId('live-handed-over')).toHaveText(
    'Trainer Jonas tickert jetzt E2. Hier wird nur noch lokal erfasst.',
  );
  await neutral(p.getByTestId('live-handed-over'));
});

test('025 US6-S2 ein Trainer mit hinterlegtem Namen tickert: "Trainer Jonas erfasst nur noch für sich."', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  const b = await secondTrainer(newDevice, links.trainer);
  await nameTrainer(b, 'Jonas');
  await transmitsE2(b, relay, links.viewer);

  await page.goto('./');
  await page.clock.runFor(3_000);
  await page.getByTestId('start-zuschauen').click();
  await page.getByTestId('spielmenue').click();
  await page.getByTestId('spielmenue-uebernehmen').click();
  const dialog = page.getByTestId('watch-take-dialog');
  await expect(dialog).toContainText('Trainer Jonas erfasst nur noch für sich.');
  await expect(dialog.locator('.ticker-tag')).toHaveText('Trainer Jonas');
  await neutral(dialog);
});

test('025 US6-S3 der Stand nennt keinen Tickernden: "Ein anderes Handy erfasst nur noch für sich."', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  const now = (): number => Date.now() + relay.offsetMs;
  await sendAs(relay, links.trainer, liveSnap({ team: 'E2', now: now(), minutes: 45, clock: [['kickoff', 5, 1]] }));
  const b = await newDevice();
  await pasteLink(b, links.trainer);
  await b.goto('./');
  await b.getByTestId('start-zuschauen').click();
  await b.getByTestId('spielmenue').click();
  await b.getByTestId('spielmenue-uebernehmen').click();
  const dialog = b.getByTestId('watch-take-dialog');
  await expect(dialog).toContainText(
    'Ab dann sendet nur noch dieses Handy. Ein anderes Handy erfasst nur noch für sich.',
  );
  await expect(dialog.locator('.ticker-tag')).toHaveCount(0);
  await neutral(dialog);
});

test('025 US6-S6 "Neues Spiel" für E2, während ein Trainer Jonas tickert: der Text nennt den Namen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  await nameTrainer(page, 'Jonas');
  await transmitsE2(page, relay, links.viewer);
  const b = await secondTrainer(newDevice, links.trainer);
  await b.goto('./#/neu');
  await b.getByTestId('team-chips').getByRole('button', { name: 'E2', exact: true }).click();
  await b.getByTestId('input-opponent').fill('TSV Musterstadt');
  await b.getByTestId('btn-create').click();
  const dialog = b.getByTestId('takeover-dialog');
  await expect(dialog).toContainText('E2 läuft schon live');
  await expect(dialog).toContainText(
    'Trainer Jonas tickert bereits das Spiel der E2: Feuerbach E2 1:0 TSV Musterstadt',
  );
  await expect(dialog).toContainText('Karten, Wechsel und Lesezeichen bleiben bei Trainer Jonas.');
  await expect(dialog.locator('.ticker-tag').first()).toHaveText('Trainer Jonas');
  await neutral(dialog);
});

test('025 US6-S6 ohne bekannten Namen: "Ein anderes Handy überträgt bereits das Spiel der E2: …"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  const now = (): number => Date.now() + relay.offsetMs;
  await sendAs(relay, links.trainer, liveSnap({ team: 'E2', now: now(), minutes: 45, clock: [['kickoff', 5, 1]] }));
  const b = await newDevice();
  await pasteLink(b, links.trainer);
  await b.goto('./#/neu');
  await b.getByTestId('team-chips').getByRole('button', { name: 'E2', exact: true }).click();
  await b.getByTestId('input-opponent').fill('TSV Musterstadt');
  await b.getByTestId('btn-create').click();
  const dialog = b.getByTestId('takeover-dialog');
  await expect(dialog).toContainText('Ein anderes Handy überträgt bereits das Spiel der E2:');
  await expect(dialog).toContainText('Karten, Wechsel und Lesezeichen bleiben auf dem anderen Handy.');
  await neutral(dialog);
});

test('025 US6-S7 Vormerkung im Spielplan: "<Name> sieht danach, dass du tickerst.", ohne Namen "Ein anderes Handy …"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  const b = await secondTrainer(newDevice, links.trainer);
  await openPlan(page);
  await addGame(page, { team: 'E1', date: '2026-11-14', time: '12:00', opponent: 'TSV Musterstadt' });
  await addGame(page, { team: 'E2', date: '2026-11-14', time: '12:00', opponent: 'SV Beispielhausen', away: true });
  // A merkt das E1-Spiel mit Namen vor, B das E2-Spiel ohne Namen
  await row(page, 'TSV Musterstadt').click();
  await page.getByTestId('plan-claim').click();
  await page.getByTestId('claim-name').fill('Jonas');
  await page.getByTestId('claim-yes').click();
  await expect(page.getByTestId('plan-msg')).toHaveText('Vorgemerkt. Die anderen Trainer sehen es.');
  await closePlanSheet(page);
  await openPlan(b);
  await row(b, 'SV Beispielhausen').click();
  await b.getByTestId('plan-claim').click();
  await b.getByTestId('claim-name').fill('');
  await b.getByTestId('claim-yes').click();
  await expect(b.getByTestId('plan-msg')).toHaveText('Vorgemerkt. Die anderen Trainer sehen es.');
  await closePlanSheet(b);

  // B übernimmt das Spiel von Jonas
  await expect
    .poll(async () => {
      await sync(b);
      return (await row(b, 'TSV Musterstadt').allInnerTexts()).join(' ');
    })
    .toContain('Tickert: Jonas');
  await row(b, 'TSV Musterstadt').click();
  await b.getByTestId('plan-claim').click();
  await expect(b.getByTestId('claim-dialog')).toContainText('Jonas tickert dieses Spiel. Trotzdem übernehmen?');
  await expect(b.getByTestId('claim-dialog')).toContainText('Jonas sieht danach, dass du tickerst.');
  await neutral(b.getByTestId('claim-dialog'));
  await b.getByTestId('claim-no').click();
  await closePlanSheet(b);

  // A übernimmt das Spiel ohne Namen
  await expect
    .poll(async () => {
      await sync(page);
      return (await row(page, 'SV Beispielhausen').allInnerTexts()).join(' ');
    })
    .toContain('Tickert: vergeben');
  await closePlanSheet(page);
  await row(page, 'SV Beispielhausen').click();
  await page.getByTestId('plan-claim').click();
  await expect(page.getByTestId('claim-dialog')).toContainText('Ein anderes Handy sieht danach, dass du tickerst.');
  await expect(page.getByTestId('claim-dialog')).not.toContainText('Das andere Handy');
  await neutral(page.getByTestId('claim-dialog'));
});

test('025 FR-F35 Zeile 2 026 US2-S12 US2-S15 Spielmenü: "Paul tickert bereits (…). Übernehmen?" und "Bei Paul steht danach …"', async ({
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
  const sheet = a.getByTestId('ticker-takeover');
  await expect(sheet).toContainText('Paul tickert bereits (1:0');
  await expect(sheet).toContainText('Bei Paul steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.');
  await expect(sheet.locator('.ticker-tag').first()).toHaveText('Paul');
  await neutral(sheet);
  // nach 5 Minuten ohne Meldung
  await a.getByTestId('ticker-takeover-no').click();
  await later(a, relay, 7 * MIN);
  await a.getByTestId('spielmenue').click();
  await a.getByTestId('spielmenue-uebernehmen').click();
  await expect(sheet).toContainText(/Von Paul kommt seit \d+ Min nichts\. Übernehmen\?/);
  // Spec 027 FR-T09: abgebrochen, also kein gemerkter Name; die Rückfrage fragt ihn wieder mit ab
  await a.getByTestId('ticker-takeover-name').fill('Anna');
  await expect(sheet).toContainText('Bei Paul steht danach „Anna tickert jetzt E2“');
  await neutral(sheet);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`025 US6-S11 iPhone SE und 200 % (${scheme === 'light' ? 'hell' : 'dunkel'}): Hauptknopf der Rückfrage erreichbar, Name bricht nicht mitten im Wort`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const links = await setupPlan(page, recorded, relay);
    const b = await secondTrainer(newDevice, links.trainer);
    await nameTrainer(b, 'Jonas');
    await transmitsE2(b, relay, links.viewer);
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('./');
    await page.clock.runFor(3_000);
    await page.getByTestId('start-zuschauen').click();
    await page.getByTestId('spielmenue').click();
    await page.getByTestId('spielmenue-uebernehmen').click();
    const dialog = page.getByTestId('watch-take-dialog');
    await expect(dialog).toContainText('Trainer Jonas erfasst nur noch für sich.');
    const yes = page.getByTestId('watch-take-yes');
    const inView = async (): Promise<void> => {
      await yes.scrollIntoViewIfNeeded();
      const bb = await yes.boundingBox();
      expect(bb).not.toBeNull();
      expect((bb?.y ?? 0) + (bb?.height ?? 0)).toBeLessThanOrEqual(667);
      expect(bb?.height ?? 0).toBeGreaterThanOrEqual(64);
    };
    await inView();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    // der Name steht nie getrennt: der Hervorhebungsteil bricht höchstens zwischen "Trainer" und "Jonas"
    const tag = dialog.locator('.ticker-tag');
    expect(await tag.evaluate((el) => getComputedStyle(el).overflowWrap)).not.toBe('anywhere');
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await inView();
    const sw = await page.evaluate(() => {
      const el = document.scrollingElement as HTMLElement;
      return { sw: el.scrollWidth, iw: window.innerWidth };
    });
    expect(sw.sw).toBeLessThanOrEqual(sw.iw);
  });
}

test('025 FR-F35 Zeile 2 und 3 028 US3-S5 Spielmenü statt Karte (026 FR-W34): ein Trainer mit Namen übernimmt von Paul, bei Paul steht "Trainer Jonas tickert jetzt"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  test.slow();
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  await nameTrainer(page, 'Jonas');
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  await settle(page);
  // 028 US3-S5: der Zweitknopf auf der Karte entfällt; der Weg ist "Alle Tore", "…", "Spiel übernehmen".
  await page.goto('./#/live-spieltag/dashboard');
  await page.clock.runFor(3_000);
  await page.locator('[data-testid="tafel"][data-team="E2"]').getByTestId('alle-tore').click();
  await page.getByRole('button', { name: 'Spielmenü' }).click();
  // Die Karte (Zeile 2, "… tickert jetzt E2") gibt es nicht mehr; das Menü nennt den Satz nach Zeile 3.
  await expect(page.getByTestId('spielmenue-uebernehmen-detail')).toContainText(
    'Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr.',
  );
});
