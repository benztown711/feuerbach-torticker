import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, test, type Recorded } from './fixtures';
import { MIN, confirmYes, forward, readStored, seedRoster } from './helpers';
import {
  liveSnap,
  liveStates,
  openTrainerSection,
  openViewer,
  otherViewerLink,
  pasteLink,
  sendAs,
  type LiveLinks,
} from './live-helpers';
import { setupPlan } from './plan-helpers';
import type { FakeRelay } from './relay';
import { tafel } from './spieltag-helpers';
import {
  band,
  cardScore,
  countSockets,
  gameIdOf,
  line1,
  line2,
  localGame,
  localRunning,
  marks,
  ownGoal,
  settle,
  statusLine,
} from './stille-tore-helpers';

/**
 * Spec 025 US5 (PR 3): Eltern-Link einfügen und live schalten. Handy P ohne Kopplung tickert ein lokales Spiel, der
 * Link für Eltern "Unser Spieltag" (E1, E2) kommt aus der Zwischenablage; Trainer-Handy T hat den Spieltag angelegt,
 * Handy Z zeigt ihn. Dazu die Szenarien "ab US5": US1-S9 bis S11, US4-S8, US6-S9. Fiktive Namen: Paul, Max, Ben;
 * Trainer Jonas.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

const E1 = 'Sportvg Feuerbach E1';

const box = async (l: Locator) => {
  const b = await l.boundingBox();
  if (!b) throw new Error('Element nicht sichtbar');
  return b;
};

const sheet = (p: Page) => p.getByTestId('eltern-link-sheet');
const title = (p: Page) => p.getByTestId('eltern-link-sheet-title');
const msg = (p: Page) => p.getByTestId('eltern-link-msg');
const erkannt = (p: Page) => p.getByTestId('eltern-link-erkannt');
/** FR-F08: Zeilen der Erkannt-Karte ("Spieltag: …", "Mannschaft: …", …). */
const zeilen = (p: Page) => p.getByTestId('eltern-link-zeile');
const card = (score: string, name: string, team = 'E1') => [
  'Spieltag: Unser Spieltag (E1, E2)',
  `Mannschaft: ${team}`,
  `Stand: ${score}, mit Uhr`,
  `Alle sehen: „${name} tickert“`,
];
const btn = (p: Page, id: string) => p.getByTestId(`eltern-link-${id}`);

/** Zwischenablage des Handys (Mock, Spec 012). */
const clip = (p: Page, text: string | null) =>
  p.evaluate((t) => {
    const rec = (window as unknown as { __rec: Recorded & { clipboardBlocked?: boolean } }).__rec;
    if (t === null) rec.clipboardBlocked = true;
    else {
      rec.clipboardBlocked = false;
      rec.clipboard = t;
    }
  }, text);

/** Nachricht aus "Link für Eltern teilen" (Spec 020 FR-E04). */
const message = (links: LiveLinks) => `Unser Spieltag live verfolgen: ${links.viewer}`;

/** T legt "Unser Spieltag" (E1, E2) an (Spieltag T, Serveruhr wie die Handys). */
const trainer = (page: Page, recorded: () => Promise<Recorded>, relay: FakeRelay) => setupPlan(page, recorded, relay);

/** Handy P ohne Kopplung, Uhr wie die Serveruhr. */
async function phone(newDevice: () => Promise<Page>, relay: FakeRelay, scheme: 'light' | 'dark' = 'light') {
  const p = await newDevice();
  await p.emulateMedia({ colorScheme: scheme });
  await p.clock.setSystemTime(Date.now() + relay.offsetMs);
  return p;
}

/** P: lokales Spiel `team` gegen FV Zuffenhausen, 1:0 nach 5 Minuten, jetzt Minute 12. */
async function localOneNil(p: Page, team = E1): Promise<void> {
  await localRunning(p, { ownTeam: team });
  await forward(p, 5 * MIN);
  await ownGoal(p);
  await forward(p, 7 * MIN);
  await expect(band(p)).toBeVisible();
}

/** Band → Blatt → "Link einfügen" mit `text` in der Zwischenablage; wartet, bis die Prüfung fertig ist. */
async function pasteInSheet(p: Page, text: string | null): Promise<void> {
  await clip(p, text);
  if (!(await sheet(p).isVisible())) await band(p).getByTestId('local-band-action').click();
  await btn(p, 'paste').click();
  await p.clock.runFor(2_000);
}

