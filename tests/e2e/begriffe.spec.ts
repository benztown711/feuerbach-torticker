import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { confirmYes, forward, MIN, startGame } from './helpers';
import {
  createLive,
  e3Ended,
  leadLinkFor,
  liveSnap,
  MATCHDAY,
  onMatchday,
  openTrainerSection,
  openViewer,
  pasteLink,
  sendAs,
} from './live-helpers';

/**
 * Spec 028 US6: Ein Name für die Sache in Trainer-Texten und Hilfe. Weder "Dashboard" noch "Zuschauer-Link" in
 * einem sichtbaren Text der Trainer-App, auch nicht für Screenreader (SC-028-05, FR-C53).
 */

test.use({ serviceWorkers: 'block' });

const E1 = 'Sportvg Feuerbach E1';
const OLD_WORDS = /dashboard|zuschauer-link/i;

/** Sichtbarer Text samt Screenreader-Text und Beschriftungen der ganzen Seite. */
async function allText(page: Page): Promise<string> {
  return page.evaluate(() => {
    const labels = [...document.querySelectorAll('[aria-label],[title],[alt]')].flatMap((e) => [
      e.getAttribute('aria-label') ?? '',
      e.getAttribute('title') ?? '',
      e.getAttribute('alt') ?? '',
    ]);
    return [document.body.innerText, ...labels].join('\n');
  });
}

async function noOldWords(page: Page, where: string): Promise<void> {
  expect(await allText(page), where).not.toMatch(OLD_WORDS);
}

test('028 US6-S1 US6-S2 FR-C53 "Neues Spiel": Schalter "Live im Spieltag" mit unveränderter Hilfezeile', async ({
  page,
  recorded,
  relay,
}) => {
  await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await page.goto('./#/neu');
  const row = page.getByTestId('new-live-row');
  await expect(row).toContainText('Live im Spieltag');
  await expect(row).toContainText('Eltern sehen das Spiel in „Unser Spieltag“.');
  await page.getByTestId('new-live-switch').click();
  await expect(row).toContainText('Wird nicht gesendet, z. B. Testspiel. Im Spiel über „…“ wieder einschaltbar.');
  await noOldWords(page, 'Neues Spiel');
});

test('028 US6-S1 "Live für Eltern" (Organisator): Meldung nach "Titel ändern", Titel-Blatt, Rückfrage "Mannschaft entfernen"', async ({
  page,
  recorded,
  relay,
}) => {
  await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await expect.poll(() => relay.all().length).toBeGreaterThan(0);
  await page.goto('./#/live-spieltag');
  await openTrainerSection(page);
  await noOldWords(page, 'Live für Eltern, Für Trainer offen');

  await page.getByTestId('btn-live-title').click();
  await expect(page.getByTestId('title-sheet')).toContainText(
    'Der Spieltag zeigt den neuen Titel, sobald dieses Handy Netz hat. Die Links bleiben gleich.',
  );
  await noOldWords(page, 'Titel-Blatt');
  await page.getByTestId('input-title-edit').fill('Hallenturnier');
  await page.getByTestId('title-save').click();
  await expect(page.getByTestId('live-msg')).toHaveText('Titel geändert. Der Spieltag zeigt ihn gleich.');

  await page.getByTestId('btn-team-remove-E2').click();
  const dialog = page.getByTestId('confirm-dialog');
  await expect(dialog).toContainText(
    'Der Spieltag zeigt E2 danach nicht mehr, und kein Trainer-Handy sendet mehr E2-Spiele. Die Spiele bleiben auf den Handys.',
  );
  await noOldWords(page, 'Rückfrage Mannschaft entfernen');
  await confirmYes(page);
  await expect(page.getByTestId('live-msg')).toHaveText('Feuerbach E2 entfernt.');
});

test('028 US6-S1 Lead-Handy: Hinweistext "… automatisch in den Spieltag …" und Knopf "Spieltag ansehen"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  const b = await newDevice();
  await pasteLink(b, await leadLinkFor(links.trainer, 'E2'));
  await b.goto('./#/live-spieltag');
  await expect(b.getByTestId('live-lead-info')).toBeVisible();
  await expect(b.locator('main.page')).toContainText(
    'Jedes Spiel dieser Mannschaft geht ab dem Anlegen automatisch in den Spieltag. Einzelne Spiele lassen sich im Spiel über „…“ ausnehmen, z. B. ein Testspiel.',
  );
  await expect(b.getByTestId('btn-live-dashboard')).toHaveText('Spieltag ansehen');
  await noOldWords(b, 'Lead-Handy');
});

