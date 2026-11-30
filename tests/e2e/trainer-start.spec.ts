import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, flushWrites, test } from './fixtures';
import { forward, MIN, startGame } from './helpers';
import { asPath, createLive, pasteLink, type LiveLinks } from './live-helpers';
import { inView, iphoneSe, noHorizontalScroll, zoom200 } from './spieltag-helpers';
import {
  buttonsOf,
  e1Live,
  e2Live,
  e3Live,
  ended,
  expectTafel,
  expectWappen,
  startLayout,
  transmit,
} from './start-layout';

/**
 * Spec 028 US1: Live-Tafel im Kopfbereich des Starts eines gekoppelten Trainer-Handys. Handy A (Organisator) legt den
 * Live-Spieltag an, Handy B hat den Trainer-Link eingefügt; ein anderes Trainer-Handy (hier per `transmit` nachgebildet)
 * tickert E2 ("Paul"). Fiktive Namen: Max, Ben, Tom, Leo, Paul; Trainer "Jonas".
 */

// Service Worker blockieren, damit WebKit die Anfragen an den Vermittlungsdienst durch den Nachbau leitet (fixtures.ts).
test.use({ serviceWorkers: 'block' });
// Spiele gelten nur für heute (Spec 006 FR-L16): Uhren auf heute 12 Uhr.
test.use({ midday: true });

type Phones = { links: LiveLinks; b: Page };

/** A legt E1, E2 und E3 als Live-Spieltag an; B ist ein Trainer-Handy ohne eigenes Spiel. */
async function phones(
  page: Page,
  recorded: Parameters<typeof createLive>[1],
  newDevice: () => Promise<Page>,
): Promise<Phones> {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'] });
  const b = await newDevice();
  await pasteLink(b, links.trainer);
  return { links, b };
}

const order = (p: Page): Promise<(string | null)[]> =>
  p.locator('.start__actions > *').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));

/** Kurz warten, damit der Start den ersten Stand vom Dienst bekommt (Takt des Empfängers). */
const settle = (p: Page): Promise<void> => p.clock.runFor(3_000);