/** Spiele im Gerätespeicher (IndexedDB). */
const storedGames = (p: Page) =>
  p.evaluate(
    () =>
      new Promise<{ id: string; ownTeam: string; clockEvents: unknown[]; goals: unknown[]; localOnly?: true }[]>(
        (resolve, reject) => {
          const open = indexedDB.open('torticker');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const all = open.result.transaction('games').objectStore('games').getAll();
            all.onsuccess = () => resolve(all.result as never);
            all.onerror = () => reject(all.error);
          };
        },
      ),
  );

/** Erkannt-Karte mit Namen "Paul": Feld ausfüllen (frisches Handy ohne Ticker-Namen). */
async function namePaul(p: Page): Promise<void> {
  await btn(p, 'name').fill('Paul');
  await expect(btn(p, 'go')).toBeEnabled();
}

test('025 US5-S1 Blatt "Eltern-Link einfügen": Anleitung, "Link einfügen", "Nur auf diesem Handy lassen", mindestens 64 pt', async ({
  newDevice,
  relay,
}) => {
  const p = await phone(newDevice, relay);
  const sockets = countSockets(p);
  await localGame(p);
  await band(p).getByTestId('local-band-action').click();
  await expect(title(p)).toHaveText('Eltern-Link einfügen');
  await expect(p.getByTestId('eltern-link-anleitung')).toHaveText(
    'In der WhatsApp-Elterngruppe den Link lange drücken, „Kopieren“, dann hier einfügen. Die App erkennt ihn.',
  );
  for (const [id, label] of [
    ['paste', 'Link einfügen'],
    ['local', 'Nur auf diesem Handy lassen'],
  ] as const) {
    await expect(btn(p, id)).toHaveText(label);
    expect((await box(btn(p, id))).height).toBeGreaterThanOrEqual(64);
  }
  // FR-F39: verbunden wird erst nach "Link einfügen"
  await p.clock.runFor(3_000);
  expect(sockets()).toBe(0);
});

test('025 US5-S2 US5-S3 US5-S5 Link aus der Nachricht erkannt, Vorname abgefragt, Erkannt-Karte mit "Paul tickert" (ab 026)', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  const sockets = countSockets(p);
  await localOneNil(p);
  await clip(p, message(links));
  await band(p).getByTestId('local-band-action').click();
  expect(sockets()).toBe(0);
  expect(relay.openSockets(p.context())).toBe(0);
  await btn(p, 'paste').click();
  // FR-F15: während der Prüfung "Prüfe Link …"
  await expect(msg(p)).toHaveText('Prüfe Link …');
  await p.clock.runFor(2_000);
  // erst jetzt die Verbindung zum eigenen Dienst
  expect(relay.openSockets(p.context())).toBeGreaterThan(0);
  // S5: ohne Ticker-Namen zuerst das Feld "Vorname"
  const name = btn(p, 'name');
  await expect(name).toBeVisible();
  await expect(p.getByText('VORNAME', { exact: true })).toBeVisible();
  await expect(p.locator('#eltern-link-name-help')).toContainText('nicht den deines Kindes');
  await expect(btn(p, 'go')).toBeDisabled();
  await expect(btn(p, 'name-error')).toHaveCount(0);
  await name.fill('P');
  await expect(btn(p, 'go')).toBeDisabled();
  // Design-Check #118: Hinweis am Feld statt stumm deaktiviert
  await expect(btn(p, 'name-error')).toHaveText('Bitte mindestens 2 Zeichen.');
  await expect(btn(p, 'name-error')).toHaveAttribute('role', 'alert');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await namePaul(p);
  await expect(btn(p, 'name-error')).toHaveCount(0);
  // S2: Wortlaut ab 026 ("Paul tickert" statt "Paul tickert bereits")
  await expect(erkannt(p)).toContainText('ERKANNT');
  await expect(zeilen(p)).toHaveText(card('1:0', 'Paul'));
  // Design-Check #118: der Wert steht fett
  await expect(zeilen(p).first().locator('dd')).toHaveCSS('font-weight', '700');
  await expect(btn(p, 'go')).toHaveText('Live schalten');
  await expect(btn(p, 'go')).toHaveClass(/btn--primary/);
  await expect(btn(p, 'local')).toHaveText('Nur auf diesem Handy lassen');
});