test('028 US6-S1 nur gemerkter Link der Eltern: "Spieltag „<Titel>“ ansehen"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'], title: 'Hallenturnier' });
  onMatchday(relay);
  const c = await openViewer(newDevice, relay, links);
  await c.goto('./#/live-spieltag');
  await expect(c.getByTestId('btn-live-dashboard')).toHaveText('Spieltag „Hallenturnier“ ansehen');
  await noOldWords(c, 'gemerkter Link');
});

test('028 US6-S1 Einstellungen: Hilfetext zum Namen "… und im Spieltag („Trainer … tickert bereits“)"', async ({
  page,
  recorded,
  relay,
}) => {
  void relay;
  await createLive(page, recorded, { teams: ['E1'] });
  await page.goto('./#/einstellungen');
  await expect(page.getByTestId('settings-trainer')).toContainText(
    'Steht im Spielplan („Tickert: …“) und im Spieltag („Trainer … tickert bereits“). Leer: „vergeben“ bzw. „Trainer“.',
  );
  await noOldWords(page, 'Einstellungen');
});

test('028 US6-S1 Zeile "andere Spiele" im Spiel: für Screenreader "Andere Spiele, Spieltag öffnen: "', async ({
  page,
  recorded,
  relay,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'] });
  onMatchday(relay);
  await startGame(page, { ownTeam: E1, opponent: 'TSV Musterstadt' });
  await forward(page, MIN);
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team: 'E2',
      now: MATCHDAY,
      clock: [['kickoff', 40, 1]],
      goals: [{ side: 'own', minute: 4, who: 'Max' }],
    }),
  );
  await sendAs(relay, links.trainer, e3Ended());
  const others = page.getByTestId('live-others');
  await expect(others).toBeVisible();
  await expect(others.locator('.visually-hidden')).toHaveText('Andere Spiele, Spieltag öffnen: ');
  await noOldWords(page, 'Spielbildschirm mit anderen Spielen');
});

test('028 US6-S3 "Spiele verfolgen" bleibt Startknopf, "Live für Eltern" Navigationseintrag', async ({
  page,
  recorded,
  relay,
}) => {
  await createLive(page, recorded, { teams: ['E1'] });
  await expect.poll(() => relay.all().length).toBeGreaterThan(0);
  await page.goto('./');
  await expect(page.getByTestId('start-follow')).toContainText('Spiele verfolgen');
  await page.goto('./#/mehr');
  await expect(page.getByTestId('more-live')).toContainText('Live für Eltern');
  await expect(page.getByTestId('more-live')).not.toContainText(/Dashboard|Zuschauer-Link/);
});

test('028 US6-S4 US6-S5 US3 FR-C55 Hilfe-Suche nach "Dashboard" und "Zuschauer-Link" findet die Einträge, die Texte nennen sie nicht mehr', async ({
  page,
}) => {
  await page.goto('./#/hilfe');
  const input = page.getByTestId('help-search');
  await input.fill('Dashboard');
  // 028 US3: neuer Titel des Eintrags "spiele-verfolgen" (vorher "…, wenn ein anderer Trainer tickert?").
  await expect(page.getByText('Wie verfolge ich die Spiele eines Spieltags?').first()).toBeVisible();
  await input.fill('Zuschauer-Link');
  await expect(page.getByText('Wie lasse ich Eltern live zuschauen?').first()).toBeVisible();

  // Der geöffnete Trainer-Eintrag nennt weder "Dashboard" noch "Zuschauer-Link".
  for (const id of ['spiele-verfolgen', 'andere-spiele', 'eltern-tickern-aus', 'spiel-vorabend']) {
    await page.goto(`./#/hilfe/${id}`);
    await expect(page.locator('main.page').first()).toBeVisible();
    const text = await page.locator('main.page').first().innerText();
    expect(text, id).not.toMatch(OLD_WORDS);
  }
});