test('028 US1-S1 US1-S17 ohne laufendes Spiel stehen Wappen und Vereinsname, die Knöpfe wie in der Tabelle', async ({
  page,
  recorded,
  newDevice,
}) => {
  const { b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await expect(b.getByTestId('btn-new-game')).toBeVisible();
  await settle(b);
  await expectWappen(b);
  await expect(b.getByText('Sportvg Feuerbach', { exact: true })).toBeVisible();
  // Tabelle "Start-Angebote": Neues Spiel, Spiele verfolgen, Eltern live zuschauen lassen, Installationshinweis (Browser)
  // Die Angebote werden nachgeladen: auf den vollständigen Endzustand warten, nicht auf einen Zwischenstand.
  await expect.poll(() => order(b)).toEqual(['btn-new-game', 'start-follow', 'start-live-quick', 'start-install-hint']);
  await expect(b.getByTestId('start-follow-line')).toHaveText('Unser Spieltag · E1, E2, E3');
  // FR-C07: nirgends ein "<Mannschaft> übernehmen"
  await expect(b.locator('[data-testid^="start-take-"]')).toHaveCount(0);
  await expect(b.getByRole('button', { name: /übernehmen/ })).toHaveCount(0);
});

test('028 US1-S2 US1-S6 FR-C03 Tafel mit Marke, Phase, Namen, Stand, "Paul tickert" und "Zuschauen"; "Zuschauen" öffnet die Spielseite', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await settle(b);
  await transmit(relay, links, e2Live(relay));
  await expectTafel(b);

  const tafel = b.getByTestId('tafel');
  await expect(tafel.getByTestId('tafel-marke')).toHaveText('Live');
  await expect(tafel.getByTestId('tafel-phase')).toHaveText("2. Halbzeit · 14'");
  await expect(tafel.getByTestId('tafel-heim')).toHaveText('Feuerbach E2');
  await expect(tafel.getByTestId('tafel-stand')).toHaveText('2:1');
  await expect(tafel.getByTestId('tafel-gast')).toHaveText('TSV Musterstadt');
  const line = tafel.getByTestId('tafel-zeile');
  await expect(line).toHaveText('Paul tickert · gerade aktualisiert');
  await expect(line.locator('.ticker-tag')).toHaveText('Paul');
  // Das Wappen ist weg (nicht nur verdeckt) und kein "E2 übernehmen" steht da (FR-C07).
  await expect(b.getByAltText('Wappen der Sportvg Feuerbach')).toBeHidden();
  await expect(b.getByRole('button', { name: /übernehmen/ })).toHaveCount(0);

  // "Zuschauen": mindestens 64 pt hoch, ganze Breite der Knopfspalte
  const watch = b.getByTestId('start-zuschauen');
  await expect(watch).toHaveText('Zuschauen');
  const box = await watch.boundingBox();
  const col = await b.getByTestId('btn-new-game').boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
  // die Tafel (Rahmen 2 pt) steht in der Knopfspalte, der Knopf füllt sie bis auf den Rahmen
  expect(Math.abs((box?.x ?? 0) - 2 - (col?.x ?? 0))).toBeLessThanOrEqual(0.5);
  expect(Math.abs((box?.width ?? 0) + 4 - (col?.width ?? 0))).toBeLessThanOrEqual(0.5);

  // US1-S6
  await watch.click();
  await expect(b).toHaveURL(/#\/live-spieltag\/tore\/E2\/spiel-e2\/start$/);
  await expect(b.getByTestId('spielseite')).toBeVisible();
});

test('028 US1-S4 FR-C07 auch nach 35 Minuten ohne Meldung kein "E2 übernehmen", die Tafel warnt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  // Die Meldung ist 35 Minuten alt (Akku des tickernden Handys leer): Serverzeit der Meldung vor 35 Minuten.
  const base = relay.offsetMs;
  relay.offsetMs = base - 35 * MIN;
  await transmit(relay, links, e2Live(relay, { minutes: 45 }));
  relay.offsetMs = base;
  await b.goto('./');
  await settle(b);
  await expectTafel(b);
  const line = b.getByTestId('tafel').getByTestId('tafel-zeile');
  await expect(line).toHaveText('Paul tickert · Seit 35 Min keine Meldung vom Spielfeld');
  await expect(line).toHaveClass(/tafel__line--warn/);
  await expect(line.locator('svg.tafel__icon--no-signal')).toHaveCount(1);
  await expect(b.locator('[data-testid^="start-take-"]')).toHaveCount(0);
  await expect(b.getByRole('button', { name: /übernehmen/ })).toHaveCount(0);
  await expect(b.getByTestId('start-zuschauen')).toBeEnabled();
});

test('028 US1-S5 FR-C04 Trainer Jonas tickert, mit und ohne hinterlegten Namen; ältere Handys ohne Angabe', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await settle(b);
  const line = b.getByTestId('tafel').getByTestId('tafel-zeile');
  await transmit(relay, links, e2Live(relay, { by: 'Jonas', tr: 1 }));
  await expect(line).toHaveText('Trainer Jonas tickert · gerade aktualisiert');
  await expect(line.locator('.ticker-tag')).toHaveText('Trainer Jonas');
  await transmit(relay, links, e2Live(relay, { by: undefined, tr: 1, sentAt: Date.now() + relay.offsetMs + 1_000 }));
  await expect(line).toHaveText('Trainer tickert · gerade aktualisiert');
  // Ohne Namen und ohne Kennzeichen (ältere Handys) steht nur der Teil nach "·" (Spec 026 US1-S13); die Tafel bleibt.
  await transmit(relay, links, e2Live(relay, { by: undefined, sentAt: Date.now() + relay.offsetMs + 2_000 }));
  await expect(line).toHaveText('gerade aktualisiert');
  await expect(line.locator('.ticker-tag')).toHaveCount(0);
});

