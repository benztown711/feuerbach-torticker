import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { liveSnap, openTrainerSection, openViewer, sendAs, sendPlan } from './live-helpers';
import { inView, planGame, settle, spieltag, zeile, zoom200 } from './spieltag-helpers';
import {
  countTaps,
  expectTouchTarget,
  noMidWordBreak,
  now,
  openFreeGame,
  rememberName,
  ROSTER12,
  startAsParent,
  seite,
  sheet,
  tickerTrainer,
} from './tickern-helpers';

/**
 * Spec 027 US2: ein Tickern-Blatt statt "Wie heißt du?" und "Du tickerst … als …" (FR-T07 bis FR-T16). Uhr der
 * Geräte Sa 07.11.2026, 10:41. Fiktive Namen; Kader aus Max, Ben, Tom, Leo, Maxi, Paul.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

const NO_NET = 'Kein Netz. Zum Starten braucht die App kurz Netz, damit nicht zwei Handys dasselbe Spiel tickern.';
const KIDS = ['Max', 'Ben', 'Tom', 'Leo'];

/** Spielseite, "Ich tickere dieses Spiel", Blatt offen. */
async function openSheet(p: Page, planId: string): Promise<void> {
  await openFreeGame(p, planId);
  await p.getByTestId('free-game-tick').click();
  await expect(sheet(p)).toBeVisible();
}

async function noKidNames(p: Page): Promise<void> {
  const text = (await sheet(p).textContent()) ?? '';
  for (const kid of KIDS) expect(text).not.toContain(kid);
}

test('027 US2-S2 US2-S3 US2-S1 US2-S4 SC-027-09 erster Start mit Namen, danach gemerkt und änderbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'p1', team: 'E1', time: '10:51' }),
    planGame({ id: 'p2', team: 'E2', time: '10:55', opp: 'SV Beispielstadt' }),
    planGame({ id: 'p3', team: 'E2', time: '11:05', opp: 'SKV Rutesheim' }),
  ]);
  const p = await openViewer(newDevice, relay, links);
  const z = await openViewer(newDevice, relay, links);
  await settle(p);

  // S2: noch kein Name: leer, Fokus, kein "gemerkt", "Los geht’s" erst ab 2 Zeichen, höchstens 20
  await openSheet(p, 'p1');
  await expect(sheet(p)).toHaveAttribute('role', 'dialog');
  await expect(sheet(p).getByRole('heading')).toHaveText('E1 gegen FV Zuffenhausen tickern');
  const field = p.getByTestId('ticker-start-name');
  await expect(p.getByLabel('Dein Vorname (sehen alle, nicht den deines Kindes)')).toBeVisible();
  await expect(field).toHaveValue('');
  await expect(field).toHaveAttribute('placeholder', 'z. B. Paul');
  await expect(field).toBeFocused();
  await expect(p.getByTestId('ticker-start-saved')).toHaveCount(0);
  const go = p.getByTestId('ticker-go');
  await expect(go).toHaveText('Los geht’s');
  await expect(go).toBeDisabled();
  await field.fill('P');
  await expect(go).toBeDisabled();
  await field.fill('  P  ');
  await expect(go).toBeDisabled();
  await field.fill('Abcdefghijklmnopqrstu');
  await expect(field).toHaveValue('Abcdefghijklmnopqrst');
  await expect(go).toBeEnabled();
  // SC-027-09: nur die Anzahl, kein Name aus dem Kader
  await expect(p.getByTestId('ticker-start-squad')).toHaveText(
    'Kader E1 ist da (6). Bei jedem Tor kannst du den Torschützen antippen.',
  );
  await noKidNames(p);
  await expect(sheet(p)).not.toContainText('Wie heißt du?');
  await expect(sheet(p)).not.toContainText('Name ändern');

  // S3: "Los geht’s" speichert den Namen, legt das Spiel an, Spielbildschirm vor dem Anpfiff; andere sehen "Paul tickert"
  await field.fill('Paul');
  await go.click();
  await expect(p).toHaveURL(/#\/live\/[A-Za-z0-9_-]+\/spiel\/p1$/);
  await expect(p.getByTestId('team-away')).toHaveText('FV Zuffenhausen');
  await expect(p.getByTestId('btn-kickoff')).toBeVisible();
  await expect(p.getByTestId('btn-late')).toBeVisible();
  await settle(p);
  await settle(z);
  await expect(zeile(z, 'E1').getByTestId('zeile-detail')).toContainText('Paul tickert');

  // S1: gemerkter Name mit "gemerkt", ohne Fokus (keine Tastatur)
  await p.getByTestId('parent-back').click();
  await expect(spieltag(p)).toBeVisible();
  await openSheet(p, 'p2');
  await expect(sheet(p).getByRole('heading')).toHaveText('E2 gegen SV Beispielstadt tickern');
  await expect(field).toHaveValue('Paul');
  await expect(p.getByTestId('ticker-start-saved')).toHaveText('gemerkt');
  await expect(field).not.toBeFocused();
  await expect(sheet(p)).toBeFocused();
  await expect(go).toBeEnabled();

  // S4: anderer Name gilt für dieses und das nächste Mal; kein "Name ändern"
  await field.fill('Anna');
  await expect(p.getByTestId('ticker-start-saved')).toHaveCount(0);
  await go.click();
  await expect(p).toHaveURL(/\/spiel\/p2$/);
  await p.getByTestId('parent-back').click();
  await openSheet(p, 'p3');
  await expect(field).toHaveValue('Anna');
  await expect(p.getByTestId('ticker-start-saved')).toHaveText('gemerkt');
  await expect(p.getByTestId('ticker-rename')).toHaveCount(0);
});

