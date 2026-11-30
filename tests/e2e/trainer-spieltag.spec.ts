import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, middayToday, test } from './fixtures';
import { confirmYes, startGame } from './helpers';
import {
  asPath,
  createLive,
  openTrainerSection,
  pasteLink,
  recordedOf,
  sendPlan,
  type LiveLinks,
} from './live-helpers';
import {
  abschnitt,
  height,
  iphoneSe,
  noHorizontalScroll,
  planGame,
  spieltag,
  tafel,
  zeile,
  zoom200,
} from './spieltag-helpers';
import { e2Live, ended, transmit } from './start-layout';

/**
 * Spec 028 US3 und US6-S6: "Spiele verfolgen" zeigt den Spieltag aus Spec 026 in der App der Trainer. Handy A
 * (Organisator) legt den Live-Spieltag an, Handy B ist ein Trainer-Handy (Trainer-Link eingefügt); Paul tickert E2 auf
 * einem anderen Handy (`transmit`). Fiktive Namen: Max, Ben, Tom, Leo, Paul.
 */

test.use({ serviceWorkers: 'block' });
// Spiele gelten nur für heute (Spec 006 FR-L16): Uhren auf heute 12 Uhr.
test.use({ midday: true });

const DAY = 24 * 60 * 60_000;
/** Datum "JJJJ-MM-TT" in Berlin, `days` Tage nach heute. */
const berlinDate = (days = 0): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(middayToday() + days * DAY);

const settle = (p: Page): Promise<void> => p.clock.runFor(3_000);

/** A legt E1, E2 und E3 an (optional mit Titel), B ist ein Trainer-Handy. */
async function phones(
  page: Page,
  recorded: Parameters<typeof createLive>[1],
  newDevice: () => Promise<Page>,
  o: { title?: string; scheme?: 'light' | 'dark' } = {},
): Promise<{ links: LiveLinks; b: Page }> {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'], title: o.title });
  const b = await newDevice();
  if (o.scheme) await b.emulateMedia({ colorScheme: o.scheme });
  await pasteLink(b, links.trainer);
  return { links, b };
}

/** Start → "Spiele verfolgen". */
async function follow(b: Page): Promise<void> {
  await b.goto('./');
  await settle(b);
  await b.getByTestId('start-follow').click();
  await expect(spieltag(b)).toBeVisible();
  await settle(b);
}

/** Heute: E2 läuft (Paul), E3 ist beendet, E1 spielt in 20 Minuten (Spielplan). */
async function scene(relay: Parameters<typeof transmit>[0], links: LiveLinks): Promise<void> {
  await transmit(relay, links, e2Live(relay));
  await transmit(relay, links, ended(relay, 'E3', 'SV Beispielhausen'));
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'p1', team: 'E1', date: berlinDate(), time: '12:20', opp: 'FC Musterdorf' }),
  ]);
}

test('028 US3-S1 US3-S2 US6-S3 US6-S6 FR-C28 "Spiele verfolgen" öffnet den Spieltag mit "‹ Start", Titel "Spieltag", Anlass und Leiste', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice, { title: 'Hallenturnier' });
  await scene(relay, links);
  await follow(b);
  await expect(b).toHaveURL(/#\/live-spieltag\/dashboard$/);

  // US3-S1, US6-S6: Seitentitel "Spieltag", der Titel des Live-Spieltags steht als Anlass in der Unterzeile
  await expect(b.getByRole('heading', { level: 1 })).toHaveText('Spieltag');
  await expect(b.getByTestId('spieltag-datum')).toHaveText(/^\w\w, \d\d\.\d\d\. · Hallenturnier$/);
  await expect(b.getByRole('heading', { name: 'Spiele verfolgen' })).toHaveCount(0);
  const back = b.getByTestId('spieltag-zurueck');
  await expect(back).toHaveText('‹ Start');
  expect(await height(back)).toBeGreaterThanOrEqual(64);
  // Filter und Abschnitte wie in Spec 026
  await expect(b.getByTestId('filter-E2')).toBeVisible();
  await expect(abschnitt(b, 'jetzt')).toBeVisible();
  await expect(abschnitt(b, 'gleich')).toBeVisible();
  await expect(b.getByTestId('selbst-tickern')).toContainText('Spiel nicht dabei? Selbst tickern');
  await expect(abschnitt(b, 'vorbei')).toBeVisible();
  const order = await spieltag(b)
    .locator('[data-testid^="abschnitt-"], [data-testid="selbst-tickern"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  expect(order).toEqual(['abschnitt-jetzt', 'abschnitt-gleich', 'selbst-tickern', 'abschnitt-vorbei']);

  // US3-S2: Leiste mit markiertem "Spiel", kein "Ton", kein "Teilen", keine Hilfe im Kopf
  await expect(b.getByTestId('nav')).toBeVisible();
  await expect(b.getByTestId('nav-game')).toHaveAttribute('aria-current', 'page');
  await expect(b.getByTestId('ton')).toHaveCount(0);
  await expect(b.getByTestId('kopf-teilen')).toHaveCount(0);
  await expect(b.getByTestId('kopf-hilfe')).toHaveCount(0);
  await expect(b.getByTestId('spieltag-kopf').getByRole('button')).toHaveCount(0);
  // US6-S3: der Startknopf heißt weiter "Spiele verfolgen"; "‹ Start" und "Spiel" führen zum Start
  await back.click();
  await expect(b.getByTestId('start-follow')).toContainText('Spiele verfolgen');
  await b.getByTestId('start-follow').click();
  await expect(spieltag(b)).toBeVisible();
  await b.getByTestId('nav-game').click();
  await expect(b.getByTestId('btn-new-game')).toBeVisible();
});