test('025 US5-S6 US5-S7 SC-025-05 027 US4-S1 "Live schalten": Stand, Uhr und Tore bleiben, ein Spiel, Z sieht "Paul tickert" mit 1:0', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  const id = gameIdOf(p);
  const before = (await storedGames(p))[0]!;
  await expect.poll(() => marks(p)).toEqual(['nur hier']);
  await pasteInSheet(p, message(links));
  await namePaul(p);
  const clockBefore = await p.getByTestId('clock').textContent();
  await btn(p, 'go').click();
  // S7: Eltern-Fassung des Spiels (Spec 024 FR-E15)
  await expect(p).toHaveURL(new RegExp(`#/live/[\\w-]+/spiel/${id}$`));
  await expect(sheet(p)).toHaveCount(0);
  await expect(band(p)).toHaveCount(0);
  await expect(p.getByTestId('local-tag')).toHaveCount(0);
  await expect(statusLine(p)).toBeVisible();
  // 027 US4-S1: Zurück-Pfeil "‹ Spieltag" statt "Zum Spieltag" in der Kopfzeile
  await expect(p.getByTestId('parent-back')).toHaveText('‹Spieltag');
  await expect(p.getByTestId('parent-back')).toHaveAccessibleName('Zurück zum Spieltag');
  // Stand, Uhr (höchstens 1 s Sprung), Tore unverändert
  await expect(p.getByTestId('score')).toContainText('1');
  const clockAfter = await p.getByTestId('clock').textContent();
  const secs = (t: string | null) => {
    const [m, s] = (t ?? '0:0').trim().split(':').map(Number);
    return (m ?? 0) * 60 + (s ?? 0);
  };
  expect(Math.abs(secs(clockAfter) - secs(clockBefore))).toBeLessThanOrEqual(2);
  const games = await storedGames(p);
  expect(games).toHaveLength(1);
  expect(games[0]!.id).toBe(id);
  expect(games[0]!.clockEvents).toEqual(before.clockEvents);
  expect(games[0]!.goals).toEqual(before.goals);
  expect(games[0]!.ownTeam).toBe(E1);
  // US2: "Im Spieltag sichtbar", die bisherigen Tore tragen nicht mehr "nur hier"
  await settle(p);
  await settle(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  await expect(line2(p)).toHaveText('du tickerst als Paul · eben bestätigt');
  await expect.poll(() => marks(p)).not.toContain('nur hier');
  expect((await readStored<{ tickerName?: string }>(p, 'settings', 'app'))?.tickerName).toBe('Paul');
  // S7: kein "Nicht live senden" im Spielmenü
  await p.getByTestId('btn-menu').click();
  await expect(p.getByTestId('menu-live-toggle')).toHaveCount(0);
  await p.keyboard.press('Escape');
  // Z zeigt binnen 10 Sekunden die Tafel mit 1:0 und "Paul tickert"
  const z = await openViewer(newDevice, relay, links);
  await z.clock.runFor(10_000);
  await expect(cardScore(z, 'E1')).toHaveText('1:0');
  await expect(tafel(z, 'E1').getByTestId('tafel-zeile')).toHaveText(/^Paul tickert( · .+)?$/);
});

test('025 US5-S4 US5-S14 ohne Namenstreffer: "Für welche Mannschaft?" ohne Vorauswahl, danach die Erkannt-Karte', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  // S4: das Spiel heißt nur "Feuerbach"
  await localOneNil(p, 'Sportvg Feuerbach');
  await pasteInSheet(p, links.viewer);
  await expect(zeilen(p)).toHaveText(['Spieltag: Unser Spieltag (E1, E2)']);
  await expect(p.getByText('Für welche Mannschaft?')).toBeVisible();
  for (const t of ['E1', 'E2']) {
    const b = btn(p, `pick-${t}`);
    await expect(b).toHaveText(t);
    await expect(b).not.toHaveAttribute('aria-pressed', 'true');
    expect((await box(b)).height).toBeGreaterThanOrEqual(64);
  }
  await expect(btn(p, 'go')).toHaveCount(0);
  await expect(btn(p, 'local')).toBeVisible();
  await btn(p, 'pick-E2').click();
  await namePaul(p);
  await expect(zeilen(p)).toHaveText(card('1:0', 'Paul', 'E2'));

  // S14: Mannschaft eines anderen Vereins: Auswahl, nie automatisch
  await btn(p, 'close').click();
  const q = await phone(newDevice, relay);
  await localOneNil(q, 'TSV Musterstadt E1');
  await pasteInSheet(q, links.viewer);
  await expect(q.getByText('Für welche Mannschaft?')).toBeVisible();
  await expect(btn(q, 'pick-E1')).toBeVisible();
  await expect(btn(q, 'pick-E2')).toBeVisible();
  await expect(btn(q, 'local')).toBeVisible();
});