test('027 US2-S5 US2-S13 Abbrechen, Abdunkler, Escape, Zurück-Geste; Dialog mit Fokus', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links);
  await settle(p);
  await openSheet(p, 'p1');

  // S13: Dialog mit dem Titel als Namen
  await expect(p.getByRole('dialog', { name: 'E1 gegen FV Zuffenhausen tickern' })).toBeVisible();

  // S5: "Abbrechen" schließt, nichts gesendet, Name nicht gespeichert, die Spielseite bleibt mit ihrem Hauptknopf
  const posts = relay.posts.length;
  await p.getByTestId('ticker-start-name').fill('Paul');
  await p.getByTestId('ticker-cancel').click();
  await expect(sheet(p)).toHaveCount(0);
  await expect(seite(p)).toBeVisible();
  await expect(p.getByTestId('free-game-tick')).toBeVisible();
  await p.getByTestId('free-game-tick').click();
  await expect(p.getByTestId('ticker-start-name')).toHaveValue('');

  // Abdunkler
  await p.getByTestId('ticker-start-backdrop').click({ position: { x: 10, y: 10 } });
  await expect(sheet(p)).toHaveCount(0);

  // S13: Escape schließt wie "Abbrechen", der Fokus kehrt auf den Auslöser zurück
  await p.getByTestId('free-game-tick').focus();
  await p.keyboard.press('Enter');
  await expect(sheet(p)).toBeVisible();
  await expect(p.getByTestId('ticker-start-name')).toBeFocused();
  await p.keyboard.press('Escape');
  await expect(sheet(p)).toHaveCount(0);
  await expect(p.getByTestId('free-game-tick')).toBeFocused();

  // Zurück-Geste
  await p.getByTestId('free-game-tick').click();
  await expect(sheet(p)).toBeVisible();
  await p.goBack();
  await expect(sheet(p)).toHaveCount(0);
  await expect(spieltag(p)).toBeVisible();

  // Zurück-Geste sofort nach dem Öffnen (sobald das Blatt im DOM steht, vor dem nächsten Bild): schließt ebenso
  await p.goForward();
  await expect(p.getByTestId('free-game-tick')).toBeVisible();
  await p.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const mo = new MutationObserver(() => {
          if (!document.querySelector('[data-testid="ticker-start"]')) return;
          mo.disconnect();
          history.back();
          resolve();
        });
        mo.observe(document.body, { childList: true, subtree: true });
        document.querySelector<HTMLButtonElement>('[data-testid="free-game-tick"]')?.click();
      }),
  );
  await expect(spieltag(p)).toBeVisible();
  await expect(sheet(p)).toHaveCount(0);
  expect(relay.posts.length).toBe(posts);
});

test('027 US2-S6 ohne verteilten Kader: Hinweis, "Los geht’s" bleibt wählbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay, { squads: false });
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links);
  await settle(p);
  await openSheet(p, 'p1');
  await expect(p.getByTestId('ticker-start-squad')).toHaveText(
    'Kein Kader für E1 verteilt. Tore zählen dann ohne Torschützen.',
  );
  await p.getByTestId('ticker-start-name').fill('Paul');
  await expect(p.getByTestId('ticker-go')).toBeEnabled();
});