test('028 US3-S3 US3-S4 FR-C30 kein "Ich tickere dieses Spiel"; "Selbst tickern" öffnet "Neues Spiel" der Trainer', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await scene(relay, links);
  await follow(b);
  // S3: E1 spielt in 20 Minuten, niemand tickert: auf dem Trainer-Handy kein Ticker-Knopf
  await expect(zeile(b, 'E1')).toContainText('FC Musterdorf');
  await expect(b.getByText('Ich tickere dieses Spiel')).toHaveCount(0);
  await expect(b.locator('[data-testid^="tick-karte-"] .zeile-karte__tick')).toHaveCount(0);
  // S4: "Neues Spiel" der Trainer-Fassung mit Spielplan-Auswahl und Schalter "Live im Spieltag"
  const self = b.getByTestId('selbst-tickern');
  expect(await height(self)).toBeGreaterThanOrEqual(64);
  await self.click();
  await expect(b).toHaveURL(/#\/neu$/);
  await expect(b.getByTestId('new-live-row')).toContainText('Live im Spieltag');
});

test('028 US3-S5 US2-S2 FR-C14 "Alle Tore" öffnet "Zuschauen" mit "‹ Spieltag"; Pfeil und Zurück-Taste führen zum Spieltag', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await scene(relay, links);
  await follow(b);
  const t = tafel(b, 'E2');
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert · gerade aktualisiert');
  // Festlegung 12: kein Zweitknopf "Spiel übernehmen" auf der Tafel
  await expect(t.getByRole('button', { name: /übernehmen/ })).toHaveCount(0);
  await expect(b.getByText('Spiel übernehmen')).toHaveCount(0);

  await t.getByTestId('alle-tore').click();
  await expect(b).toHaveURL(/#\/live-spieltag\/tore\/E2\/spiel-e2\/spieltag$/);
  await expect(b.getByTestId('spielseite-zurueck').first()).toHaveText('‹ Spieltag');
  await expect(b.getByTestId('spielseite-hinweis')).toHaveText('Du schaust zu. Eingreifen nur über „…“.');
  await b.getByTestId('spielseite-zurueck').first().click();
  await expect(spieltag(b)).toBeVisible();
  await expect(b).toHaveURL(/#\/live-spieltag\/dashboard$/);

  // Zurück-Taste des Browsers
  await tafel(b, 'E2').getByTestId('alle-tore').click();
  await expect(b.getByTestId('spielseite')).toBeVisible();
  await b.goBack();
  await expect(spieltag(b)).toBeVisible();
  await expect(b).toHaveURL(/#\/live-spieltag\/dashboard$/);

  // Beendetes Spiel unter "Vorbei": Spielseite ohne Menü
  await zeile(b, 'E3').click();
  await expect(b).toHaveURL(/#\/live-spieltag\/tore\/E3\/spiel-E3\/spieltag$/);
  await expect(b.getByRole('button', { name: 'Spielmenü' })).toHaveCount(0);
});

test('028 US3-S6 US3-S13 FR-C31 027 US4-S2 US4-S3 eigenes Spiel als Tafel "Du tickerst" mit "Weiter tickern"; im Spielbildschirm führt nur die Zeile "andere Spiele" zum Spieltag', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  await startGame(b, { ownTeam: 'Sportvg Feuerbach E1', opponent: 'FC Musterdorf' });
  await expect(b).toHaveURL(/#\/spiel\/[\w-]+$/);
  const gameUrl = b.url();
  await settle(b);

  // S13: Kein Kennzeichen "Live" als Weg; einziger Weg aus dem Spielbildschirm ist die Zeile "andere Spiele"
  await expect(b.getByTestId('live-others')).toBeVisible();
  await expect(b.locator('a[href*="live-spieltag"], [data-testid="live-pill"]')).toHaveCount(1);
  await b.getByTestId('live-others').click();
  await expect(spieltag(b)).toBeVisible();
  await settle(b);

  // S6 (Festlegung 12, mit 027 US4-S2): eigene Tafel unter "Dein Spiel" mit Marke "Du tickerst" und "Weiter
  // tickern", ohne "Alle Tore"; nicht zusätzlich unter "Jetzt" (027 US4-S3)
  const own = b.getByTestId('own-games').locator('[data-testid="tafel"][data-team="E1"]');
  await expect(own.getByTestId('tafel-marke')).toHaveText('Du tickerst');
  const weiter = own.getByRole('button', { name: 'Weiter tickern' });
  await expect(weiter).toBeVisible();
  expect(await height(weiter)).toBeGreaterThanOrEqual(64);
  await expect(own.getByTestId('alle-tore')).toHaveCount(0);
  await expect(b.getByTestId('abschnitt-jetzt').locator('[data-team="E1"]')).toHaveCount(0);
  await expect(tafel(b, 'E2').getByTestId('alle-tore')).toBeVisible();
  await weiter.click();
  await expect(b).toHaveURL(gameUrl);
  await expect(b.getByTestId('btn-goal-own')).toBeVisible();
});

test('028 US3-S7 FR-C32 ohne Verbindung: letzter Stand mit Statuszeile aus Spec 026, alles lesbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await scene(relay, links);
  await follow(b);
  await expect(b.getByTestId('spieltag-status')).toHaveCount(0);
  await expect(b.getByTestId('spieltag-fuss')).toHaveText('Aktualisiert sich von selbst.');
  relay.fail = true;
  const status = b.getByTestId('spieltag-status');
  await expect(status).toHaveAttribute('data-state', 'offline');
  await expect(status).toHaveText(/^Keine Verbindung · Stand von \d\d:\d\d Uhr\. Aktualisiert sich von selbst\.$/);
  await expect(tafel(b, 'E2').getByTestId('tafel-stand')).toHaveText('2:1');
  await expect(zeile(b, 'E3')).toBeVisible();
  await expect(zeile(b, 'E1')).toBeVisible();
  relay.fail = false;
  await b.clock.runFor(5_000);
  await expect(status).toHaveCount(0);
});

test('028 US3-S8 FR-C33 nur gemerkter Link für Eltern: derselbe Spieltag, "Alle Tore" öffnet die Eltern-Spielseite ohne "…"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await transmit(relay, links, e2Live(relay));
  const b = await newDevice();
  // B hat eigene Spiele und öffnet den Link für Eltern im Torticker (Spec 018 US1-S4).
  await startGame(b, { ownTeam: 'Sportvg Feuerbach E1', opponent: 'FC Musterdorf' });
  await b.goto(asPath(links.viewer));
  await expect(spieltag(b)).toBeVisible();
  await b.goto('./');
  await b.getByTestId('start-follow').click();
  await expect(b).toHaveURL(/#\/live-spieltag\/dashboard$/);
  await expect(b.getByTestId('spieltag-titel')).toHaveText('Spieltag');
  await expect(b.getByTestId('nav-game')).toHaveAttribute('aria-current', 'page');
  // Nicht gekoppelt: kein "Selbst tickern" in den Live-Spieltag
  await expect(b.getByTestId('selbst-tickern')).toHaveCount(0);

  await tafel(b, 'E2').getByTestId('alle-tore').click();
  await expect(b.getByTestId('spielseite')).toBeVisible();
  await expect(b.getByRole('button', { name: 'Spielmenü' })).toHaveCount(0);
  await expect(b.getByTestId('spielseite').getByText('Tore kommen von selbst.')).toBeVisible();
  await expect(b.getByTestId('spielseite-zurueck').first()).toHaveText('‹ Spieltag');
  await b.getByTestId('spielseite-zurueck').first().click();
  await expect(b).toHaveURL(/#\/live-spieltag\/dashboard$/);
  await expect(b.getByTestId('spieltag-titel')).toBeVisible();
});

test('028 US3-S9 020 US5-S6 neu ausgestellt: Hinweis im Spieltag, auf dem Start fehlt "Spiele verfolgen"', async ({
  page,
  recorded,
  newDevice,
}) => {
  const old = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  const b = await newDevice();
  await pasteLink(b, old.trainer);
  await page.goto('./#/live-spieltag');
  await openTrainerSection(page);
  await page.getByTestId('btn-live-reissue').click();
  await confirmYes(page);
  await expect(page.getByTestId('live-reissued')).toBeVisible();

  await b.goto('./#/live-spieltag/dashboard');
  await expect(b.getByTestId('spieltag-retired')).toHaveText(
    '„Unser Spieltag“ wurde neu ausgestellt. Füge den neuen Trainer-Link aus eurer Trainergruppe ein (Mehr → Live für Eltern → Für Trainer).',
  );
  await b.getByTestId('spieltag-zurueck').click();
  await expect(b.getByTestId('start-trainer-card')).toContainText(
    '„Unser Spieltag“ wurde neu ausgestellt. Füge den neuen Trainer-Link ein.',
  );
  await expect(b.getByTestId('start-follow')).toHaveCount(0);
});

test('028 US3-S10 unter der Woche: "Heute kein Spiel für E2" mit "Nächstes Spiel" auch in der App', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'n1', team: 'E2', date: berlinDate(3), time: '10:00', opp: 'SKV Rutesheim' }),
  ]);
  await follow(b);
  await b.getByTestId('filter-E2').click();
  const leer = b.getByTestId('spieltag-leer');
  await expect(leer.getByRole('heading', { level: 2 })).toHaveText('Heute kein Spiel für E2');
  await expect(b.getByTestId('naechstes-spiel')).toContainText('Nächstes Spiel:');
  await expect(b.getByTestId('naechstes-spiel')).toContainText('Feuerbach E2 gegen SKV Rutesheim');
  await expect(abschnitt(b, 'jetzt')).toHaveCount(0);
});

