import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { forward, MIN, startGame } from './helpers';
import { createLive, latestState, leadLinkFor, pasteLink, recordedOf, sendPlan, type LiveLinks } from './live-helpers';
import { height, inView, iphoneSe, noHorizontalScroll, planGame, zoom200 } from './spieltag-helpers';
import { e1Live, e2Live, ended, transmit } from './start-layout';

/**
 * Spec 028 US2: Spielseite "Zuschauen" mit Spielmenü "…" ("Stand als Text teilen", "Spiel übernehmen"). Handy A
 * (Organisator) legt den Live-Spieltag an, Handy B ist ein Trainer-Handy (Trainer-Link eingefügt); Paul tickert E2 auf
 * einem anderen Handy (`transmit`). Fiktive Namen: Max, Ben, Tom, Leo, Paul; Trainer "Jonas" und "Kai".
 */

test.use({ serviceWorkers: 'block' });
// Spiele gelten nur für heute (Spec 006 FR-L16): Uhren auf heute 12 Uhr.
test.use({ midday: true });

type State = Record<string, unknown> & { gameId?: string; h?: number; goals?: unknown[] };

const E2 = 'Sportvg Feuerbach E2';
const TAIL = 'Für einen falschen Torschützen reicht das Korrigieren nach dem Schlusspfiff.';

/** Setzt den Namen des Trainers in den Einstellungen und lädt neu. */
async function nameTrainer(p: Page, name: string): Promise<void> {
  await p.goto('./#/einstellungen');
  const input = p.getByTestId('settings-trainer-name');
  await input.fill(name);
  await input.blur();
  await p.reload();
  await expect(input).toHaveValue(name);
}

/** A legt E1, E2 und E3 an, B ist ein Trainer-Handy (optional mit Namen) ohne eigenes Spiel. */
async function phones(
  page: Page,
  recorded: Parameters<typeof createLive>[1],
  newDevice: () => Promise<Page>,
  o: { name?: string } = {},
): Promise<{ links: LiveLinks; b: Page }> {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'] });
  const b = await newDevice();
  await pasteLink(b, links.trainer);
  if (o.name) await nameTrainer(b, o.name);
  return { links, b };
}

const settle = (p: Page): Promise<void> => p.clock.runFor(3_000);

/** Start → "Zuschauen" (1 Tipp bis zur Spielseite, SC-028-02). */
async function watch(b: Page): Promise<void> {
  await b.goto('./');
  await settle(b);
  await b.getByTestId('start-zuschauen').click();
  await expect(b.getByTestId('spielseite')).toBeVisible();
}

const seite = (b: Page) => b.getByTestId('spielseite');
const menu = (b: Page) => b.getByRole('button', { name: 'Spielmenü' });
const sheet = (b: Page) => b.getByTestId('spielmenue-sheet');
const takeover = (b: Page) => b.getByTestId('spielmenue-uebernehmen');
const detail = (b: Page) => b.getByTestId('spielmenue-uebernehmen-detail');
const dialog = (b: Page) => b.getByTestId('watch-take-dialog');

/** Kein "Das andere Handy" und keine Fürwörter "er" oder "sie" für Menschen (Spec 025 FR-F35). */
async function neutral(l: Locator): Promise<void> {
  const text = await l.innerText();
  expect(text).not.toContain('Das andere Handy');
  expect(text).not.toMatch(/\b(er|sie)\b/i);
}