test('025 US5-S8 US1-S9 "Nur auf diesem Handy lassen": kleine Kennzeichnung, kein "nur hier", nichts gesendet', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  const before = (await storedGames(p))[0]!;
  const posts = relay.posts.length;
  await pasteInSheet(p, message(links));
  await expect(erkannt(p)).toBeVisible();
  await btn(p, 'local').click();
  await expect(sheet(p)).toHaveCount(0);
  // US1-S9: kleine Kennzeichnung statt Band, kein "nur hier", Meldeband ohne Satz
  const tag = p.getByTestId('local-tag');
  await expect(tag).toHaveText('Nur auf diesem Handy');
  await expect(tag.getByRole('button')).toHaveCount(0);
  await expect(band(p)).toHaveCount(0);
  await expect(p.locator('.goal-mark')).toHaveCount(0);
  await forward(p, MIN);
  await ownGoal(p);
  await expect(p.getByTestId('undo-bar')).toContainText('Tor Feuerbach E1, 2:0.');
  await expect(p.getByTestId('undo-bar')).not.toContainText('Nur auf diesem Handy');
  // nichts gesendet, das Spiel sonst unverändert
  await settle(p);
  await settle(p);
  expect(relay.posts.length).toBe(posts);
  const after = (await storedGames(p))[0]!;
  expect(after.localOnly).toBe(true);
  expect(after.ownTeam).toBe(before.ownTeam);
  expect(after.clockEvents).toEqual(before.clockEvents);
  // auch nach dem Neuladen
  await p.reload();
  await expect(p.getByTestId('local-tag')).toBeVisible();
  await expect(band(p)).toHaveCount(0);
});

test('025 US1-S9 "Nur auf diesem Handy lassen" schon im ersten Schritt, ohne Verbindung', async ({
  newDevice,
  relay,
}) => {
  const p = await phone(newDevice, relay);
  const sockets = countSockets(p);
  await localRunning(p);
  await band(p).getByTestId('local-band-action').click();
  await btn(p, 'local').click();
  await expect(p.getByTestId('local-tag')).toBeVisible();
  await expect(band(p)).toHaveCount(0);
  await p.getByTestId('btn-goal-own').click();
  await expect(p.getByTestId('undo-bar')).toContainText('Tor Feuerbach, 1:0.');
  await expect(p.getByTestId('undo-bar')).not.toContainText('Nur auf diesem Handy');
  expect(sockets()).toBe(0);
});

