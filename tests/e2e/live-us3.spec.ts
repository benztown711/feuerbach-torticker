import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { MIN, readStored, startGame } from './helpers';
import {
  asPath,
  createLive,
  e1At37,
  e2AtHalf,
  firstManifest,
  later,
  leadLinkFor,
  liveSnap,
  manifestOf,
  MATCHDAY,
  onMatchday,
  openViewer,
  pasteLink,
  recordManifests,
  sendAs,
} from './live-helpers';

/**
 * Spec 006 US3: Eltern schauen zu. Die Stände kommen wie von echten Lead-Handys (signiert mit dem
 * Lead-Schlüssel aus dem Lead-Link, verschlüsselt mit dem Zuschauer-Schlüssel) über den Relay-Nachbau.
 */

// Service Worker blockieren, damit WebKit die Anfragen an den Vermittlungsdienst durch den Nachbau leitet (fixtures.ts).
test.use({ serviceWorkers: 'block' });

const T = MATCHDAY;
const E1 = 'Sportvg Feuerbach E1';

/** Spec 026: Tafel bzw. Zeile einer Mannschaft auf dem Eltern-Spieltag. */
const tafel = (v: Page, team: string) => v.locator(`[data-testid="tafel"][data-team="${team}"]`);
const zeile = (v: Page, team: string) => v.locator(`[data-testid="zeile"][data-team="${team}"]`);
const stand = (v: Page, team: string) => tafel(v, team).getByTestId('tafel-stand');
const phase = (v: Page, team: string) => tafel(v, team).getByTestId('tafel-phase');

test('006 US1-S5 026 US1-S1 Zuschauer-Link im Torticker zeigt nur den Spieltag, auch eingefügt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('spieltag-kopf').getByRole('heading', { level: 1 })).toHaveText('Spieltag');
  await expect(v.getByTestId('nav')).toHaveCount(0);
  // Kein Lead-Handy geworden; der Link ist für den Start gemerkt.
  await v.goto('./#/live-spieltag');
  await expect(v.getByTestId('live-empty')).toBeVisible();
  await expect(v.getByTestId('btn-live-dashboard')).toContainText('Unser Spieltag');

  const w = await newDevice();
  await w.goto('./#/live-spieltag');
  // Spec 020 FR-E15: "Trainer-Link einfügen" steht unter "Für Trainer".
  await w.getByTestId('live-trainer-toggle').click();
  await w.getByTestId('btn-paste-link').click();
  await w.getByTestId('paste-link-input').fill(`Hier zuschauen: ${links.viewer}`);
  await w.getByTestId('paste-link-apply').click();
  await expect(w.getByTestId('spieltag')).toBeVisible();
  await expect(w.getByTestId('couple-dialog')).toHaveCount(0);
  expect(w.url()).toContain('#/live/');
  expect((await readStored<{ live: unknown }>(w, 'settings', 'app'))?.live ?? null).toBeNull();
});