test('027 US2-S9 US2-S7 US2-S8 US2-S10 Fälle im selben Blatt: kein Netz, aus, tickert bereits, nicht mehr frei', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'p1', team: 'E1', time: '10:51' }),
    planGame({ id: 'p2', team: 'E2', time: '10:55', opp: 'SV Beispielstadt' }),
  ]);
  const p = await openViewer(newDevice, relay, links);
  await settle(p);
  await openSheet(p, 'p1');
  const field = p.getByTestId('ticker-start-name');
  await field.fill('Paul');

  // S9: kein Netz: "Los geht’s" nicht wählbar, Zeile unter dem Feld; mit Netz wieder wählbar
  relay.fail = true;
  await expect(p.getByTestId('ticker-start-offline')).toHaveText(NO_NET);
  await expect(p.getByTestId('ticker-go')).toBeDisabled();
  relay.fail = false;
  await settle(p);
  await expect(p.getByTestId('ticker-start-offline')).toHaveCount(0);
  await expect(p.getByTestId('ticker-go')).toBeEnabled();

  // S7: die Trainer schalten Eltern-Tickern für E1 aus, während das Blatt offen ist
  await page.goto('./#/live-spieltag');
  await openTrainerSection(page);
  await page.getByTestId('parent-allow-E1').click();
  await settle(page);
  await settle(p);
  await expect(sheet(p).getByRole('heading')).toHaveText('Eltern-Tickern für E1 ist aus.');
  await expect(sheet(p)).toContainText('Sprich einen Trainer an.');
  await expect(p.getByTestId('ticker-go')).toHaveCount(0);
  await expectTouchTarget(p.getByTestId('ticker-off-ok'));
  await page.getByTestId('parent-allow-E1').click();
  await settle(page);
  await settle(p);
  await expect(sheet(p).getByRole('heading')).toHaveText('E1 gegen FV Zuffenhausen tickern');
  await expect(field).toHaveValue('Paul');

  // S8: inzwischen tickert Anna: "Zuschauen" und "Abbrechen", kein "Übernehmen"; der Name bleibt erhalten
  await sendAs(relay, links.trainer, {
    ...liveSnap({ team: 'E1', now: now(relay), gameId: 'p1', createdAgo: 0 }),
    by: 'Anna',
  });
  await settle(p);
  await expect(sheet(p).getByRole('heading')).toHaveText('Anna tickert bereits.');
  await expect(sheet(p).locator('.ticker-tag')).toHaveText('Anna');
  await expect(p.getByTestId('ticker-busy-watch')).toHaveText('Zuschauen');
  await expect(p.getByTestId('ticker-cancel')).toHaveText('Abbrechen');
  await expect(sheet(p).getByRole('button', { name: /Übernehmen/ })).toHaveCount(0);
  await expect(p.getByTestId('ticker-busy-new')).toHaveCount(0);
  await p.getByTestId('ticker-busy-watch').click();
  await expect(sheet(p)).toHaveCount(0);
  await expect(seite(p).getByTestId('tafel-zeile')).toHaveText('Anna tickert');

  // S10: abgesagt, während das Blatt offen ist
  await p.getByTestId('spielseite-zurueck').click();
  await openSheet(p, 'p2');
  // US2-S5: der nicht bestätigte Name wurde nicht gespeichert
  await expect(field).toHaveValue('');
  await sendPlan(relay, links.trainer, [
    { ...planGame({ id: 'p2', team: 'E2', time: '10:55', opp: 'SV Beispielstadt', c: true }), u: 2 },
  ]);
  await settle(p);
  await expect(sheet(p).getByRole('heading')).toHaveText('Dieses Spiel ist nicht mehr frei.');
  await expectTouchTarget(p.getByTestId('ticker-gone-ok'));
  await p.getByTestId('ticker-gone-ok').click();
  await expect(sheet(p)).toHaveCount(0);
});