test('028 US2-S1 US1-S6 FR-C13 Spielseite "Zuschauen": Pfeil, Tafel, Zeile, Torliste, Satz statt "Tore kommen von selbst."', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice, { name: 'Jonas' });
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  await expect(b).toHaveURL(/#\/live-spieltag\/tore\/E2\/spiel-e2\/start$/);

  const back = b.getByTestId('spielseite-zurueck').first();
  await expect(back).toHaveText('‹ Start');
  expect(await height(back)).toBeGreaterThanOrEqual(64);
  const t = seite(b).getByTestId('tafel');
  await expect(t.getByTestId('tafel-marke')).toHaveText('Live');
  await expect(t.getByTestId('tafel-phase')).toHaveText("2. Halbzeit · 14'");
  await expect(t.getByTestId('tafel-stand')).toHaveText('2:1');
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert · gerade aktualisiert');
  // Torliste wie bei den Eltern: neueste zuerst, Halbzeit als Trenner
  await expect(b.getByTestId('torliste').locator('li')).toHaveText([
    "12'MaxVorlage Ben2:1",
    "9'TSV Musterstadt1:1",
    'Halbzeit 1:0',
    "4'TomVorlage Leo1:0",
  ]);
  // Menü oben rechts (mindestens 64 × 64 pt) und der Satz statt "Tore kommen von selbst."
  const box = await menu(b).boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
  await expect(b.getByTestId('spielseite-hinweis')).toHaveText('Du schaust zu. Eingreifen nur über „…“.');
  await expect(seite(b).getByText('Tore kommen von selbst.')).toHaveCount(0);
});

test('028 US2-S15 FR-C22 Spielseite "Zuschauen": kein "Fehler melden", Torliste nicht antippbar, kein Bearbeiten fremder Tore', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice, { name: 'Jonas' });
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  const url = b.url();
  const liste = b.getByTestId('torliste');
  await expect(liste.locator('li').first()).toBeVisible();
  // kein Eintrag "Fehler melden", weder auf der Seite noch im Spielmenü
  await expect(seite(b).getByText('Fehler melden')).toHaveCount(0);
  await expect(seite(b).getByRole('button', { name: /Fehler melden/ })).toHaveCount(0);
  await menu(b).click();
  await expect(sheet(b)).toBeVisible();
  await expect(sheet(b).getByText(/Fehler melden|Tor(e)? bearbeiten/)).toHaveCount(0);
  await sheet(b).getByRole('button', { name: 'Schließen' }).click();
  await expect(sheet(b)).toHaveCount(0);
  // die Torliste ist nicht antippbar: keine Bedienelemente, ein Tipp auf ein Tor ändert nichts
  await expect(liste.locator('button, a, input, [role="button"], [tabindex]')).toHaveCount(0);
  const before = await liste.innerText();
  await liste.locator('li').first().click();
  await expect(b.getByRole('dialog')).toHaveCount(0);
  expect(b.url()).toBe(url);
  expect(await liste.innerText()).toBe(before);
});

test('028 US2-S2 FR-C14 der Pfeil führt dorthin zurück, woher die Seite geöffnet wurde; ebenso die Zurück-Taste', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  await b.getByTestId('spielseite-zurueck').first().click();
  await expect(b.getByTestId('btn-new-game')).toBeVisible();
  await expect(b.getByTestId('start-head')).toBeVisible();
  // Zurück-Taste des Browsers: an dieselbe Stelle
  await b.getByTestId('start-zuschauen').click();
  await expect(seite(b)).toBeVisible();
  await b.goBack();
  await expect(b.getByTestId('btn-new-game')).toBeVisible();

  // Herkunft "Spieltag" (direkte Adresse): Pfeil "‹ Spieltag" führt zum Spieltag; ohne frühere Seite auch nach Neuladen
  await b.goto('./#/live-spieltag/tore/E2/spiel-e2/spieltag');
  await expect(b.getByTestId('spielseite-zurueck').first()).toHaveText('‹ Spieltag');
  await b.getByTestId('spielseite-zurueck').first().click();
  await expect(b.getByTestId('spieltag-titel')).toHaveText('Spieltag');
  await b.goto('./#/live-spieltag/tore/E2/spiel-e2/start');
  await b.reload();
  await expect(b.getByTestId('spielseite-zurueck').first()).toHaveText('‹ Start');
});