test('025 US1-S10 US1-S11 Spielmenü "Eltern-Link einfügen" nimmt es zurück; das nächste Spiel zeigt wieder das Band', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await p.setViewportSize({ width: 375, height: 667 });
  await localOneNil(p);
  await band(p).getByTestId('local-band-action').click();
  await btn(p, 'local').click();
  await expect(p.getByTestId('local-tag')).toBeVisible();
  // S10: im Spielmenü, "Schließen" bleibt auf dem iPhone SE ohne Scrollen sichtbar (Spec 020 FR-E61)
  await p.getByTestId('btn-menu').click();
  const menu = p.getByTestId('game-menu');
  const entry = p.getByTestId('menu-eltern-link');
  await expect(entry).toHaveText('Eltern-Link einfügen');
  const close = menu.getByRole('button', { name: 'Schließen' });
  const cb = await box(close);
  expect(cb.y + cb.height).toBeLessThanOrEqual(667);
  await entry.click();
  await expect(title(p)).toHaveText('Eltern-Link einfügen');
  await pasteInSheet(p, message(links));
  await namePaul(p);
  await btn(p, 'go').click();
  await expect(p).toHaveURL(/#\/live\/[\w-]+\/spiel\//);
  await expect(p.getByTestId('local-tag')).toHaveCount(0);
  await settle(p);
  await settle(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');

  // S11: die Wahl galt nur für das vorige Spiel (Handy ohne Kopplung, neues lokales Spiel)
  const q = await phone(newDevice, relay);
  await localRunning(q, { sections: 1, minutes: 12 });
  await band(q).getByTestId('local-band-action').click();
  await btn(q, 'local').click();
  await expect(q.getByTestId('local-tag')).toBeVisible();
  // Schlusspfiff, "Nächstes Spiel"
  await forward(q, MIN);
  await q.getByTestId('btn-goal-own').click();
  await forward(q, 11 * MIN + 11_000);
  await q.getByTestId('btn-section-end').click();
  await confirmYes(q);
  await q.getByTestId('btn-next-game').click();
  await q.getByTestId('input-opponent').fill('SV Beispielstadt');
  await q.getByTestId('btn-create').click();
  await expect(q.getByTestId('btn-kickoff')).toBeVisible();
  await expect(band(q)).toBeVisible();
  await expect(q.getByTestId('local-tag')).toHaveCount(0);
});

test('025 FR-F06 danach gekoppelt: „Live senden“ nimmt „Nur auf diesem Handy lassen“ zurück, vorher wird nichts gesendet', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  const id = gameIdOf(p);
  await band(p).getByTestId('local-band-action').click();
  await btn(p, 'local').click();
  await expect(p.getByTestId('local-tag')).toBeVisible();
  // Trainer-Kopplung (Spec 006 FR-L03): das Spiel bleibt bewusst lokal, der Sender sendet es nicht
  await pasteLink(p, links.trainer);
  await p.goto(`./#/spiel/${id}`);
  await expect(p.getByTestId('local-tag')).toBeVisible();
  await settle(p);
  const sent = (await liveStates(relay, links.viewer)).filter((x) => x.gameId === id);
  expect(sent).toHaveLength(0);
  await p.getByTestId('btn-menu').click();
  await expect(p.getByTestId('menu-eltern-link')).toHaveCount(0);
  const toggle = p.getByTestId('menu-live-toggle');
  await expect(toggle).toHaveText('Live senden');
  await toggle.click();
  await expect(p.getByTestId('local-tag')).toHaveCount(0);
  await settle(p);
  await settle(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  expect((await storedGames(p))[0]!.localOnly).toBeUndefined();
});

test('025 US5-S9 US5-S10 kein Link, Trainer-Link, Kader-Liste: eigene Meldung, Einfügefeld, nichts ändert sich', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  await pasteInSheet(p, 'Treffpunkt 9:30 am Platz');
  await expect(msg(p)).toHaveText('Das ist kein Link zum Spieltag. Kopiere den Link aus der Elterngruppe noch einmal.');
  await expect(msg(p)).toHaveAttribute('role', 'alert');
  await expect(btn(p, 'paste')).toHaveText('Link einfügen');
  await expect(btn(p, 'field')).toBeVisible();
  // S10: Trainer-Link
  await btn(p, 'field').fill(`Hier der Link:\n${links.trainer}`);
  await btn(p, 'paste').click();
  await expect(msg(p)).toHaveText(
    'Das ist ein Trainer-Link, kein Link für Eltern. Trainer koppeln auf dem Startbildschirm unter „Eltern live zuschauen lassen“ → „Link einfügen“.',
  );
  // S10: Kader-Liste aus "Kader teilen"
  await btn(p, 'field').fill('Kader E1:\n7 Max\n9 Ben');
  await btn(p, 'paste').click();
  await expect(msg(p)).toHaveText('Das ist eine Kader-Liste, kein Link für Eltern.');
  // Ausweichweg: Zwischenablage nicht lesbar, dann das Einfügefeld (Spec 020 FR-E63)
  await btn(p, 'field').fill('');
  await clip(p, null);
  await btn(p, 'paste').click();
  await expect(btn(p, 'field')).toBeVisible();
  await btn(p, 'field').fill(links.viewer);
  await btn(p, 'paste').click();
  await p.clock.runFor(2_000);
  await expect(btn(p, 'name')).toBeVisible();
  await btn(p, 'close').click();
  // nicht live geschaltet, das Band bleibt
  await expect(band(p)).toBeVisible();
  expect((await storedGames(p))[0]!.ownTeam).toBe(E1);
});

test('025 US5-S11 neu ausgestellter bzw. unbekannter Spieltag: "Dieser Link gilt nicht mehr."', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  // dem Dienst unbekannt
  await pasteInSheet(p, await otherViewerLink(relay, links.trainer, links.viewer, { config: false }));
  const gone = 'Dieser Link gilt nicht mehr. Frag in der Elterngruppe nach dem neuen Link.';
  await expect(msg(p)).toHaveText(gone);
  await expect(btn(p, 'other')).toHaveText('Anderen Link einfügen');
  await expect(btn(p, 'go')).toHaveCount(0);
  // neu ausgestellt (Spec 006 US5-S3)
  await page.goto('./#/live-spieltag');
  await openTrainerSection(page);
  await page.getByTestId('btn-live-reissue').click();
  await confirmYes(page);
  await expect(page.getByTestId('live-reissued')).toBeVisible();
  await btn(p, 'other').click();
  await pasteInSheet(p, message(links));
  await expect(msg(p)).toHaveText(gone);
  await btn(p, 'close').click();
  await expect(band(p)).toBeVisible();
});