test('027 US2-S11 Selbst tickern: "Neues Spiel" ohne Namensfrage, dann das Blatt; "Trotzdem neues Spiel"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  const p = await openViewer(newDevice, relay, links);
  const a = await openViewer(newDevice, relay, links);
  await settle(p);
  await p.getByTestId('selbst-tickern').click();
  await expect(p.getByTestId('parent-new')).toBeVisible();
  await expect(sheet(p)).toHaveCount(0);
  await p.getByTestId('parent-team-E2').click();
  await p.getByTestId('parent-opponent').fill('SV Beispielstadt');
  await p.getByTestId('parent-go').click();
  await expect(sheet(p).getByRole('heading')).toHaveText('E2 gegen SV Beispielstadt tickern');
  await p.getByTestId('ticker-start-name').fill('Paul');
  await p.getByTestId('ticker-go').click();
  await expect(p.getByTestId('team-away')).toHaveText('SV Beispielstadt');
  await settle(p);

  // Die Mannschaft wird schon getickert: zusätzlich "Trotzdem neues Spiel"
  await settle(a);
  await a.getByTestId('selbst-tickern').click();
  await a.getByTestId('parent-team-E2').click();
  await a.getByTestId('parent-opponent').fill('SKV Rutesheim');
  await a.getByTestId('parent-go').click();
  await expect(sheet(a).getByRole('heading')).toHaveText('Paul tickert bereits.');
  await expect(a.getByTestId('ticker-busy-watch')).toBeVisible();
  await expect(a.getByTestId('ticker-cancel')).toBeVisible();
  await a.getByTestId('ticker-busy-new').click();
  await expect(sheet(a).getByRole('heading')).toHaveText('E2 gegen SKV Rutesheim tickern');
  await a.getByTestId('ticker-start-name').fill('Anna');
  await a.getByTestId('ticker-go').click();
  await expect(a.getByTestId('team-away')).toHaveText('SKV Rutesheim');
});

test('027 US2-S12 SC-027-05 SC-027-06 iPhone SE ohne Scrollen, mit Tastatur, 64 pt, 200 % ohne Umbruch im Wort', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay, { roster: ROSTER12 });
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links);
  await settle(p);
  await p.setViewportSize({ width: 375, height: 667 });
  await expectTouchTarget(p.getByTestId('tick-p1'));
  await openFreeGame(p, 'p1');
  await expectTouchTarget(p.getByTestId('free-game-tick'));
  await expectTouchTarget(p.getByTestId('spielseite-zurueck'));
  await p.getByTestId('free-game-tick').click();
  await expect(p.getByTestId('ticker-start-squad')).toContainText('Kader E1 ist da (12).');
  for (const id of ['ticker-start', 'ticker-start-name', 'ticker-start-squad', 'ticker-go', 'ticker-cancel'])
    expect(await inView(p, p.getByTestId(id)), id).toBe(true);
  await expectTouchTarget(p.getByTestId('ticker-go'));
  await expectTouchTarget(p.getByTestId('ticker-cancel'));
  expect((await p.getByTestId('ticker-start-name').boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(56);

  // offene Tastatur (375 × 407), Name leer: Feld und "Los geht’s" sichtbar
  await p.setViewportSize({ width: 375, height: 407 });
  await p.getByTestId('ticker-start-name').focus();
  for (const id of ['ticker-start-name', 'ticker-go']) expect(await inView(p, p.getByTestId(id)), id).toBe(true);

  // 200 %: kein Wort bricht mitten im Wort
  await zoom200(p);
  await noMidWordBreak(sheet(p).locator('h2, label, p, button'));
  // Design-Check P1: das Blatt scrollt, "Los geht’s" bleibt am Blattende sichtbar
  await p.getByTestId('ticker-start-name').focus();
  expect(await inView(p, p.getByTestId('ticker-go'))).toBe(true);
});

test('027 SC-027-01 SC-027-02 Tipps bis zum Spielbildschirm: Planspiel 3, "Selbst tickern" 4 (Name gemerkt)', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links);
  await rememberName(p, 'Paul');
  await settle(p);

  // SC-027-01: Ticker-Knopf, "Ich tickere dieses Spiel", "Los geht’s"
  let taps = await countTaps(p);
  await startAsParent(p, 'p1', null);
  expect(await taps()).toBe(3);

  // SC-027-02: zweites Handy, "Spiel nicht dabei? Selbst tickern", Mannschaft (zwei Mannschaften), Gegner tippen,
  // "Weiter zum Anpfiff", "Los geht’s"
  const a = await openViewer(newDevice, relay, links);
  await rememberName(a, 'Ben');
  await settle(a);
  taps = await countTaps(a);
  await a.getByTestId('selbst-tickern').click();
  await a.getByTestId('parent-team-E2').click();
  await a.getByTestId('parent-opponent').fill('SV Beispielstadt');
  await a.getByTestId('parent-go').click();
  await a.getByTestId('ticker-go').click();
  await expect(a.getByTestId('team-away')).toHaveText('SV Beispielstadt');
  expect(await taps()).toBe(4);
});