test('028 US3-S11 große Schrift 200 % und iPhone SE: Tafel gestapelt, "‹ Start" und Leiste erreichbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await scene(relay, links);
  await iphoneSe(b);
  await follow(b);
  await noHorizontalScroll(b);
  await expect(b.getByTestId('spieltag-zurueck')).toBeInViewport();
  await expect(b.getByTestId('nav-game')).toBeInViewport();
  await zoom200(b);
  await noHorizontalScroll(b);
  await expect(b.getByTestId('spieltag-zurueck')).toBeInViewport();
  await expect(b.getByTestId('nav-game')).toBeInViewport();
  // Tafel gestapelt: Heim, Stand, Gast untereinander (Spec 026 US1-S5)
  const t = tafel(b, 'E2');
  const top = async (id: string) => (await t.getByTestId(id).boundingBox())?.y ?? -1;
  expect(await top('tafel-stand')).toBeGreaterThan(await top('tafel-heim'));
  expect(await top('tafel-gast')).toBeGreaterThan(await top('tafel-stand'));
  expect(await height(t.getByTestId('alle-tore'))).toBeGreaterThanOrEqual(64);
});

test('028 US3-S12 "Vorbei" und Ansage bei Toren wie bei den Eltern, ohne Ton und Vibration', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await scene(relay, links);
  await follow(b);
  await expect(zeile(b, 'E3')).toContainText('SV Beispielhausen');
  await expect(abschnitt(b, 'vorbei').getByRole('heading', { level: 2 })).toHaveText('Vorbei');
  await b.evaluate(() => {
    const calls: unknown[] = [];
    (window as unknown as { __vib: unknown[] }).__vib = calls;
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p: unknown) => calls.push(p) > 0 });
  });
  // Neues Tor bei E2: Tab-Titel und Ansage (Spec 020 US3), weder Ton noch Vibration (FR-E27)
  const snap = e2Live(relay);
  (snap.goals as unknown[]).push({
    side: 'own',
    minute: 14,
    stoppage: null,
    section: 2,
    who: 'Tom',
    penalty: false,
    ownGoal: false,
  });
  await b.clock.runFor(10_000);
  await transmit(relay, links, { ...snap, sentAt: (snap.sentAt as number) + 10_000 });
  await expect(tafel(b, 'E2').getByTestId('tafel-stand')).toHaveText('3:1');
  await expect.poll(() => b.title()).toBe('Tor! Feuerbach E2 3:1');
  await expect(b.getByTestId('dash-goal-announce')).toHaveText('Tor für Feuerbach E2, 3 zu 1, Tom');
  expect(await b.evaluate(() => (window as unknown as { __vib: unknown[] }).__vib.length)).toBe(0);
  expect(await recordedOf(b)()).toMatchObject({ sounds: 0 });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`028 US3-S1 SC-028-08 FR-C56 Spieltag der Trainer ohne axe-Verstöße (${scheme === 'light' ? 'hell' : 'dunkel'})`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const { links, b } = await phones(page, recorded, newDevice, { scheme, title: 'Hallenturnier' });
    await scene(relay, links);
    await follow(b);
    await expect(tafel(b, 'E2')).toBeVisible();
    const res = await new AxeBuilder({ page: b }).analyze();
    expect(res.violations).toEqual([]);
  });
}