test('025 US5-S12 Spieltag ohne Eltern-Paket: "… erlaubt das Tickern für Eltern noch nicht."', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  await pasteInSheet(p, await otherViewerLink(relay, links.trainer, links.viewer, { config: true }));
  await expect(msg(p)).toHaveText('Dieser Spieltag erlaubt das Tickern für Eltern noch nicht. Frag einen Trainer.');
  await expect(btn(p, 'go')).toHaveCount(0);
  await expect(btn(p, 'local')).toBeVisible();
});

/** T schaltet "Eltern dürfen tickern" für eine Mannschaft um. */
async function toggleParents(t: Page, team: string): Promise<void> {
  await t.goto('./#/live-spieltag');
  await openTrainerSection(t);
  await t.getByTestId(`parent-allow-${team}`).click();
  await settle(t);
}

test('025 US5-S13 "Eltern dürfen tickern" für E1 aus bzw. alle aus: Meldung und nur "Nur auf diesem Handy lassen"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  await toggleParents(page, 'E1');
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  await pasteInSheet(p, message(links));
  await expect(msg(p)).toHaveText('Eltern-Tickern ist für E1 aus. Sprich einen Trainer an.');
  await expect(sheet(p).getByRole('button')).toHaveText(['Nur auf diesem Handy lassen', 'Schließen']);
  await btn(p, 'close').click();
  await toggleParents(page, 'E2');
  await pasteInSheet(p, message(links));
  await expect(msg(p)).toHaveText('Eltern-Tickern ist ausgeschaltet. Sprich einen Trainer an.');
  await expect(sheet(p).getByRole('button')).toHaveText(['Nur auf diesem Handy lassen', 'Schließen']);
  expect((await storedGames(p))[0]!.ownTeam).toBe(E1);
});

/** Ein anderes Handy tickert E1: 1:0 nach 12 Minuten (Stand mit `by`/`tr`). */
async function e1Running(relay: FakeRelay, links: LiveLinks, who: { by?: string; tr?: 1 }, gameId: string) {
  relay.offsetMs += 1_000;
  const now = Date.now() + relay.offsetMs;
  await sendAs(relay, links.trainer, {
    ...liveSnap({
      team: 'E1',
      now,
      gameId,
      opp: 'FV Zuffenhausen',
      clock: [['kickoff', 11.5, 1]],
      goals: [{ side: 'own', minute: 5 }],
    }),
    ...who,
  });
}

test('025 US5-S15 US6-S9 FR-F13 "Paul tickert bereits E1.": Zuschauen, Trotzdem live schalten, kein "Übernehmen"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  await forward(p, 30_000);
  await ownGoal(p);
  await e1Running(relay, links, { by: 'Paul' }, 'paul-e1');
  await pasteInSheet(p, message(links));
  await expect(title(p)).toHaveText('Paul tickert bereits E1.');
  await expect(title(p).locator('.ticker-tag')).toHaveText('Paul');
  await expect(p.getByTestId('eltern-link-busy')).toHaveText("Dort steht es 1:0 (12'). Dein Spiel steht 2:0.");
  await expect(btn(p, 'watch')).toHaveText('Zuschauen');
  await expect(btn(p, 'watch')).toHaveClass(/btn--primary/);
  await expect(btn(p, 'force')).toHaveText('Trotzdem live schalten');
  await expect(btn(p, 'local')).toBeVisible();
  await expect(sheet(p).getByText('Übernehmen')).toHaveCount(0);
  await expect(sheet(p)).not.toContainText(/Das andere Handy| er | sie /);
  // "Trotzdem live schalten" führt zur Erkannt-Karte
  await btn(p, 'force').click();
  await namePaul(p);
  await expect(btn(p, 'go')).toHaveText('Live schalten');
  await btn(p, 'close').click();

  // US6-S9: Zeile 4 mit "Trainer Jonas", "Trainer", ohne Namen "Ein anderes Handy"
  for (const [who, text, id] of [
    [{ by: 'Jonas', tr: 1 as const }, 'Trainer Jonas tickert bereits E1.', 'jonas-e1'],
    [{ tr: 1 as const }, 'Trainer tickert bereits E1.', 'trainer-e1'],
    [{}, 'Ein anderes Handy tickert bereits E1.', 'anon-e1'],
  ] as const) {
    await e1Running(relay, links, who, id);
    await pasteInSheet(p, message(links));
    await expect(title(p)).toHaveText(text);
    await expect(sheet(p)).not.toContainText(/Das andere Handy| er | sie /);
    await btn(p, 'close').click();
  }

  // "Zuschauen" öffnet den Spieltag, das eigene Spiel bleibt lokal
  const id = gameIdOf(p);
  await pasteInSheet(p, message(links));
  await btn(p, 'watch').click();
  await expect(p.getByTestId('spieltag')).toBeVisible();
  const g = (await storedGames(p)).find((x) => x.id === id)!;
  expect(g.ownTeam).toBe(E1);
  expect(g.localOnly).toBeUndefined();
});

