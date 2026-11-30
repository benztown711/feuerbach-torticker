import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { MIN } from './helpers';
import { openViewer, sendAs, sendPlan } from './live-helpers';
import { e2Running, height, planGame, spieltag, tafel, zeile, zoom200 } from './spieltag-helpers';
import { finish, gameIdOf, ownGoal, parentPhone, parentsTrainer, paulKicksOff } from './stille-tore-helpers';
import {
  bg,
  expectTouchTarget,
  localGames,
  noMidWordBreak,
  now,
  rememberName,
  settle,
  startAsParent,
  statesOf,
  tickerTrainer,
  tokenColor,
} from './tickern-helpers';

/**
 * Spec 027 US4: Zurück-Pfeil "‹ Spieltag" im Spielbildschirm der Eltern und "Dein Spiel" ganz oben im Spieltag
 * (FR-T30 bis FR-T37, SC-027-05, SC-027-06, SC-027-08). Uhr der Geräte Sa 07.11.2026, 10:41. Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

const own = (p: Page): Locator => p.getByTestId('own-games');
const ownTafel = (p: Page, id: string): Locator => p.getByTestId(`own-game-${id}`).getByTestId('tafel');
const resume = (p: Page, id: string): Locator => p.getByTestId(`own-game-resume-${id}`);
const back = (p: Page): Locator => p.getByTestId('parent-back');

test('027 US4-S1 US4-S2 US4-S3 US4-S4 SC-027-08 FR-T36 zurück zum Spieltag und mit "Weiter tickern" wieder ins Spiel', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  // Ein anderes Spiel läuft (E1), damit "Jetzt" nicht leer ist.
  await sendAs(relay, links.trainer, {
    ...e2Running(now(relay), { by: 'Anna' }),
    team: 'E1',
    gameId: 'spiel-e1',
    own: 'Feuerbach E1',
  });
  const p = await parentPhone(newDevice, relay, links);
  await paulKicksOff(p);
  await ownGoal(p);
  await settle(p);
  const id = gameIdOf(p);

  // S1, FR-T36: Zurück-Pfeil oben links mit dem Wort "Spieltag", 64 × 64 pt, kein "Zum Spieltag" mehr im Kopf
  const arrow = back(p);
  await expect(arrow).toHaveText('‹Spieltag');
  await expect(arrow).toHaveAccessibleName('Zurück zum Spieltag');
  await expectTouchTarget(arrow);
  const box = await arrow.boundingBox();
  expect(box?.x ?? 99).toBeLessThan(16);
  expect(box?.y ?? 99).toBeLessThan(16);
  await expect(p.locator('.game__header').getByText('Zum Spieltag')).toHaveCount(0);
  await expectTouchTarget(p.getByRole('button', { name: 'Weitere Aktionen' }));
  const score = (await p.getByTestId('score').textContent()) ?? '';

  // Die Zurück-Geste führt zum Spieltag (das Spiel kam über "Los geht’s" an die Stelle der Spielseite)
  await p.goBack();
  await expect(spieltag(p)).toBeVisible();
  await expect(p).toHaveURL(/#\/live\/[A-Za-z0-9_-]+$/);

  // S2: "Dein Spiel" als erster Abschnitt über "Jetzt", gerahmte Tafel, Marke "Du tickerst", nur "Weiter tickern"
  await expect(own(p).getByRole('heading')).toHaveText('Dein Spiel');
  const order = await p
    .locator('[data-testid="own-games"], [data-testid="abschnitt-jetzt"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  expect(order).toEqual(['own-games', 'abschnitt-jetzt']);
  const t = ownTafel(p, id);
  await expect(t.getByTestId('tafel-marke')).toHaveText('Du tickerst');
  await expect(t.getByTestId('tafel-phase')).toHaveText(/^1\. Halbzeit · \d+'$/);
  await expect(t.getByTestId('tafel-heim')).toContainText('E2');
  await expect(t.getByTestId('tafel-gast')).toHaveText('TSV Musterstadt');
  await expect(t.getByTestId('tafel-stand')).toHaveText('1:0');
  await expect(t.getByTestId('tafel-zuletzt')).toHaveCount(0);
  await expect(t.getByTestId('alle-tore')).toHaveCount(0);
  await expect(t.getByRole('button')).toHaveCount(1);
  expect(await t.evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('3px');
  expect(await t.evaluate((e) => getComputedStyle(e).borderTopColor)).toBe(await tokenColor(p, 'rot-tief'));
  const weiter = resume(p, id);
  await expect(weiter).toHaveText('Weiter tickern');
  await expect(weiter).toHaveClass(/tafel__foot--primary/);
  expect(await bg(weiter)).toBe(await tokenColor(p, 'rot-tief'));
  await expectTouchTarget(weiter);

  // S3: nicht zusätzlich unter "Jetzt" oder "Gleich"; der Filter auf E1 blendet "Dein Spiel" nicht aus
  await expect(p.getByTestId('abschnitt-jetzt').locator(`[data-game="${id}"]`)).toHaveCount(0);
  await expect(tafel(p, 'E1')).toHaveCount(1);
  await expect(zeile(p, 'E2')).toHaveCount(0);
  await p.getByTestId('filter-E1').click();
  await expect(own(p)).toBeVisible();
  await expect(ownTafel(p, id)).toBeVisible();
  await p.getByTestId('filter-all').click();

  // S1: Das Spiel läuft lokal weiter und sendet weiter, auch während der Spieltag offen ist
  const phase = (await t.getByTestId('tafel-phase').textContent()) ?? '';
  const sent = (await statesOf(relay, links.viewer)).filter((s) => s.gameId === id).length;
  await p.clock.runFor(4 * MIN);
  await expect(t.getByTestId('tafel-phase')).not.toHaveText(phase);
  expect((await statesOf(relay, links.viewer)).filter((s) => s.gameId === id).length).toBeGreaterThan(sent);

  // S4, SC-027-08: "Weiter tickern" ohne Rückfrage; Uhr weitergelaufen, Stand und Tore unverändert (2 Tipps)
  await weiter.click();
  await expect(p).toHaveURL(new RegExp(`/spiel/${id}$`));
  await expect(p.getByTestId('score')).toHaveText(score);
  await expect(p.getByTestId('btn-goal-own')).toBeVisible();
  await expect(p.getByTestId('ticker-start')).toHaveCount(0);
  await expect(p.getByTestId('ticker-takeover')).toHaveCount(0);

  // S1: ein Tipp auf den Pfeil führt zum Spieltag, die Zurück-Taste aus dem Spiel ebenso
  await back(p).click();
  await expect(spieltag(p)).toBeVisible();
  await resume(p, id).click();
  await expect(p.getByTestId('btn-goal-own')).toBeVisible();
  await p.goBack();
  await expect(spieltag(p)).toBeVisible();
  await expect(ownTafel(p, id).getByTestId('tafel-stand')).toHaveText('1:0');
});

test('027 US4-S5 US4-S10 US4-S9 SC-027-06 FR-T35 vor dem Anpfiff nach 026 FR-W17; zwei Spiele kompakt, laufendes zuerst; 200 %', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'p1', team: 'E1', time: '10:51' }),
    planGame({ id: 'p2', team: 'E2', time: '11:05', opp: 'SV Beispielstadt' }),
  ]);
  const p = await openViewer(newDevice, relay, links);
  await settle(p);

  // S5: angelegt, nicht angepfiffen: "Beginnt …", "–:–", die Marke bleibt "Du tickerst"; nicht unter "Gleich"
  await startAsParent(p, 'p1', 'Paul');
  await back(p).click();
  const first = ownTafel(p, 'p1');
  await expect(first.getByTestId('tafel-marke')).toHaveText('Du tickerst');
  await expect(first.getByTestId('tafel-phase')).toHaveText(/^Beginnt 10:51 · in \d+ Min$/);
  await expect(first.getByTestId('tafel-stand')).toHaveText('–:–');
  await expect(first).not.toHaveAttribute('data-compact', '1');
  await expect(zeile(p, 'E1')).toHaveCount(0);
  await expect(p.getByTestId('tick-p1')).toHaveCount(0);

  // S10, FR-T35: E1 angepfiffen, dann ein zweites Spiel (E2, noch nicht angepfiffen): beide unter "Dein Spiel",
  // das laufende zuerst, obwohl das andere neuer ist; kompakt, je "Weiter tickern"
  await resume(p, 'p1').click();
  await p.getByTestId('btn-kickoff').click();
  await p.clock.runFor(MIN);
  await back(p).click();
  await startAsParent(p, 'p2', null);
  await back(p).click();
  await expect(own(p).getByTestId('tafel')).toHaveCount(2);
  const ids = await own(p)
    .getByTestId('tafel')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-game')));
  expect(ids).toEqual(['p1', 'p2']);
  for (const id of ['p1', 'p2']) {
    await expect(ownTafel(p, id)).toHaveAttribute('data-compact', '1');
    await expect(resume(p, id)).toHaveText('Weiter tickern');
    await expectTouchTarget(resume(p, id));
  }
  await expect(own(p).getByRole('heading')).toHaveCount(1);

  // S9, SC-027-06: große Schrift: Tafel gestapelt, Hauptknopf voll sichtbar, kein Wort mitten im Wort gebrochen
  await zoom200(p);
  const t = ownTafel(p, 'p2');
  const top = async (testId: string) => (await t.getByTestId(testId).boundingBox())?.y ?? -1;
  expect(await top('tafel-stand')).toBeGreaterThan(await top('tafel-heim'));
  expect(await top('tafel-gast')).toBeGreaterThan(await top('tafel-stand'));
  await resume(p, 'p2').scrollIntoViewIfNeeded();
  await expect(resume(p, 'p2')).toBeInViewport({ ratio: 1 });
  expect(await height(resume(p, 'p2'))).toBeGreaterThanOrEqual(64);
  await noMidWordBreak(own(p));
});

test('027 US4-S6 FR-T33 kein Netz: lokaler Stand mit der Zeile aus 025, "Weiter tickern" geht ohne Netz', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulKicksOff(p);
  await settle(p);
  const id = gameIdOf(p);
  await relay.setOffline(p.context(), true);
  await ownGoal(p);
  await back(p).click();

  const t = ownTafel(p, id);
  await expect(t.getByTestId('tafel-stand')).toHaveText('1:0');
  const line = t.getByTestId('tafel-zeile');
  await expect(line).toHaveText('Kein Netz. Im Spieltag steht noch 0:0');
  await expect(line).toHaveClass(/tafel__line--alert/);
  expect(await bg(line)).toBe(await tokenColor(p, 'rot-hell'));

  await resume(p, id).click();
  await expect(p).toHaveURL(new RegExp(`/spiel/${id}$`));
  await expect(p.getByTestId('btn-goal-own')).toBeVisible();

  // Wieder Netz: der Stand geht raus, die Zeile entfällt
  await relay.setOffline(p.context(), false);
  await settle(p);
  await back(p).click();
  await settle(p);
  await expect(ownTafel(p, id).getByTestId('tafel-zeile')).toHaveCount(0);
});

test('027 US4-S7 FR-T34 nach dem Schlusspfiff: kein "Dein Spiel", das Spiel steht unter "Vorbei"; Hauptknopf "Zum Spieltag"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulKicksOff(p);
  // Kein Unentschieden (sonst fragt die App nach Elfmeterschießen)
  await ownGoal(p);
  await finish(p);
  await settle(p);
  const end = p.getByTestId('parent-back-end');
  await expect(end).toHaveText('Zum Spieltag');
  await end.click();
  await expect(spieltag(p)).toBeVisible();
  await settle(p);
  await expect(own(p)).toHaveCount(0);
  await expect(p.getByTestId('abschnitt-vorbei').locator('[data-testid="zeile"][data-team="E2"]')).toBeVisible();
});

test('027 US4-S8 FR-T34 nur am Vornamen erkannt (gleicher Vorname, anderes Handy): "Dein Spiel", "Weiter tickern" fragt nach (025 FR-F35 Zeile 2), "Abbrechen" übernimmt nicht', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  // Ein anderes Handy tickert E2 als "Paul"; dieses Handy hat sich ebenfalls "Paul" gemerkt.
  await sendAs(relay, links.trainer, e2Running(now(relay)));
  const p = await openViewer(newDevice, relay, links);
  await rememberName(p, 'Paul');
  await settle(p);

  const t = ownTafel(p, 'spiel-e2');
  await expect(t.getByTestId('tafel-marke')).toHaveText('Du tickerst');
  await expect(t.getByTestId('tafel-stand')).toHaveText('2:1');
  await expect(p.getByTestId('abschnitt-jetzt')).toHaveCount(0);

  // Rückfrage statt stillem Übernehmen; "Abbrechen" lässt alles, wie es ist
  const sent = (await statesOf(relay, links.viewer)).length;
  await resume(p, 'spiel-e2').click();
  const ask = p.getByTestId('ticker-takeover');
  await expect(ask).toBeVisible();
  await expect(ask.getByRole('heading')).toContainText('Paul tickert bereits (2:1,');
  await expect(ask).toContainText('Übernehmen?');
  await p.getByTestId('ticker-takeover-no').click();
  await expect(ask).toHaveCount(0);
  await expect(p).toHaveURL(/#\/live\/[A-Za-z0-9_-]+$/);
  await settle(p);
  expect((await statesOf(relay, links.viewer)).length).toBe(sent);
  expect(await localGames(p)).toBe(0);

  // "Übernehmen" setzt am zuletzt gesendeten Stand fort (Spec 024 FR-E14)
  await resume(p, 'spiel-e2').click();
  await p.getByTestId('ticker-takeover-yes').click();
  await expect(p).toHaveURL(/\/spiel\/spiel-e2$/);
  await expect(p.getByTestId('score')).toHaveText(/2\D+1/);
});

test('027 US4-S11 FR-T37 SC-027-05 "Neues Spiel" der Eltern mit dem Zurück-Pfeil "Spieltag"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  const p = await openViewer(newDevice, relay, links);
  await settle(p);
  await p.getByTestId('selbst-tickern').click();
  await expect(p.getByTestId('parent-new')).toBeVisible();
  const arrow = p.getByTestId('parent-new-back');
  await expect(arrow).toHaveText('‹Spieltag');
  await expect(arrow).toHaveAccessibleName('Zurück zum Spieltag');
  await expectTouchTarget(arrow);
  expect((await arrow.boundingBox())?.x ?? 99).toBeLessThan(16);
  await arrow.click();
  await expect(spieltag(p)).toBeVisible();
});