test('028 US2-S3 US2-S4 FR-C15 Menü "…": Titel, "Stand als Text teilen" mit Unterzeile, "Spiel übernehmen" mit Beschreibung nach 025 FR-F35', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice, { name: 'Jonas' });
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  await menu(b).click();
  await expect(sheet(b)).toBeVisible();
  await expect(sheet(b)).toHaveAttribute('role', 'dialog');
  await expect(b.getByRole('dialog', { name: 'E2 gegen TSV Musterstadt' })).toBeVisible();
  // Reihenfolge: "Stand als Text teilen" (mit Unterzeile) darüber, "Spiel übernehmen", "Schließen"
  const items = sheet(b).getByRole('button');
  await expect(items).toHaveText([/Stand als Text teilen/, /Spiel übernehmen/, 'Schließen']);
  await expect(b.getByTestId('spielmenue-teilen-detail')).toHaveText('Zwischenstand für WhatsApp');
  for (const item of await items.all()) expect(await height(item)).toBeGreaterThanOrEqual(64);
  // S4: Beschreibung, Name dieses Handys "Trainer Jonas", der Tickende hervorgehoben
  await expect(detail(b)).toHaveText(
    `Paul tickert gerade. Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. ${TAIL}`,
  );
  await expect(detail(b).locator('.ticker-tag')).toHaveText(['Paul', 'Paul']);
  await neutral(detail(b));

  // tickert ein Trainer: "Trainer Kai tickert gerade. Bei Trainer Kai steht danach …"
  await sheet(b).getByRole('button', { name: 'Schließen' }).click();
  await transmit(relay, links, e2Live(relay, { by: 'Kai', tr: 1, sentAt: Date.now() + relay.offsetMs + 1_000 }));
  await expect(seite(b).getByTestId('tafel-zeile')).toContainText('Trainer Kai tickert');
  await menu(b).click();
  await expect(detail(b)).toHaveText(
    `Trainer Kai tickert gerade. Bei Trainer Kai steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. ${TAIL}`,
  );
  await sheet(b).getByRole('button', { name: 'Schließen' }).click();
  // unbekannter Tickender: "Ein anderes Handy tickert gerade. Dort steht danach …"
  await transmit(relay, links, e2Live(relay, { by: undefined, sentAt: Date.now() + relay.offsetMs + 2_000 }));
  await expect(seite(b).getByTestId('tafel-zeile')).toHaveText('gerade aktualisiert');
  await menu(b).click();
  await expect(detail(b)).toHaveText(
    `Ein anderes Handy tickert gerade. Dort steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. ${TAIL}`,
  );
  await expect(detail(b).locator('.ticker-tag')).toHaveCount(0);
  await neutral(detail(b));
});

test('028 US2-S4 ein Trainer-Handy ohne Namen unter "Dein Name": "Trainer tickert jetzt" ohne Namen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  await menu(b).click();
  await expect(detail(b)).toHaveText(
    `Paul tickert gerade. Bei Paul steht danach „Trainer tickert jetzt“, von dort kommt nichts mehr. ${TAIL}`,
  );
});

test('028 US2-S3 iPhone SE: "Schließen" im Menü ohne Scrollen sichtbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice, { name: 'Jonas' });
  await iphoneSe(b);
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  // Der Satz steht gleich unter der Tafel: mindestens 16 px und ohne Scrollen sichtbar
  expect(await inView(b, b.getByTestId('spielseite-hinweis'))).toBe(true);
  expect(
    await b.getByTestId('spielseite-hinweis').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  await menu(b).click();
  expect(await inView(b, sheet(b).getByRole('button', { name: 'Schließen' }))).toBe(true);
  expect(await inView(b, takeover(b))).toBe(true);
});