test('025 US5-S17 US5-S18 ohne Netz und ohne Antwort: Meldung mit "Noch einmal prüfen"; das Band bleibt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  // S17: kein Netz
  await relay.setOffline(p.context(), true);
  await pasteInSheet(p, message(links));
  await expect(msg(p)).toHaveText('Kein Netz. Der Link kann erst mit Netz geprüft werden.');
  await expect(btn(p, 'retry')).toHaveText('Noch einmal prüfen');
  await expect(btn(p, 'local')).toBeVisible();
  await relay.setOffline(p.context(), false);
  // S18: der Dienst antwortet nach 5 Sekunden nicht
  relay.delayMs = 60_000;
  await btn(p, 'retry').click();
  await expect(msg(p)).toHaveText('Prüfe Link …');
  await p.clock.runFor(5_500);
  await expect(msg(p)).toHaveText('Der Spieltag antwortet nicht. Versuche es noch einmal.');
  relay.delayMs = 0;
  await btn(p, 'retry').click();
  await p.clock.runFor(2_000);
  await expect(btn(p, 'name')).toBeVisible();
  await btn(p, 'close').click();
  await expect(band(p)).toBeVisible();
  expect((await storedGames(p))[0]!.ownTeam).toBe(E1);
});

/**
 * Handy meldet kein Netz und erreicht den Dienst nicht. Ohne `context.setOffline`: der Test läuft ohne Service Worker,
 * die nachgeladenen Teile kämen sonst nicht an (in der App liegen sie im Precache).
 */
async function noNet(relay: FakeRelay, p: Page, v: boolean): Promise<void> {
  relay.fail = v;
  await p.evaluate((online) => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online });
    window.dispatchEvent(new Event(online ? 'online' : 'offline'));
  }, !v);
}

