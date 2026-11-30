import { expect, test } from './fixtures';
import { MIN } from './helpers';
import { asPath, openTrainerSection, openViewer, sendPlan } from './live-helpers';
import { planGame, settle, tafel } from './spieltag-helpers';
import { seite, sheet, startAsParent, tickerTrainer } from './tickern-helpers';

/**
 * Spec 027 US6: Trainer-Wege bleiben, "Spiel übernehmen" nur im Spielmenü (FR-T42, FR-T43). Uhr der Geräte
 * Sa 07.11.2026, 10:41. Fiktive Namen; Trainer Jonas.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

test('027 US6-S1 US6-S2 Trainer-Handy: kein Blatt, keine Namensfrage, Auswahl unverändert', async ({
  page,
  recorded,
  relay,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  await settle(page);

  // Der Link für Eltern auf dem Trainer-Handy: Spielseite ohne Hauptknopf, kein "Selbst tickern" (026, 028)
  await page.goto(`${asPath(links.viewer)}/tore/E1/p1`);
  await expect(seite(page)).toBeVisible();
  await expect(seite(page).getByTestId('tafel')).toBeVisible();
  await expect(page.getByTestId('free-game')).toHaveCount(0);
  await expect(page.getByTestId('free-game-tick')).toHaveCount(0);
  await page.getByTestId('spielseite-zurueck').click();
  await expect(page.getByTestId('selbst-tickern')).toHaveCount(0);

  // Trainer starten über "Neues Spiel", ohne Tickern-Blatt und ohne Namensfrage
  await page.goto('./#/neu');
  await page.getByTestId('team-chips').getByRole('button', { name: 'E1', exact: true }).click();
  await page.getByTestId('input-opponent').fill('FC Probestadt');
  await page.getByTestId('btn-create').click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByLabel('Dein Vorname (sehen alle, nicht den deines Kindes)')).toHaveCount(0);

  // S2: Torschützen-Auswahl der Trainer unverändert
  await page.getByTestId('btn-kickoff').click();
  await page.clock.runFor(MIN);
  await page.getByTestId('btn-goal-own').click();
  const picker = page.getByTestId('scorer-picker');
  await expect(picker).toContainText('Wer hat getroffen?');
  await expect(picker).toContainText('Ohne Torschütze');
  await expect(picker).toContainText('Eigentor Gegner');
  await expect(picker.getByRole('button', { name: /^\d*\s*Max$/ })).toBeVisible();
});

test('027 US6-S3 US6-S4 Eltern: "Spiel übernehmen" nur im Menü "…", mit Vornamen in der Rückfrage', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links);
  const a = await openViewer(newDevice, relay, links);
  await settle(p);
  await startAsParent(p, 'p1', 'Paul');
  await p.getByTestId('btn-kickoff').click();
  await p.clock.runFor(MIN);
  await p.getByTestId('btn-goal-opp').click();
  await settle(p);
  await settle(a);

  // S3: kein Zweitknopf, "Spiel übernehmen" nur im Menü "…"
  await tafel(a, 'E1').getByTestId('alle-tore').click();
  await expect(seite(a).getByRole('button', { name: 'Spiel übernehmen' })).toHaveCount(0);
  await expect(a.getByTestId('free-game-tick')).toHaveCount(0);
  await a.getByTestId('spielmenue').click();
  await a.getByTestId('spielmenue-uebernehmen').click();
  const ask = a.getByTestId('ticker-takeover');
  await expect(ask).toContainText('Paul tickert bereits (0:1');
  await expect(a.getByLabel('Dein Vorname (sehen alle, nicht den deines Kindes)')).toBeVisible();
  await expect(a.getByTestId('ticker-takeover-yes')).toBeDisabled();
  await a.getByTestId('ticker-takeover-name').fill('Anna');
  await expect(ask).toContainText('Bei Paul steht danach „Anna tickert jetzt E1“, von dort kommt nichts mehr.');
  await a.getByTestId('ticker-takeover-yes').click();
  await expect(a).toHaveURL(/#\/live\/[A-Za-z0-9_-]+\/spiel\/[\w-]+$/);
  await expect(a.getByTestId('score')).toContainText('1');
  await expect(a.getByTestId('ticker-status-line2')).toContainText('du tickerst als Anna');

  // S4: ohne Netz bzw. bei "aus" kein Menü
  const z = await openViewer(newDevice, relay, links);
  await settle(a);
  await settle(z);
  await tafel(z, 'E1').getByTestId('alle-tore').click();
  await expect(z.getByTestId('spielmenue')).toBeVisible();
  relay.fail = true;
  await expect(z.getByTestId('spielseite-zurueck')).toBeVisible();
  await expect(z.getByTestId('spielmenue')).toHaveCount(0);
  relay.fail = false;
  await settle(z);
  await expect(z.getByTestId('spielmenue')).toBeVisible();
  await page.goto('./#/live-spieltag');
  await openTrainerSection(page);
  await page.getByTestId('parent-allow-E1').click();
  await settle(page);
  await settle(z);
  await expect(z.getByTestId('spielmenue')).toHaveCount(0);
});