test('028 US2-S5 FR-C16 "Stand als Text teilen": Zwischenstand-Text wie im eigenen Spiel, ohne Teilen-Menü wird kopiert; nichts wird gespeichert', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  const rec = recordedOf(b);
  const before = (await rec()).shares.length;
  await menu(b).click();
  await b.getByTestId('spielmenue-teilen').click();
  await expect.poll(async () => (await rec()).shares.length).toBe(before + 1);
  const text = (await rec()).shares[before]?.text ?? '';
  expect(text).toContain('*Sportvg Feuerbach E2 2:1 TSV Musterstadt*');
  expect(text).toMatch(/Zwischenstand 1[45]'/);
  // Torschützen wie in der Torliste dieser Seite
  expect(text).toContain('Tom');
  expect(text).toContain('Max');
  expect(text).not.toContain('Paul');
  // Das Spiel wird nicht gespeichert: auf dem Start gibt es weder "Spiel fortsetzen" noch ein eigenes Spiel
  await b.goto('./');
  await settle(b);
  await expect(b.getByTestId('btn-continue')).toHaveCount(0);

  // ohne Teilen-Menü: kopiert und gemeldet wie bisher
  await b.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }));
  await b.getByTestId('start-zuschauen').click();
  await menu(b).click();
  await b.getByTestId('spielmenue-teilen').click();
  await expect(b.getByTestId('watch-msg')).toHaveText('Text in die Zwischenablage kopiert.');
  expect(((await rec()) as { clipboard?: string }).clipboard).toContain('*Sportvg Feuerbach E2 2:1 TSV Musterstadt*');
});

test('028 US2-S6 US2-S8 FR-C18 Rückfrage mit Namen: Wortlaut nach 025 FR-F35 Zeile 1, "Abbrechen" ändert nichts', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice, { name: 'Jonas' });
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  await menu(b).click();
  await takeover(b).click();
  await expect(dialog(b)).toBeVisible();
  await expect(b.getByRole('dialog', { name: 'E2 gegen TSV Musterstadt übernehmen?' })).toBeVisible();
  await expect(b.getByTestId('watch-take-text')).toHaveText(
    "Feuerbach E2 2:1 TSV Musterstadt · 14'. Ab dann sendet nur noch dieses Handy. Paul erfasst nur noch für sich.",
  );
  await expect(b.getByTestId('watch-take-text').locator('.ticker-tag')).toHaveText('Paul');
  await neutral(dialog(b));
  await expect(b.getByTestId('watch-take-yes')).toHaveText('Spiel übernehmen');
  expect(await height(b.getByTestId('watch-take-yes'))).toBeGreaterThanOrEqual(64);
  expect(await height(b.getByTestId('watch-take-cancel'))).toBeGreaterThanOrEqual(64);
  // S8: Abbrechen, nichts ändert sich, die Spielseite bleibt offen
  await b.getByTestId('watch-take-cancel').click();
  await expect(dialog(b)).toHaveCount(0);
  await expect(seite(b)).toBeVisible();
  await expect(b).toHaveURL(/#\/live-spieltag\/tore\/E2\/spiel-e2\/start$/);
});

test('028 US2-S6 FR-C18 Rückfrage bei einem Trainer als Tickendem, mit und ohne Namen, und bei unbekanntem Tickenden', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay, { by: 'Kai', tr: 1 }));
  await watch(b);
  await menu(b).click();
  await takeover(b).click();
  await expect(b.getByTestId('watch-take-text')).toContainText(
    'Ab dann sendet nur noch dieses Handy. Trainer Kai erfasst nur noch für sich.',
  );
  await expect(b.getByTestId('watch-take-text').locator('.ticker-tag')).toHaveText('Trainer Kai');
  await b.getByTestId('watch-take-cancel').click();
  await transmit(relay, links, e2Live(relay, { by: undefined, tr: 1, sentAt: Date.now() + relay.offsetMs + 1_000 }));
  await expect(seite(b).getByTestId('tafel-zeile')).toContainText('Trainer tickert');
  await menu(b).click();
  await takeover(b).click();
  await expect(b.getByTestId('watch-take-text')).toContainText('Trainer erfasst nur noch für sich.');
  await b.getByTestId('watch-take-cancel').click();
  await transmit(relay, links, e2Live(relay, { by: undefined, sentAt: Date.now() + relay.offsetMs + 2_000 }));
  await expect(seite(b).getByTestId('tafel-zeile')).toHaveText('gerade aktualisiert');
  await menu(b).click();
  await takeover(b).click();
  await expect(b.getByTestId('watch-take-text')).toContainText(
    'Ab dann sendet nur noch dieses Handy. Ein anderes Handy erfasst nur noch für sich.',
  );
  await expect(b.getByTestId('watch-take-text').locator('.ticker-tag')).toHaveCount(0);
  await neutral(dialog(b));
});