test('006 US3-S1 US3-S10 026 US1-S2 US2-S1 US2-S2 US4-S1 US6-S1 zwei Tafeln in 5 s, Torverlauf auf der Spielseite, nur lesen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e1At37());
  await sendAs(relay, links.trainer, e2AtHalf());
  const v = await openViewer(newDevice, relay, links);

  const e1 = tafel(v, 'E1');
  const e2 = tafel(v, 'E2');
  await expect(e1).toBeVisible({ timeout: 5_000 });
  await expect(e2).toBeVisible({ timeout: 5_000 });
  await expect(e1).toContainText('Feuerbach E1');
  await expect(e1).toContainText('TSV Musterstadt');
  await expect(stand(v, 'E1')).toHaveText('2:1');
  await expect(phase(v, 'E1')).toHaveText("2. Halbzeit · 37'");
  await expect(e2).toContainText('SV Beispielhausen');
  await expect(stand(v, 'E2')).toHaveText('0:0');
  await expect(phase(v, 'E2')).toHaveText('Halbzeit');
  await expect(v.getByTestId('spieltag-status')).toHaveCount(0);

  // US3-S4 ersetzt durch 026 US2-S1, US2-S2: statt Aufklappen die Spielseite "Alle Tore"
  await expect(v.locator('[aria-expanded]')).toHaveCount(0);
  await e1.getByTestId('alle-tore').click();
  const goals = v.getByTestId('torliste').getByTestId('tor');
  await expect(goals).toHaveCount(3);
  await expect(v.getByTestId('trenner')).toHaveText('Halbzeit 1:1');
  await expect(goals.first()).toContainText("31'");
  await expect(goals.first()).toContainText('2:1');
  await expect(goals.first()).toContainText('Ben (Elfmeter)');
  await expect(goals.last()).toContainText('Max');
  await v.getByTestId('spielseite-zurueck').click();
  await e2.getByTestId('alle-tore').click();
  await expect(v.getByTestId('torliste-leer')).toContainText('Noch keine Tore.');
  await v.getByTestId('spielseite-zurueck').click();

  // US3-S10: nur lesen, keine Eingaben; Knöpfe sind Teilen, die Leiste "Alle · E1 · E2" (026 US4), je Tafel
  // "Alle Tore" und seit Spec 024 der Weg zum Tickern ("Spiel nicht dabei? Selbst tickern"); "Ton" ist ein
  // Schalter (026 US6), "Hilfe" ist ein Verweis
  await expect(v.locator('input, textarea, select')).toHaveCount(0);
  await expect(v.getByTestId('spieltag').getByRole('button')).toHaveText([
    'Teilen',
    'Alle',
    'E1',
    'E2',
    'Alle Tore',
    'Alle Tore',
    /Spiel nicht dabei\? Selbst tickern/,
  ]);
  await expect(v.getByTestId('selbst-tickern')).toBeVisible();
  await expect(v.getByTestId('spieltag').getByRole('link')).toHaveCount(1);
});

test('006 US3-S2 Minute läuft ohne neue Meldung weiter, auch in der Nachspielzeit', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: T, clock: [['kickoff', 23.5, 1]] }));
  const v = await openViewer(newDevice, relay, links);
  await expect(phase(v, 'E1')).toHaveText("1. Halbzeit · 24'");
  await later(v, relay, 3 * MIN);
  await expect(phase(v, 'E1')).toHaveText("1. Halbzeit · 25+2'");
});

test('006 US3-S3 026 US1-S14 US2-S6 neues Tor hebt die Tafel hervor und steht oben im Torverlauf', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  onMatchday(relay);
  const clock: [string, number, number][] = [['kickoff', 10, 1]];
  // Ältere Stände werden beim Öffnen nachgeladen und nicht hervorgehoben.
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: T - 60_000, clock: [['kickoff', 9, 1]] }));
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: T, clock, goals: [{ side: 'own', minute: 4 }] }));
  relay.offsetMs += 2 * MIN;
  const v = await openViewer(newDevice, relay, links);
  const card = tafel(v, 'E1');
  await expect(stand(v, 'E1')).toHaveText('1:0');
  await v.clock.runFor(1_000);
  await expect(card).not.toHaveClass(/tafel--flash/);

  const now = T + 2 * MIN + 30_000;
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team: 'E1',
      now,
      clock: [['kickoff', 12.5, 1]],
      goals: [
        { side: 'own', minute: 4 },
        { side: 'own', minute: 13, who: 'Leo' },
      ],
    }),
  );
  await expect(stand(v, 'E1')).toHaveText('2:0');
  await expect(card).toHaveClass(/tafel--flash/);
  await card.getByTestId('alle-tore').click();
  const first = v.getByTestId('torliste').getByTestId('tor').first();
  await expect(first).toContainText("13'");
  await expect(first).toContainText('2:0');
  await expect(first).toContainText('Leo');
  await v.clock.runFor(6_000);
  await expect(v.getByTestId('spielseite').getByTestId('tafel')).not.toHaveClass(/tafel--flash/);
});

