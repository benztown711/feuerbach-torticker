import { expect, test } from './fixtures';
import { asPath, liveSnap, openTrainerSection, openViewer, sendAs, sendPlan } from './live-helpers';
import {
  inView,
  noHorizontalScroll,
  parentTrainer,
  planGame,
  settle,
  spieltag,
  zoom200,
} from './spieltag-helpers';
import {
  bg,
  expectTouchTarget,
  fg,
  noMidWordBreak,
  now,
  openFreeGame,
  seite,
  sheet,
  tokenColor,
} from './tickern-helpers';

/**
 * Spec 027 US1: Freie Spielseite "Noch niemand tickert" mit Hauptknopf "Ich tickere dieses Spiel" (FR-T01 bis
 * FR-T06). Uhr der Geräte Sa 07.11.2026, 10:41; Planspiel E1 gegen FV Zuffenhausen. Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

const TEXT = 'Bist du in der Halle? Dann trag die Tore ein. Alle mit dem Link sehen sie im Spieltag.';
const NO_NET = 'Kein Netz. Zum Starten braucht die App kurz Netz, damit nicht zwei Handys dasselbe Spiel tickern.';

test('027 US1-S1 US1-S3 US1-S4 US1-S5 freie Spielseite, Ticker-Knopf, Blatt und fremder Start', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const v = await openViewer(newDevice, relay, links);
  await settle(v);

  // S3: Ticker-Knopf öffnet die Spielseite (nicht das Blatt); der Zurück-Pfeil führt zum Spieltag
  await openFreeGame(v, 'p1');
  await expect(v).toHaveURL(/\/tore\/E1\/p1$/);
  await expect(sheet(v)).toHaveCount(0);
  await v.getByTestId('spielseite-zurueck').click();
  await expect(spieltag(v)).toBeVisible();
  await openFreeGame(v, 'p1');
  await v.goBack();
  await expect(spieltag(v)).toBeVisible();
  await openFreeGame(v, 'p1');

  // S1: Tafel nach 026 FR-W17, Block und Hauptknopf rot-tief mit on-rot, volle Breite, mindestens 64 pt
  const t = seite(v).getByTestId('tafel');
  await expect(t).toContainText('Feuerbach E1');
  await expect(t).toContainText('FV Zuffenhausen');
  await expect(t.getByTestId('tafel-marke')).toHaveText('Beginnt 10:51 · in 10 Min');
  await expect(t.getByTestId('tafel-stand')).toHaveText('–:–');
  const block = v.getByTestId('free-game');
  await expect(block.getByRole('heading')).toHaveText('Noch niemand tickert');
  await expect(v.getByTestId('free-game-text')).toHaveText(TEXT);
  const btn = v.getByTestId('free-game-tick');
  await expect(btn).toHaveText('Ich tickere dieses Spiel');
  await expectTouchTarget(btn);
  expect(await bg(btn)).toBe(await tokenColor(v, 'rot-tief'));
  expect(await fg(btn)).toBe(await tokenColor(v, 'on-rot'));
  const width = v.viewportSize()?.width ?? 0;
  expect((await btn.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(width - 32);
  // am unteren Rand
  const box = await btn.boundingBox();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeGreaterThan((v.viewportSize()?.height ?? 0) - 64);

  // S4: Blatt über der Spielseite, die Spielseite bleibt dahinter (mit Abdunkler)
  await btn.click();
  await expect(sheet(v)).toBeVisible();
  await expect(v.getByTestId('ticker-start-backdrop')).toBeVisible();
  await expect(seite(v)).toBeVisible();
  await v.getByTestId('ticker-cancel').click();
  await expect(sheet(v)).toHaveCount(0);

  // S5: ein anderes Handy beginnt: Block und Hauptknopf weichen der Tickerzeile
  await sendAs(relay, links.trainer, {
    ...liveSnap({ team: 'E1', now: now(relay), gameId: 'p1', createdAgo: 0 }),
    by: 'Anna',
  });
  await settle(v);
  await expect(v.getByTestId('free-game')).toHaveCount(0);
  await expect(v.getByTestId('free-game-tick')).toHaveCount(0);
  await expect(seite(v).getByTestId('tafel-zeile')).toHaveText('Anna tickert');
});

test('027 US1-S2 US1-S8 Anstoß vorbei: "Begann"; nicht heute oder beendet: weder Block noch Knopf', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'p1', team: 'E1', time: '10:30' }),
    planGame({ id: 'p2', team: 'E2', date: '2026-11-08', time: '10:30' }),
    planGame({ id: 'p3', team: 'E2', time: '09:00', opp: 'SKV Rutesheim', s: [2, 1] }),
  ]);
  const v = await openViewer(newDevice, relay, links);
  await settle(v);

  // S2
  await openFreeGame(v, 'p1');
  await expect(seite(v).getByTestId('tafel-marke')).toHaveText('Begann 10:30');
  await expect(v.getByTestId('free-game-text')).toHaveText(TEXT);
  await expect(v.getByTestId('free-game-tick')).toBeVisible();

  // S8: morgen und mit eingetragenem Ergebnis
  for (const id of ['p2', 'p3']) {
    await v.goto(`${asPath(links.viewer)}/tore/E2/${id}`);
    await expect(seite(v)).toBeVisible();
    await expect(seite(v).getByTestId('tafel')).toBeVisible();
    await expect(v.getByTestId('free-game')).toHaveCount(0);
    await expect(v.getByTestId('free-game-tick')).toHaveCount(0);
  }
});

test('027 US1-S6 US1-S7 Eltern-Tickern aus bzw. kein Netz: Hinweis statt Hauptknopf', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const v = await openViewer(newDevice, relay, links);
  await settle(v);
  await openFreeGame(v, 'p1');
  await expect(v.getByTestId('free-game-tick')).toBeVisible();

  // S7: kein Netz
  relay.fail = true;
  await expect(v.getByTestId('free-game-text')).toHaveText(NO_NET);
  await expect(v.getByTestId('free-game')).toContainText('Noch niemand tickert');
  await expect(v.getByTestId('free-game-tick')).toHaveCount(0);
  relay.fail = false;
  await settle(v);
  await expect(v.getByTestId('free-game-tick')).toBeVisible();

  // S6: die Trainer schalten Eltern-Tickern für E1 aus
  await page.goto('./#/live-spieltag');
  await openTrainerSection(page);
  await page.getByTestId('parent-allow-E1').click();
  await expect(page.getByTestId('parent-allow-E1')).toHaveAttribute('aria-checked', 'false');
  await settle(page);
  await settle(v);
  await expect(v.getByTestId('free-game-text')).toHaveText('Eltern-Tickern für E1 ist aus. Sprich einen Trainer an.');
  await expect(v.getByTestId('free-game-tick')).toHaveCount(0);
});

test('027 US1-S9 200 % Schrift auf dem iPhone SE: Hauptknopf bleibt unten, kein Wort bricht', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const v = await openViewer(newDevice, relay, links);
  await settle(v);
  await openFreeGame(v, 'p1');
  await zoom200(v);
  const btn = v.getByTestId('free-game-tick');
  expect(await inView(v, btn)).toBe(true);
  await v.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await inView(v, btn)).toBe(true);
  await noHorizontalScroll(v);
  await noMidWordBreak(v.locator('.free-game__title, .free-game__text, .free-game__tick'));
  expect((await btn.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(64);
});