test('028 US1-S7 US1-S8 FR-C05 mehrere Spiele: Sammeltafel mit Zählung, zwei Zeilen und "Zum Spieltag"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await settle(b);
  await transmit(relay, links, e1Live(relay));
  await transmit(relay, links, e2Live(relay));
  const sammel = b.getByTestId('start-sammeltafel');
  await expect(sammel).toBeVisible();
  // S7: Marke "Live", Kopfzeile, zwei Zeilen in der Reihenfolge des Spieltags (E1 vor E2), Knopf
  await expect(sammel.locator('.tafel__mark')).toHaveText('Live');
  await expect(b.getByTestId('start-sammel-kopf')).toHaveText('2 Spiele laufen');
  await expect(b.getByTestId('start-sammel-zeilen').locator('li')).toHaveText([
    "Feuerbach E1 0:0 FV Zuffenhausen · 6'",
    "Feuerbach E2 2:1 TSV Musterstadt · 14'",
  ]);
  await expect(b.getByTestId('tafel')).toHaveCount(0);
  const go = b.getByTestId('start-zum-spieltag');
  await expect(go).toHaveText('Zum Spieltag');
  expect((await go.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(64);
  await expect(b.getByTestId('start-follow-line')).toHaveText('Unser Spieltag · E1, E2, E3 · 2 laufen');

  // S8: drei Spiele, weiter zwei Zeilen
  await transmit(relay, links, e3Live(relay));
  await expect(b.getByTestId('start-sammel-kopf')).toHaveText('3 Spiele laufen');
  await expect(b.getByTestId('start-sammel-zeilen').locator('li')).toHaveCount(2);
  await expect(b.getByTestId('start-follow-line')).toHaveText('Unser Spieltag · E1, E2, E3 · 3 laufen');

  // "Zum Spieltag" öffnet den Spieltag in der App (028 US3)
  await go.click();
  await expect(b.getByTestId('spieltag')).toBeVisible();
  await expect(b.getByTestId('spieltag-titel')).toHaveText('Spieltag');
});

test('028 US1-S9 das eigene Spiel steht nie in der Tafel: Wappen und "Spiel fortsetzen", ein fremdes Spiel zeigt die Tafel', async ({
  page,
  recorded,
  relay,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await startGame(page, { ownTeam: 'Sportvg Feuerbach E1', opponent: 'SKV Rutesheim' });
  await forward(page, 3 * MIN);
  await page.clock.runFor(6_000);
  await page.goto('./');
  await settle(page);
  await expect(page.getByTestId('btn-continue')).toHaveText('Spiel fortsetzen: SKV Rutesheim');
  await expectWappen(page);
  await expect(page.getByTestId('start-follow-line')).toHaveText('Unser Spieltag · E1, E2');

  // zusätzlich läuft E2 auf einem anderen Handy: die Tafel zeigt nur dieses, "Spiel fortsetzen" bleibt
  await transmit(relay, links, e2Live(relay));
  await expectTafel(page);
  await expect(page.getByTestId('tafel')).toHaveAttribute('data-team', 'E2');
  await expect(page.getByTestId('btn-continue')).toHaveText('Spiel fortsetzen: SKV Rutesheim');
  await expect(page.getByTestId('start-follow-line')).toHaveText('Unser Spieltag · E1, E2 · 1 läuft');
});

test('028 US1-S10 FR-C08 endet das Spiel, verschwindet die Tafel ohne Neuladen und ohne Verschiebung', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await settle(b);
  const before = buttonsOf(await startLayout(b));
  await transmit(relay, links, e2Live(relay));
  await transmit(relay, links, e1Live(relay));
  await expect(b.getByTestId('start-sammeltafel')).toBeVisible();
  expect(buttonsOf(await startLayout(b))).toEqual(before);
  // E1 endet: die Sammeltafel wird zur einzelnen Tafel
  await transmit(relay, links, ended(relay, 'E1', 'FV Zuffenhausen', 'spiel-e1'));
  await expect(b.getByTestId('tafel')).toHaveAttribute('data-team', 'E2');
  await expect(b.getByTestId('start-sammeltafel')).toHaveCount(0);
  expect(buttonsOf(await startLayout(b))).toEqual(before);
  // E2 endet: das Wappen kehrt zurück
  await transmit(relay, links, ended(relay, 'E2', 'TSV Musterstadt', 'spiel-e2'));
  await expectWappen(b);
  expect(buttonsOf(await startLayout(b))).toEqual(before);
  await expect(b.getByTestId('start-follow-line')).toHaveText('Unser Spieltag · E1, E2, E3');
});

for (const { name, size } of [
  { name: 'Standardschrift', size: iphoneSe },
  { name: '200 % Schrift', size: zoom200 },
]) {
  test(`028 US1-S10b FR-C02 ${name}: lädt der Live-Teil langsam nach, springt "Neues Spiel" nicht`, async ({
    page,
    recorded,
    newDevice,
  }) => {
    const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'] });
    // Gerät 1 wird nur gekoppelt; sein Zustand (auch IndexedDB) wandert auf Gerät 2. Dort wurde `live-start` nie geladen
    // (WebKit behält Module sonst über Neuladen hinweg, auch trotz Sperre): ein frischer Kontext hat keinen Speicher.
    const setup = await newDevice();
    await pasteLink(setup, links.trainer);
    await flushWrites(setup);
    const state = await setup.context().storageState({ indexedDB: true });
    const b = await newDevice(state);
    await size(b);
    // Die Sperre steht vor der ersten Navigation von Gerät 2.
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    await b.context().route(/live-start-.*\.js/, async (route) => {
      await gate;
      await route.continue();
    });
    // Nicht auf "load" warten: WebKit zählt das vorab geladene, hier zurückgehaltene Modul zum Laden der Seite.
    await b.goto('./', { waitUntil: 'commit' });
    await expect(b.getByTestId('btn-new-game')).toBeVisible();
    // Platzhalter stehen schon, der Live-Teil (Knopf "Spiele verfolgen") fehlt noch
    await expect(b.locator('.start__ghost')).toHaveCount(1);
    await expect(b.getByTestId('start-follow')).toHaveCount(0);
    const early = await b.getByTestId('btn-new-game').boundingBox();
    release();
    await expect(b.getByTestId('start-follow')).toBeVisible();
    const late = await b.getByTestId('btn-new-game').boundingBox();
    expect(late?.y).toBe(early?.y);
  });
}

test('028 US1-S11 FR-C09 Netz weg: die Tafel bleibt mit "Keine Verbindung · Stand von …", "Zuschauen" bedienbar; Netz zurück', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await settle(b);
  await transmit(relay, links, e2Live(relay));
  await expectTafel(b);
  const before = buttonsOf(await startLayout(b));

  relay.fail = true;
  await b.clock.runFor(30_000);
  const line = b.getByTestId('tafel').getByTestId('tafel-zeile');
  await expect(line).toHaveText(/^Keine Verbindung · Stand von \d\d:\d\d Uhr$/);
  await expect(line).toHaveClass(/tafel__line--alert/);
  // ohne Namen des Tickernden, ohne Alter und ohne Warnung
  await expect(line).not.toContainText('Paul');
  await expect(b.getByTestId('tafel-stand')).toHaveText('2:1');
  expect(buttonsOf(await startLayout(b))).toEqual(before);
  // "Zuschauen" öffnet den letzten Stand
  await b.getByTestId('start-zuschauen').click();
  await expect(b.getByTestId('spielseite')).toBeVisible();
  await expect(b.getByTestId('tafel-stand')).toHaveText('2:1');
  await b.getByTestId('spielseite-zurueck').click();
  await expect(b.getByTestId('btn-new-game')).toBeVisible();

  // Netz zurück: ohne Neuladen wieder "Paul tickert"
  relay.fail = false;
  await b.clock.runFor(60_000);
  await expect(b.getByTestId('tafel').getByTestId('tafel-zeile')).toContainText('Paul tickert');
});