test('006 US3-S5 026 US1-S12 ohne Spiel: "Heute kein Spiel" mit den Mannschaften', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'] });
  onMatchday(relay);
  const v = await openViewer(newDevice, relay, links);
  const empty = v.getByTestId('spieltag-leer');
  await expect(empty).toContainText('Heute kein Spiel');
  await expect(empty).toContainText('E1, E2 oder E3');
  // 026 F6: die Mannschaftsliste im Kopf entfällt
  await expect(v.getByTestId('spieltag-datum')).toHaveText('Sa, 07.11.');
});

test('006 US3-S6 026 US1-S10 Verbindung weg: "Keine Verbindung · Stand von", danach von selbst aktuell', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: T, clock: [['kickoff', 5, 1]] }));
  const v = await openViewer(newDevice, relay, links);
  await expect(stand(v, 'E1')).toHaveText('0:0');

  relay.fail = true;
  const status = v.getByTestId('spieltag-status');
  await expect(status).toHaveAttribute('data-state', 'offline');
  await expect(status).toContainText(/Keine Verbindung · Stand von 10:4\d Uhr/);
  const goals = [{ side: 'opp' as const, minute: 6 }];
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: T + 60_000, clock: [['kickoff', 6, 1]], goals }));
  relay.fail = false;
  await v.clock.runFor(5_000);
  await expect(status).toHaveCount(0);
  await expect(stand(v, 'E1')).toHaveText('0:1');
});

test('006 US3-S7 FR-L15 FR-E31 026 US1-S13 seit 7 Minuten keine Meldung: Hinweis, Minute läuft weiter', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: T, clock: [['kickoff', 2.5, 1]] }));
  const v = await openViewer(newDevice, relay, links);
  await expect(phase(v, 'E1')).toHaveText("1. Halbzeit · 3'");
  await later(v, relay, 7 * MIN + 10_000);
  await expect(phase(v, 'E1')).toHaveText("1. Halbzeit · 10'");
  // Spec 020 FR-E31, 026 F9: der Hinweis steht in Klartext in der Zeile der Tafel
  await expect(tafel(v, 'E1').getByTestId('tafel-zeile')).toHaveText('Seit 7 Min keine Meldung vom Spielfeld');
});

test('006 US3-S8 026 US1-S8 beendetes Spiel steht mit "Ende" unter "Vorbei", das laufende unter "Jetzt"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  const ended = liveSnap({
    team: 'E1',
    now: T,
    clock: [
      ['kickoff', 70, 1],
      ['sectionEnd', 45, 1],
      ['kickoff', 40, 2],
      ['fullTime', 15, 2],
    ],
    goals: [{ side: 'own', minute: 30, section: 2 }],
  });
  await sendAs(relay, links.trainer, ended);
  await sendAs(relay, links.trainer, liveSnap({ team: 'E2', now: T, clock: [['kickoff', 3, 1]] }));
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('abschnitt-jetzt').getByTestId('tafel')).toHaveAttribute('data-team', 'E2');
  const row = v.getByTestId('abschnitt-vorbei').getByTestId('zeile');
  await expect(row).toHaveAttribute('data-team', 'E1');
  await expect(row).toContainText('09:31');
  await expect(row.getByTestId('zeile-detail')).toHaveText('gegen TSV Musterstadt · Ende');
  await expect(row.getByTestId('zeile-ergebnis')).toHaveText('1:0');
  await row.click();
  await expect(v.getByTestId('spielseite').getByTestId('tafel-marke')).toHaveText('Ende');
});