test('025 US5-S22 Netz fällt nach der Erkennung aus: "Live schalten" geht, Rang 3, danach gesendet', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  await pasteInSheet(p, message(links));
  await namePaul(p);
  await noNet(relay, p, true);
  await btn(p, 'go').click();
  await expect(p).toHaveURL(/#\/live\/[\w-]+\/spiel\//);
  // die neue Seite meldet ebenfalls kein Netz
  await noNet(relay, p, true);
  await expect(line1(p)).toHaveText('Kein Netz. Dieses Spiel ist noch nicht im Spieltag');
  await expect(band(p)).toHaveCount(0);
  await noNet(relay, p, false);
  await p.clock.runFor(30_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  // Z sieht das Spiel mit Stand
  const z = await openViewer(newDevice, relay, links);
  await z.clock.runFor(10_000);
  await expect(cardScore(z, 'E1')).toHaveText('1:0');
});

test('025 US5-S20 beendetes Spiel: weder Band noch "Eltern-Link einfügen"', async ({ newDevice, relay }) => {
  const p = await phone(newDevice, relay);
  await localRunning(p, { sections: 1, minutes: 12 });
  await band(p).getByTestId('local-band-action').click();
  await btn(p, 'local').click();
  await forward(p, MIN);
  await p.getByTestId('btn-goal-own').click();
  await forward(p, 11 * MIN + 11_000);
  await p.getByTestId('btn-section-end').click();
  await confirmYes(p);
  await expect(p.getByTestId('section-label')).toHaveText('Schlusspfiff');
  await expect(band(p)).toHaveCount(0);
  await expect(p.getByTestId('local-tag')).toHaveCount(0);
  await p.getByTestId('btn-menu').click();
  await expect(p.getByTestId('menu-eltern-link')).toHaveCount(0);
  await expect(p.getByText('Eltern-Link einfügen')).toHaveCount(0);
});

test('025 US4-S8 US5-S16 FR-F32 "wieder an": Band mit "Eltern-Link einfügen", Spieltag bekannt, "Live schalten" setzt fort', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await localOneNil(p);
  await pasteInSheet(p, message(links));
  await namePaul(p);
  await btn(p, 'go').click();
  await settle(p);
  await settle(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  // T schaltet E1 aus: verworfen (Rang 2); ein weiteres Tor bleibt lokal
  await toggleParents(page, 'E1');
  await p.clock.runFor(4_000);
  await expect(line1(p)).toHaveText('Deine Tore erscheinen nicht im Spieltag.');
  await forward(p, MIN);
  await ownGoal(p);
  // T schaltet E1 wieder ein: das Spiel sendet nicht von selbst weiter, es ist lokal und trägt das Band
  await toggleParents(page, 'E1');
  await p.clock.runFor(4_000);
  await expect(band(p)).toContainText('Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.');
  const action = band(p).getByTestId('local-band-action');
  await expect(action).toHaveText('Eltern-Link einfügen');
  // US5-S16: das Blatt erkennt den bekannten Spieltag sofort
  await action.click();
  await p.clock.runFor(2_000);
  await expect(zeilen(p)).toHaveText(card('2:0', 'Paul'));
  await expect(btn(p, 'name')).toHaveCount(0);
  await expect(btn(p, 'go')).toHaveText('Live schalten');
  await expect(btn(p, 'other')).toHaveText('Anderen Link einfügen');
  await btn(p, 'go').click();
  await expect(band(p)).toHaveCount(0);
  await settle(p);
  await settle(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 2:0');
  const z = await openViewer(newDevice, relay, links);
  await z.clock.runFor(10_000);
  await expect(cardScore(z, 'E1')).toHaveText('2:0');
});

for (const scheme of ['light', 'dark'] as const) {
  test(`025 US5-S21 Blatt auf dem iPhone SE (${scheme === 'light' ? 'hell' : 'dunkel'}): Hauptknopf ohne Scrollen, axe ohne Verstöße`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const links = await trainer(page, recorded, relay);
    const p = await phone(newDevice, relay, scheme);
    await p.setViewportSize({ width: 375, height: 667 });
    await seedRoster(p, '7 Max\n9 Ben');
    await localOneNil(p);
    await band(p).getByTestId('local-band-action').click();
    const visible = async (id: string) => {
      const b = await box(btn(p, id));
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height).toBeLessThanOrEqual(667);
      expect(b.height).toBeGreaterThanOrEqual(64);
    };
    await visible('paste');
    expect((await new AxeBuilder({ page: p }).analyze()).violations).toEqual([]);
    await pasteInSheet(p, message(links));
    await visible('go');
    expect((await new AxeBuilder({ page: p }).analyze()).violations).toEqual([]);
    // keine verschachtelten Bedienelemente
    expect(await sheet(p).locator('button button, a button, button a').count()).toBe(0);
  });
}

test('025 US5-S21 bei 200 % Schrift: Blatt scrollt, Knöpfe untereinander, Umbruch zwischen Wörtern', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await trainer(page, recorded, relay);
  const p = await phone(newDevice, relay);
  await p.setViewportSize({ width: 375, height: 667 });
  await localOneNil(p);
  await p.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await pasteInSheet(p, message(links));
  await expect(btn(p, 'go')).toBeVisible();
  const go = await box(btn(p, 'go'));
  const local = await box(btn(p, 'local'));
  expect(local.y).toBeGreaterThanOrEqual(go.y + go.height - 1);
  for (const id of ['go', 'local', 'erkannt']) {
    const el = p.getByTestId(`eltern-link-${id}`);
    expect(await el.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    expect(await el.evaluate((e) => getComputedStyle(e).overflowWrap)).not.toBe('anywhere');
  }
  const s = await sheet(p).evaluate((e) => ({
    sh: e.scrollHeight,
    ch: e.clientHeight,
    oy: getComputedStyle(e).overflowY,
  }));
  expect(s.oy).toBe('auto');
  const page200 = await p.evaluate(() => document.scrollingElement!.scrollWidth <= window.innerWidth);
  expect(page200).toBe(true);
});