test('028 US1-S11 FR-C09 App im Hintergrund, Netz weg, wieder sichtbar: die Tafel steht mit "Keine Verbindung · Stand von …"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await settle(b);
  await transmit(relay, links, e2Live(relay));
  await expectTafel(b);
  const before = buttonsOf(await startLayout(b));
  const visibility = (state: 'hidden' | 'visible'): Promise<void> =>
    b.evaluate((v) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await visibility('hidden');
  relay.fail = true;
  await b.clock.runFor(10_000);
  await visibility('visible');
  await b.clock.runFor(10_000);
  await expectTafel(b);
  await expect(b.getByTestId('tafel').getByTestId('tafel-zeile')).toHaveText(
    /^Keine Verbindung · Stand von \d\d:\d\d Uhr$/,
  );
  await expect(b.getByTestId('start-zuschauen')).toBeEnabled();
  expect(buttonsOf(await startLayout(b))).toEqual(before);
});

test('028 US1-S12 FR-C09 Start ohne Netz: das Wappen steht, die Knöpfe sind sofort bedienbar (kein gemerkter Stand)', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  // B hat den Stand von E2 beim ersten Start gesehen (gemerkt), startet danach ohne Netz.
  await b.goto('./');
  await settle(b);
  await expectTafel(b);
  relay.fail = true;
  await b.goto('./');
  await expect(b.getByTestId('btn-new-game')).toBeEnabled();
  await expect(b.getByTestId('start-follow')).toBeVisible();
  await b.clock.runFor(30_000);
  await expectWappen(b);
  await expect(b.getByTestId('btn-new-game')).toBeEnabled();
  await expect(b.getByTestId('start-follow-line')).toHaveText('Unser Spieltag · E1, E2, E3');
});