test('028 US2-S7 SC-028-02 FR-C21 Übernehmen in 4 Tipps: das Spiel läuft hier weiter und sendet allein, das abgegebene Handy zeigt den Hinweis', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  test.slow();
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  // A überträgt E2 gegen TSV Musterstadt, 1:0 nach 3 Minuten (wie 006 US6)
  await startGame(page, { ownTeam: E2, opponent: 'TSV Musterstadt' });
  await forward(page, 3 * MIN);
  await page.getByTestId('btn-goal-own').click();
  await page.clock.runFor(6_000);
  await expect.poll(async () => ((await latestState(relay, links.viewer)) as State | undefined)?.goals?.length).toBe(1);
  const gameId = (await latestState(relay, links.viewer))?.gameId as string;

  const b = await newDevice();
  await pasteLink(b, links.trainer);
  await nameTrainer(b, 'Jonas');
  await b.goto('./');
  await settle(b);
  // Tipp 1 bis 4: "Zuschauen", "…", "Spiel übernehmen", "Spiel übernehmen" (Rückfrage)
  await b.getByTestId('start-zuschauen').click();
  await expect(seite(b)).toBeVisible();
  await menu(b).click();
  await takeover(b).click();
  await expect(b.getByTestId('watch-take-text')).toContainText('Trainer erfasst nur noch für sich.');
  await b.getByTestId('watch-take-yes').click();

  // wie Spec 006 US6-S2: Gegner, Heim/Gast, laufende Uhr, Tore; sendet ab dann allein
  await expect(b).toHaveURL(new RegExp(`#/spiel/${gameId}$`));
  await expect(b.getByTestId('team-away')).toHaveText('TSV Musterstadt');
  await expect(b.getByTestId('score')).toContainText('1');
  await expect(b.getByTestId('ticker-status')).toBeVisible(); // 025 FR-F19: Statuszeile statt „Live“-Marke
  await b.getByTestId('btn-goal-own').click();
  await b.clock.runFor(6_000);
  await expect
    .poll(async () => {
      const s = (await latestState(relay, links.viewer, gameId)) as State | undefined;
      return [s?.h, s?.goals?.length];
    })
    .toEqual([1, 2]);
  // Spec 024 FR-E12: das abgegebene Handy zeigt, wer übernommen hat
  await expect(page.getByTestId('live-handed-over')).toHaveText(
    'Trainer Jonas tickert jetzt E2. Hier wird nur noch lokal erfasst.',
  );
  // Der Start von B zeigt das eigene Spiel nie in der Tafel (FR-C06)
  await b.goto('./');
  await settle(b);
  await expect(b.getByTestId('btn-continue')).toBeVisible();
  await expect(b.getByTestId('tafel')).toHaveCount(0);
});

test('028 US2-S9 FR-C19 sieben Minuten ohne Meldung: Warnzeile auf der Seite, die Beschreibung beginnt "Von Paul kommt seit 7 Min nichts."', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice, { name: 'Jonas' });
  const base = relay.offsetMs;
  relay.offsetMs = base - 7 * MIN;
  await transmit(relay, links, e2Live(relay, { minutes: 45 }));
  relay.offsetMs = base;
  await watch(b);
  await expect(seite(b).getByTestId('tafel-zeile')).toHaveText('Paul tickert · Seit 7 Min keine Meldung vom Spielfeld');
  await menu(b).click();
  await expect(takeover(b)).toHaveText(/^Spiel übernehmen/);
  await expect(detail(b)).toHaveText(
    `Von Paul kommt seit 7 Min nichts. Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. ${TAIL}`,
  );
  await takeover(b).click();
  await expect(b.getByTestId('watch-take-text')).toContainText('Paul erfasst nur noch für sich.');
});