test('006 US3-S9 FR-L14 026 F14 früheres Spiel desselben Tages als Zeile unter "Vorbei"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E2'] });
  onMatchday(relay);
  const first = liveSnap({
    team: 'E2',
    now: T,
    gameId: 'e2-1',
    createdAgo: 60,
    sections: 1,
    clock: [
      ['kickoff', 55, 1],
      ['fullTime', 30, 1],
    ],
    goals: [
      { side: 'own', minute: 3 },
      { side: 'opp', minute: 9 },
      { side: 'own', minute: 20 },
    ],
  });
  await sendAs(relay, links.trainer, first);
  const next = liveSnap({
    team: 'E2',
    now: T,
    gameId: 'e2-2',
    createdAgo: 15,
    opp: 'SV Beispielhausen',
    clock: [['kickoff', 10, 1]],
  });
  await sendAs(relay, links.trainer, next);
  const v = await openViewer(newDevice, relay, links);
  await expect(tafel(v, 'E2')).toHaveAttribute('data-game', 'e2-2');
  // "Heute außerdem" steht als Zeile unter "Vorbei" (026 F14)
  const row = zeile(v, 'E2');
  await expect(row).toHaveAttribute('data-game', 'e2-1');
  await expect(row.getByTestId('zeile-detail')).toHaveText('gegen TSV Musterstadt · Ende');
  await expect(row.getByTestId('zeile-ergebnis')).toHaveText('2:1');
});

test('006 US3-S12 026 US1-S7 am Vorabend angelegte Spiele zählen am Spieltag zu heute, auch neben dem angepfiffenen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  // Am Vorabend gegen 19:40 Uhr angelegt (15 Stunden vor T), am Spieltag erneut gesendet (US2-S10).
  const evening = 15 * 60;
  await sendAs(relay, links.trainer, liveSnap({ team: 'E2', now: T, createdAgo: evening, opp: 'SV Beispielhausen' }));
  const e1 = { team: 'E1', now: T, createdAgo: evening };
  await sendAs(relay, links.trainer, liveSnap({ ...e1, gameId: 'e1-1' }));
  await sendAs(
    relay,
    links.trainer,
    liveSnap({ ...e1, gameId: 'e1-2', createdAgo: evening - 5, opp: 'SG Beispieltal' }),
  );
  const v = await openViewer(newDevice, relay, links);
  // noch nicht angepfiffen: Zeilen unter "Gleich"
  const gleich = v.getByTestId('abschnitt-gleich');
  await expect(gleich.getByTestId('zeile')).toHaveCount(3);
  await expect(zeile(v, 'E2')).toContainText('gegen SV Beispielhausen');
  await expect(v.getByTestId('spieltag-leer')).toHaveCount(0);
  // Das erste E1-Spiel wird angepfiffen; das zweite bleibt unter "Gleich".
  await sendAs(relay, links.trainer, liveSnap({ ...e1, gameId: 'e1-1', now: T + MIN, clock: [['kickoff', 0.5, 1]] }));
  await later(v, relay, 6_000);
  await expect(tafel(v, 'E1')).toHaveAttribute('data-game', 'e1-1');
  await expect(gleich.locator('[data-testid="zeile"][data-game="e1-2"]')).toContainText('gegen SG Beispieltal');
  await expect(zeile(v, 'E2')).toBeVisible();
});

test('006 US3-S10 FR-L11 gefälschte Meldungen werden ignoriert', async ({ page, recorded, relay, newDevice }) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  // Fremder Schlüssel (nur Zuschauer-Link bekannt) und Stand für eine andere Mannschaft als im Zertifikat
  await sendAs(relay, links.trainer, e2AtHalf(), { forge: true });
  await sendAs(relay, links.trainer, { ...e2AtHalf(), gameId: 'falsch' }, { certTeam: 'E1' });
  await sendAs(relay, links.trainer, e1At37());
  const v = await openViewer(newDevice, relay, links);
  await expect(tafel(v, 'E1')).toBeVisible();
  await expect(tafel(v, 'E2')).toHaveCount(0);
  await expect(v.locator('[data-game="falsch"]')).toHaveCount(0);
});