test('028 US1-S13 SC-028-07 FR-C10 ohne Kopplung zeigt der Start nie eine Tafel und baut keine Verbindung auf', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await transmit(relay, links, e2Live(relay));

  // kein Live-Spieltag
  const none = await newDevice();
  let sockets = 0;
  none.on('websocket', () => sockets++);
  await none.goto('./');
  await none.clock.runFor(10_000);
  await expectWappen(none);
  await expect(none.getByTestId('start-head')).toBeVisible();
  expect(sockets).toBe(0);

  // nur ein gemerkter Link für Eltern (geöffnet im Torticker), Spieltag in der App
  const viewer = await newDevice();
  // Mit eigenem Spiel (sonst öffnet der Start den gemerkten Link selbst, Spec 006 R-L6).
  await startGame(viewer, { ownTeam: 'Sportvg Feuerbach E1', opponent: 'FC Musterdorf' });
  await viewer.goto(asPath(links.viewer));
  await expect(viewer.getByTestId('spieltag')).toBeVisible();
  // Der Spieltag in der App hörte mit; ab dem Start (neue Seite) darf keine weitere Verbindung entstehen.
  let viewerSockets = 0;
  await viewer.goto('./');
  viewer.on('websocket', () => viewerSockets++);
  await expect(viewer.getByTestId('start-follow')).toBeVisible();
  await viewer.clock.runFor(10_000);
  await expectWappen(viewer);
  await expect(viewer.getByTestId('start-follow-line')).toHaveText('Unser Spieltag');
  expect(viewerSockets).toBe(0);
});