test('028 US2-S10 FR-C17 ohne Verbindung ist "Spiel übernehmen" nicht wählbar, "Stand als Text teilen" teilt den letzten Stand', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  relay.fail = true;
  await b.clock.runFor(30_000);
  await expect(b.getByTestId('spieltag-status')).toHaveText(
    /^Keine Verbindung · Stand von \d\d:\d\d Uhr\. Aktualisiert sich von selbst\.$/,
  );
  // Ohne Netz ist das Übernehmen gesperrt: der Satz verspricht es nicht (nur "Du schaust zu.")
  await expect(b.getByTestId('spielseite-hinweis')).toHaveText('Du schaust zu.');
  await menu(b).click();
  await expect(takeover(b)).toBeDisabled();
  await expect(detail(b)).toHaveText('Keine Verbindung. Übernehmen geht erst wieder mit Verbindung.');
  const rec = recordedOf(b);
  const before = (await rec()).shares.length;
  await b.getByTestId('spielmenue-teilen').click();
  await expect.poll(async () => (await rec()).shares.length).toBe(before + 1);
  expect((await rec()).shares[before]?.text).toContain('*Sportvg Feuerbach E2 2:1 TSV Musterstadt*');
});

test('028 US2-S11 FR-C17 ein Handy, das für E2 nicht senden darf: nur "Stand als Text teilen", der Satz lautet "Du schaust zu."', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await transmit(relay, links, e2Live(relay));
  const b = await newDevice();
  // Lead-Handy der ersten Version: sendet nur für E1
  await pasteLink(b, await leadLinkFor(links.trainer, 'E1'));
  await watch(b);
  await expect(b.getByTestId('spielseite-hinweis')).toHaveText('Du schaust zu.');
  await menu(b).click();
  await expect(sheet(b).getByRole('button')).toHaveText([/Stand als Text teilen/, 'Schließen']);
  await expect(takeover(b)).toHaveCount(0);
});

test('028 US2-S12 US2-S12a FR-C20 FR-C20a beendetes Spiel ohne "…" und ohne Satz; ein Spiel ohne Ticker ohne "Ich tickere dieses Spiel"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, ended(relay, 'E1', 'FV Zuffenhausen', 'spiel-e1'));
  await b.goto('./#/live-spieltag/tore/E1/spiel-e1/spieltag');
  await expect(seite(b)).toBeVisible();
  await expect(seite(b).getByTestId('tafel-marke')).toHaveText('Ende');
  await expect(b.getByTestId('spielmenue')).toHaveCount(0);
  await expect(b.getByTestId('spielseite-hinweis')).toHaveCount(0);
  await expect(seite(b).getByText('Du schaust zu')).toHaveCount(0);

  // S12a: Planspiel ohne angelegtes Spiel (niemand tickert): kein Hauptknopf "Ich tickere dieses Spiel"
  await sendPlan(relay, links.trainer, [planGame({ id: 'plan-e2', team: 'E2', time: '12:30' })]);
  await b.goto('./#/live-spieltag/tore/E2/plan-e2/start');
  await expect(seite(b)).toBeVisible();
  await expect(seite(b).getByTestId('tafel-marke')).toHaveText(/Beginnt|Noch nicht angepfiffen/);
  await expect(b.getByRole('button', { name: /Ich tickere dieses Spiel/ })).toHaveCount(0);
});