test('006 R-L6 Start ohne eigene Daten öffnet den gemerkten Spieltag', async ({ page, recorded, relay, newDevice }) => {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  onMatchday(relay);
  const v = await openViewer(newDevice, relay, links);
  await expect
    .poll(async () => (await readStored<{ liveView: { topic: string } | null }>(v, 'settings', 'app'))?.liveView)
    .toBeTruthy();
  await v.goto('./');
  await expect(v.getByTestId('spieltag')).toBeVisible();
  expect(v.url()).toContain('#/live/');
  // Spec 020 FR-E41: statt "Zum Torticker" führt "Torticker öffnen" in der Eltern-Hilfe zum Start, ohne erneut umzuleiten.
  await v.getByTestId('kopf-hilfe').click();
  await v.getByTestId('help-row-selbst-trainieren').click();
  await v.getByTestId('help-open').click();
  await expect(v.getByTestId('btn-new-game')).toBeVisible();
  await v.clock.runFor(2_000);
  await expect(v.getByTestId('btn-new-game')).toBeVisible();
});

test('006 US3-S11 FR-L16 "Zum Home-Bildschirm" legt das Dashboard ab, nicht den Startbildschirm', async ({
  page,
  recorded,
  relay,
  newDevice,
  browserName,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  onMatchday(relay);
  const v = await newDevice();
  await recordManifests(v);
  await v.clock.setSystemTime(Date.now() + relay.offsetMs);
  await v.goto(asPath(links.viewer));
  await expect(v.getByTestId('spieltag')).toBeVisible();
  const app = new URL('./', v.url()).href;
  // Schon der erste Manifest-Verweis der Seite nennt den Zuschauer-Link als Startadresse (Safari liest nur ihn).
  await expect.poll(() => firstManifest(v)).toMatchObject({ start_url: links.viewer, scope: app, id: app });
  expect(await manifestOf(v)).toMatchObject({ start_url: links.viewer });
  if (browserName === 'chromium') {
    // Der Browser liest das Manifest ohne Fehler (Android: "App installieren" mit derselben Startadresse).
    const cdp = await v.context().newCDPSession(v);
    const read = await cdp.send('Page.getAppManifest');
    expect(read.url.startsWith('blob:')).toBe(true);
    expect(read.errors).toEqual([]);
  }
  // Auch aus der Eltern-Hilfe heraus bleibt die Startadresse der Spieltag.
  await v.getByTestId('kopf-hilfe').click();
  await expect(v.getByTestId('help-results')).toBeVisible();
  expect(await manifestOf(v)).toMatchObject({ start_url: links.viewer });

  // Die Home-Bildschirm-App hat eigene, leere Daten und startet mit der Startadresse: Dashboard.
  const home = await newDevice();
  await home.clock.setSystemTime(Date.now() + relay.offsetMs);
  await home.goto(links.viewer);
  await expect(home.getByTestId('spieltag')).toBeVisible();
  await expect(home.getByTestId('btn-new-game')).toHaveCount(0);

  // "Torticker öffnen" (Spec 020 FR-E41): wieder das Manifest der App (Chrome liest es neu).
  await v.getByTestId('help-row-selbst-trainieren').click();
  await v.getByTestId('help-open').click();
  await expect(v.getByTestId('btn-new-game')).toBeVisible();
  await expect.poll(() => manifestOf(v)).toBe('/feuerbach-torticker/manifest.webmanifest');
});

test('006 FR-L16 Startbildschirm: erster Manifest-Verweis ist das Manifest der App', async ({ page }) => {
  await recordManifests(page);
  await page.goto('./');
  await expect(page.getByTestId('btn-new-game')).toBeVisible();
  await expect.poll(() => firstManifest(page)).toBe('/feuerbach-torticker/manifest.webmanifest');
});

test('006 FR-L17 028 US3-S2 US3-S6 Lead-Handy: Start "Spiele verfolgen" (025 F6) und "Spieltag ansehen" (028 US6, vorher "Dashboard ansehen") öffnen den Spieltag mit Navigationsleiste', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  expect(relay.all()).toEqual([]);
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  // Spec 028 FR-C34: Organisator-Handys haben "Spieltag ansehen" nicht mehr (Weg: "Spiele verfolgen"), Lead-Handys schon.
  await expect(page.getByTestId('btn-live-dashboard')).toHaveCount(0);
  const b = await newDevice();
  await pasteLink(b, await leadLinkFor(links.trainer, 'E1'));
  await b.goto('./#/live-spieltag');
  await expect(b.getByTestId('btn-live-dashboard')).toHaveText('Spieltag ansehen');
  await b.getByTestId('btn-live-dashboard').click();
  await expect(b.getByTestId('spieltag')).toBeVisible();
  await expect(b.getByTestId('nav')).toBeVisible();
  // 028 US3-S2: der Spieltag gehört zu "Spiel" (vorher "Mehr" markiert)
  await expect(b.getByTestId('nav-game')).toHaveAttribute('aria-current', 'page');
  await expect(b.getByTestId('spieltag-leer')).toBeVisible();

  await startGame(b, { ownTeam: E1 });
  await b.clock.runFor(6_000);
  // Spec 025 F6: kein Kennzeichen "Live" mehr; der Weg zum Spieltag führt über den Start "Spiele verfolgen"
  await b.getByTestId('nav-game').click();
  await b.getByTestId('start-follow').click();
  await expect(b).toHaveURL(/#\/live-spieltag\/dashboard$/);
  // 028 US3-S6 (027 US4-S2): das eigene Spiel steht unter "Dein Spiel" als Tafel "Du tickerst"
  const own = b.getByTestId('own-games').locator('[data-testid="tafel"][data-team="E1"]');
  await expect(own).toBeVisible();
  await expect(own.getByTestId('tafel-phase')).toContainText("1'");
  await expect(own.getByTestId('tafel-marke')).toHaveText('Du tickerst');
  await expect(b.getByTestId('nav')).toBeVisible();
});

test('006 FR-L18 026 US1-S5 US2-S13 Tafel und Torliste ab 375 pt ohne waagrechtes Scrollen, auch mit langen Namen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  onMatchday(relay);
  const long = liveSnap({
    team: 'E1',
    now: T,
    opp: 'SV Beispielhausen-Musterdorf 1921 e. V.',
    away: true,
    clock: [['kickoff', 26.5, 1]],
    goals: [{ side: 'opp', minute: 3, who: 'Nr. 10 Langername-Doppelname' }],
  });
  await sendAs(relay, links.trainer, long);
  const v = await openViewer(newDevice, relay, links);
  await expect(tafel(v, 'E1')).toBeVisible();
  const overflow = () => v.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await tafel(v, 'E1').getByTestId('alle-tore').click();
  await expect(v.getByTestId('torliste')).toContainText('Nr. 10 Langername-Doppelname (Gegner)');
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test('006 FR-L12 FR-L18 026 US1-S7 US2-S8 bei 320 pt Namen nicht zusammengedrückt, Heim zuerst', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  onMatchday(relay);
  // Befund 07.11.2026: "noch nicht angepfiffen" drückte die Namen auf wenige Buchstaben zusammen.
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: T, opp: 'FC Stuttgart', clock: [], goals: [] }));
  const v = await openViewer(newDevice, relay, links);
  await v.setViewportSize({ width: 320, height: 640 });
  // 026: ein nicht angepfiffenes Spiel steht als Zeile unter "Gleich"; die Spielseite zeigt "–:–" statt "0:0"
  const row = zeile(v, 'E1');
  await expect(row).toContainText('Feuerbach E1');
  await expect(row.getByTestId('zeile-detail')).toHaveText('gegen FC Stuttgart');
  await row.click();
  const t = v.getByTestId('spielseite').getByTestId('tafel');
  await expect(t.getByTestId('tafel-stand')).toHaveText('–:–');
  await expect(t.getByTestId('tafel-marke')).toHaveText('Noch nicht angepfiffen');
  const names = t.locator('.tafel__name');
  await expect(names).toHaveText(['Feuerbach E1', 'FC Stuttgart']);
  for (const box of await Promise.all((await names.all()).map((n) => n.boundingBox())))
    expect(box?.height ?? 99).toBeLessThanOrEqual(30); // eine Zeile
  const overflow = await v.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