test('028 US1-S16 FR-C12 Screenreader: Bereich "Läuft gerade", Knopf "Zuschauen: …", keine Ansage bei Standänderung, Platzhalter unsichtbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await settle(b);
  await transmit(relay, links, e2Live(relay));
  await expectTafel(b);
  await expect(b.getByRole('region', { name: 'Läuft gerade' })).toBeVisible();
  await expect(b.getByRole('button', { name: 'Zuschauen: Feuerbach E2 gegen TSV Musterstadt' })).toBeVisible();
  // keine Live-Region im Kopfbereich, auch nicht bei einem neuen Tor
  await expect(
    b.locator('[data-testid="start-head"] [aria-live], [data-testid="start-head"] [role="status"]'),
  ).toHaveCount(0);
  await transmit(
    relay,
    links,
    e2Live(relay, {
      sentAt: Date.now() + relay.offsetMs + 2_000,
      goals: [
        ...(e2Live(relay).goals as unknown[]),
        { side: 'own', minute: 13, stoppage: null, section: 2, who: 'Leo', penalty: false, ownGoal: false },
      ],
    }),
  );
  await expect(b.getByTestId('tafel-stand')).toHaveText('3:1');
  await expect(
    b.locator('[data-testid="start-head"] [aria-live], [data-testid="start-head"] [role="status"]'),
  ).toHaveCount(0);
  // die Platzhalter sind verborgen, inaktiv und ohne Kennungen
  const ghost = b.locator('.start__ghost');
  await expect(ghost).toHaveAttribute('aria-hidden', 'true');
  await expect(ghost).toHaveAttribute('inert', /.*/);
  expect(await ghost.locator('[id], [data-testid]').count()).toBe(0);
  expect(await ghost.evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden');
});

test('028 US1-S18 FR-C11 "Spiele verfolgen" nennt "· 1 läuft" bzw. "· 2 laufen", sonst nichts dazu', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await settle(b);
  const line = b.getByTestId('start-follow-line');
  await expect(line).toHaveText('Unser Spieltag · E1, E2, E3');
  await transmit(relay, links, e2Live(relay));
  await expect(line).toHaveText('Unser Spieltag · E1, E2, E3 · 1 läuft');
  await transmit(relay, links, e1Live(relay));
  await expect(line).toHaveText('Unser Spieltag · E1, E2, E3 · 2 laufen');
});

/* ---------- Lage der Knöpfe: Spec 018 E3, SC-028-01 ---------- */

const modes = [
  { name: 'Standardschrift', size: undefined },
  { name: '200 % Schrift', size: zoom200 },
] as const;