test('028 US2-S13 FR-C18 endet das Spiel bei offener Rückfrage, steht "Das Spiel ist beendet."; ein anderes Handy übernimmt: der neue Name', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  await menu(b).click();
  await takeover(b).click();
  await expect(b.getByTestId('watch-take-text')).toContainText('Paul erfasst nur noch für sich.');
  // ein anderes Handy (Anna) übernimmt: höherer Übergabezähler, neuer Name in der Rückfrage
  await transmit(relay, links, e2Live(relay, { by: 'Anna', h: 1, sentAt: Date.now() + relay.offsetMs + 1_000 }));
  await expect(b.getByTestId('watch-take-text')).toContainText('Anna erfasst nur noch für sich.');
  await expect(b.getByTestId('watch-take-text').locator('.ticker-tag')).toHaveText('Anna');
  await expect(b.getByTestId('watch-take-yes')).toBeEnabled();
  // Schlusspfiff
  await transmit(relay, links, {
    ...ended(relay, 'E2', 'TSV Musterstadt', 'spiel-e2'),
    h: 1,
    by: 'Anna',
    sentAt: Date.now() + relay.offsetMs + 2_000,
  });
  await expect(b.getByTestId('watch-take-text')).toHaveText('Das Spiel ist beendet. Übernehmen geht nicht mehr.');
  await expect(b.getByTestId('watch-take-yes')).toBeDisabled();
  await b.getByTestId('watch-take-cancel').click();
  await expect(b.getByTestId('spielmenue')).toHaveCount(0);
});

test('028 US2-S14 FR-C21 ein vom anderen Handy übernommenes eigenes Spiel lässt sich über "Zuschauen" zurückholen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  test.slow();
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await startGame(page, { ownTeam: E2, opponent: 'TSV Musterstadt' });
  await forward(page, 3 * MIN);
  await page.getByTestId('btn-goal-own').click();
  await page.clock.runFor(6_000);
  await expect.poll(async () => ((await latestState(relay, links.viewer)) as State | undefined)?.goals?.length).toBe(1);
  const gameId = (await latestState(relay, links.viewer))?.gameId as string;

  // B übernimmt über den neuen Weg und erfasst ein Tor (2:0), A ist damit abgelöst
  const b = await newDevice();
  await pasteLink(b, links.trainer);
  await b.goto('./');
  await settle(b);
  await b.getByTestId('start-zuschauen').click();
  await menu(b).click();
  await takeover(b).click();
  await b.getByTestId('watch-take-yes').click();
  await b.getByTestId('btn-goal-own').click();
  await b.clock.runFor(6_000);
  await expect(page.getByTestId('live-handed-over')).toBeVisible();

  // A sieht sein eigenes Spiel jetzt als Spiel eines anderen Handys und holt es zurück
  await page.goto('./');
  await settle(page);
  await expect(page.getByTestId('tafel')).toHaveAttribute('data-team', 'E2');
  await page.getByTestId('start-zuschauen').click();
  await menu(page).click();
  await takeover(page).click();
  await page.getByTestId('watch-take-yes').click();
  await expect(page).toHaveURL(new RegExp(`#/spiel/${gameId}$`));
  // der aktuelle Stand (2:0) ersetzt das lokale Spiel
  await expect(page.getByTestId('score')).toContainText('2');
  await expect(page.getByTestId('live-handed-over')).toHaveCount(0);
});

test('028 US2-S16 FR-C25 200 % Schrift: Menü scrollt, "Schließen" erreichbar, Tafel gestapelt, nichts bricht mitten im Wort', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice, { name: 'Jonas' });
  await transmit(relay, links, e2Live(relay));
  await zoom200(b);
  await watch(b);
  await noHorizontalScroll(b);
  const home = await seite(b).getByTestId('tafel-heim').boundingBox();
  const score = await seite(b).getByTestId('tafel-stand').boundingBox();
  const away = await seite(b).getByTestId('tafel-gast').boundingBox();
  expect(score?.y ?? 0).toBeGreaterThan((home?.y ?? 0) + (home?.height ?? 0) - 1);
  expect(away?.y ?? 0).toBeGreaterThan((score?.y ?? 0) + (score?.height ?? 0) - 1);
  await menu(b).click();
  const close = sheet(b).getByRole('button', { name: 'Schließen' });
  await close.scrollIntoViewIfNeeded();
  await expect(close).toBeInViewport();
  await noHorizontalScroll(b);
  // die Einträge brechen nur zwischen Wörtern: kein Wort ragt über den Rand
  for (const item of await sheet(b).locator('.spielmenue__item').all()) {
    const box = await item.boundingBox();
    expect(box?.x ?? 0).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(188);
    expect(await item.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  }
  await close.click();
  await expect(sheet(b)).toHaveCount(0);
});