for (const mode of modes) {
  test(`028 US1-S3 US1-S14 SC-028-01 Lage der Knöpfe ist mit Wappen, Tafel und Sammeltafel identisch, auch beim Wechsel (${mode.name})`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    test.slow();
    const { links, b } = await phones(page, recorded, newDevice);
    if (mode.size) await mode.size(b);
    await b.goto('./');
    await expect(b.getByTestId('start-follow')).toBeVisible();
    await settle(b);

    // Wappen
    const crest = await startLayout(b);
    // einzelne Tafel (Wechsel ohne Neuladen)
    await transmit(relay, links, e2Live(relay));
    await expectTafel(b);
    const single = await startLayout(b);
    // Sammeltafel
    await transmit(relay, links, e1Live(relay));
    await expect(b.getByTestId('start-sammeltafel')).toBeVisible();
    const group = await startLayout(b);
    // zurück zur einzelnen Tafel und zum Wappen
    await transmit(relay, links, ended(relay, 'E1', 'FV Zuffenhausen', 'spiel-e1'));
    await expect(b.getByTestId('start-sammeltafel')).toHaveCount(0);
    const again = await startLayout(b);
    await transmit(relay, links, ended(relay, 'E2', 'TSV Musterstadt', 'spiel-e2'));
    await expectWappen(b);
    const back = await startLayout(b);

    // Abweichung 0 pt: Lage und Größe jedes Knopfes und Höhe des Kopfbereichs
    for (const state of [single, group, again, back]) expect(state).toEqual(crest);
    await noHorizontalScroll(b);

    if (mode.size) {
      // US1-S14: gestapelt ohne Phasenzeile; "Neues Spiel" ist durch Scrollen erreichbar
      await transmit(relay, links, e2Live(relay));
      await expectTafel(b);
      await expect(b.getByTestId('tafel-phase')).toBeHidden();
      await expect(b.getByTestId('tafel-heim')).toBeVisible();
      await expect(b.getByTestId('tafel-stand')).toBeVisible();
      await expect(b.getByTestId('tafel-gast')).toBeVisible();
      await expect(b.getByTestId('start-zuschauen')).toBeVisible();
      await b.getByTestId('btn-new-game').scrollIntoViewIfNeeded();
      await expect(b.getByTestId('btn-new-game')).toBeInViewport();
      // Sammeltafel ohne Stand-Zeilen, Kopfzeile und Knopf bleiben
      await transmit(relay, links, e1Live(relay));
      await expect(b.getByTestId('start-sammeltafel')).toBeVisible();
      await expect(b.getByTestId('start-sammel-zeilen')).toBeHidden();
      await expect(b.getByTestId('start-sammel-kopf')).toBeVisible();
      await expect(b.getByTestId('start-zum-spieltag')).toBeVisible();
      await noHorizontalScroll(b);
    }
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`028 US1-S15 SC-028-03 iPhone SE: Tafel mit "Zuschauen", "Neues Spiel", "Spiele verfolgen" und "Eltern live zuschauen lassen" ohne Scrollen (${scheme === 'light' ? 'hell' : 'dunkel'})`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const { links, b } = await phones(page, recorded, newDevice);
    await b.emulateMedia({ colorScheme: scheme });
    await iphoneSe(b);
    await b.goto('./');
    await settle(b);
    await transmit(relay, links, e2Live(relay));
    await expectTafel(b);
    for (const id of ['start-zuschauen', 'btn-new-game', 'start-follow', 'start-live-quick'])
      expect(await inView(b, b.getByTestId(id)), `${id} ohne Scrollen sichtbar`).toBe(true);
    // Spec 018 SC-004: auch die Sammeltafel
    await transmit(relay, links, e1Live(relay));
    await expect(b.getByTestId('start-sammeltafel')).toBeVisible();
    for (const id of ['start-zum-spieltag', 'btn-new-game', 'start-follow', 'start-live-quick'])
      expect(await inView(b, b.getByTestId(id)), `${id} ohne Scrollen sichtbar`).toBe(true);
  });

  test(`028 US1-S16 SC-028-08 axe: Start mit Tafel und mit Sammeltafel ohne Verstöße (${scheme === 'light' ? 'hell' : 'dunkel'})`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const { links, b } = await phones(page, recorded, newDevice);
    await b.emulateMedia({ colorScheme: scheme });
    await b.goto('./');
    await settle(b);
    await transmit(relay, links, e2Live(relay));
    await expectTafel(b);
    expect((await new AxeBuilder({ page: b }).analyze()).violations).toEqual([]);
    await transmit(relay, links, e1Live(relay));
    await expect(b.getByTestId('start-sammeltafel')).toBeVisible();
    expect((await new AxeBuilder({ page: b }).analyze()).violations).toEqual([]);
    relay.fail = true;
    await b.clock.runFor(30_000);
    await expect(b.getByTestId('tafel-zeile')).toContainText('Keine Verbindung');
    expect((await new AxeBuilder({ page: b }).analyze()).violations).toEqual([]);
  });
}

// Sammeltafel offline (FR-C05, FR-C09): statt der Stand-Zeilen die Zeile "Keine Verbindung · Stand von …"
test('028 US1-S7 US1-S11 FR-C05 FR-C09 die Sammeltafel trägt offline die Zeile "Keine Verbindung · Stand von …" statt der Stand-Zeilen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await b.goto('./');
  await settle(b);
  await transmit(relay, links, e1Live(relay));
  await transmit(relay, links, e2Live(relay));
  await expect(b.getByTestId('start-sammeltafel')).toBeVisible();
  relay.fail = true;
  await b.clock.runFor(30_000);
  await expect(b.getByTestId('start-sammeltafel').getByTestId('tafel-zeile')).toHaveText(
    /^Keine Verbindung · Stand von \d\d:\d\d Uhr$/,
  );
  await expect(b.getByTestId('start-sammel-zeilen')).toHaveCount(0);
  await expect(b.getByTestId('start-zum-spieltag')).toBeEnabled();
});