test('028 US2-S17 FR-C25 Dialog und Fokus: Menü und Rückfrage sind Dialoge mit Titel als Namen, der Fokus liegt darin und kehrt zum Knopf "Spielmenü" zurück', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  await menu(b).click();
  await expect(b.getByRole('dialog', { name: 'E2 gegen TSV Musterstadt' })).toBeVisible();
  expect(await sheet(b).evaluate((e) => e.contains(document.activeElement))).toBe(true);
  await sheet(b).getByRole('button', { name: 'Schließen' }).click();
  await expect(menu(b)).toBeFocused();

  await menu(b).click();
  await takeover(b).click();
  const ask = b.getByRole('dialog', { name: 'E2 gegen TSV Musterstadt übernehmen?' });
  await expect(ask).toBeVisible();
  // wird beim Öffnen vorgelesen: Beschreibung ist mit dem Dialog verbunden, der Fokus liegt im Dialog
  const described = await ask.getAttribute('aria-describedby');
  await expect(b.locator(`#${described}`)).toContainText('Ab dann sendet nur noch dieses Handy.');
  expect(await dialog(b).evaluate((e) => e.contains(document.activeElement))).toBe(true);
  await b.getByTestId('watch-take-cancel').click();
  await expect(menu(b)).toBeFocused();
});

test('028 US2-S18 FR-C24 neue Tore beim Zuschauen: Hervorhebung, Tab-Titel und Ansage, ohne Vibration und Ton', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  await watch(b);
  await b.clock.runFor(3_000);
  const goals = e2Live(relay).goals as unknown[];
  await transmit(
    relay,
    links,
    e2Live(relay, {
      sentAt: Date.now() + relay.offsetMs + 1_000,
      goals: [
        ...goals,
        { side: 'own', minute: 13, stoppage: null, section: 2, who: 'Leo', penalty: false, ownGoal: false },
      ],
    }),
  );
  await expect(seite(b).getByTestId('tafel-stand')).toHaveText('3:1');
  await expect(seite(b).getByTestId('tafel')).toHaveClass(/tafel--flash/);
  await expect(b).toHaveTitle(/^Tor!/);
  await expect(b.getByTestId('dash-goal-announce')).not.toHaveText('');
  const rec = await recordedOf(b)();
  expect(rec.vibrations).toBe(0);
  expect(rec.sounds).toBe(0);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`028 US2-S17 SC-028-08 axe: Spielseite, Menü und Rückfrage ohne Verstöße (${scheme === 'light' ? 'hell' : 'dunkel'})`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const { links, b } = await phones(page, recorded, newDevice, { name: 'Jonas' });
    await b.emulateMedia({ colorScheme: scheme });
    await transmit(relay, links, e2Live(relay));
    await watch(b);
    expect((await new AxeBuilder({ page: b }).analyze()).violations).toEqual([]);
    await menu(b).click();
    await expect(sheet(b)).toBeVisible();
    expect((await new AxeBuilder({ page: b }).analyze()).violations).toEqual([]);
    await takeover(b).click();
    await expect(dialog(b)).toBeVisible();
    expect((await new AxeBuilder({ page: b }).analyze()).violations).toEqual([]);
  });
}

// E1 läuft zusätzlich: die Seite gehört zu genau einem Spiel
test('028 US2-S1 die Spielseite zeigt nur das gewählte Spiel, auch wenn weitere laufen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, b } = await phones(page, recorded, newDevice);
  await transmit(relay, links, e2Live(relay));
  await transmit(relay, links, e1Live(relay));
  await b.goto('./#/live-spieltag/tore/E1/spiel-e1/start');
  await expect(seite(b).getByTestId('tafel-heim')).toHaveText('Feuerbach E1');
  await expect(seite(b).getByTestId('tafel')).toHaveCount(1);
});
