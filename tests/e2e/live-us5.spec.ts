import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { confirmYes, forward, MIN, startGame } from './helpers';
import {
  asPath,
  createLive,
  decodeMessage,
  latestState,
  linkData,
  liveSnap,
  MATCHDAY,
  onMatchday,
  openTrainerSection,
  openViewer,
  pasteLink,
  recordedOf,
  sendAs,
  type LiveLinks,
} from './live-helpers';
import { stand, tafel } from './spieltag-helpers';

/**
 * Spec 006 US5: Live-Spieltag verwalten. Jedes Trainer-Handy ändert Titel und Mannschaften, stellt alle
 * Links neu aus oder beendet die Kopplung; die Sicherung nimmt den Live-Spieltag mit (FR-L21).
 */

// Service Worker blockieren, damit WebKit die Anfragen an den Vermittlungsdienst durch den Nachbau leitet (fixtures.ts).
test.use({ serviceWorkers: 'block' });

const E1 = 'Sportvg Feuerbach E1';
const E2 = 'Sportvg Feuerbach E2';

/** Lässt den Sender seine Bündelung (5 s) abarbeiten. */
const settle = (page: Page) => page.clock.runFor(6_000);

/** Aktuelle Links über die Teilen-Knöpfe der Übersicht. */
async function currentLinks(page: Page): Promise<LiveLinks> {
  const rec = recordedOf(page);
  const before = (await rec()).shares.length;
  await page.getByTestId('btn-share-viewer').click();
  await openTrainerSection(page);
  await page.getByTestId('btn-share-trainer').click();
  await expect.poll(async () => (await rec()).shares.length).toBe(before + 2);
  const [viewer, trainer] = (await rec()).shares.slice(before);
  const url = (t?: string) => /(https?:\/\/\S+#\/(?:live|trainer)\/[A-Za-z0-9_-]+)/.exec(t ?? '')?.[1] ?? '';
  return { viewer: url(viewer?.text), trainer: url(trainer?.text) };
}

/** "Live für Eltern" mit aufgeklapptem "Für Trainer" (Spec 020 FR-E14). */
const openLive = async (page: Page) => {
  await page.goto('./#/live-spieltag');
  await expect(page.getByTestId('live-overview')).toBeVisible();
  await openTrainerSection(page);
};

test('006 US5-S4 026 US1-S1 Titel ändern: der Spieltag zeigt den neuen Titel im Kopf', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await page.getByTestId('btn-live-title').click();
  await page.getByTestId('input-title-edit').fill('   ');
  await page.getByTestId('title-save').click();
  await expect(page.getByTestId('title-error')).toHaveText('Bitte einen Titel eintragen.');
  await page.getByTestId('input-title-edit').fill('Unser Spieltag E1 & E2');
  await page.getByTestId('title-save').click();
  await expect(page.getByTestId('live-title')).toHaveText('Unser Spieltag E1 & E2');
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('spieltag-datum')).toHaveText('Sa, 07.11. · Unser Spieltag E1 & E2');
});

test('006 US5-S1 E3 hinzufügen: anderes Trainer-Handy übernimmt E3, der Zuschauer-Link zeigt das E3-Spiel', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'], without: ['E3'] });
  onMatchday(relay);
  const b = await newDevice();
  await pasteLink(b, links.trainer);

  await page.getByTestId('btn-team-add').click();
  await page.getByTestId('team-add-chip-E3').click();
  await page.getByTestId('team-add-save').click();
  await expect(page.getByTestId('live-team-row-E3')).toBeVisible();
  // Der Zuschauer-Link bleibt gleich; der Trainer-Link nennt jetzt auch E3, der alte bleibt gültig
  // (gleiches Topic, gleiche Schlüssel).
  const now = await currentLinks(page);
  expect(now.viewer).toBe(links.viewer);
  const [before, after] = [linkData(links.trainer), linkData(now.trainer)];
  expect([after.t, after.k, after.o, after.q]).toEqual([before.t, before.k, before.o, before.q]);

  // B kennt E3 noch nicht; "Neues Spiel" empfängt die neue Mannschaftsliste und zeigt E3 mit Live-Schalter.
  await b.goto('./#/neu');
  await b.clock.runFor(2_000);
  await b.getByTestId('team-chips').getByRole('button', { name: 'E3', exact: true }).click();
  await expect(b.getByTestId('new-live-switch')).toHaveAttribute('aria-checked', 'true');
  await b.getByTestId('input-opponent').fill('SV Beispielhausen');
  await b.getByTestId('btn-create').click();
  await b.getByTestId('btn-kickoff').click();
  await forward(b, 2 * MIN);
  await b.getByTestId('btn-goal-own').click();
  await b.clock.runFor(6_000);

  const v = await openViewer(newDevice, relay, links);
  await expect(tafel(v, 'E3')).toBeVisible();
  await expect(stand(v, 'E3')).toHaveText('1:0');
});

test('006 US5 Mannschaft entfernen: das Dashboard zeigt sie nicht mehr', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, liveSnap({ team: 'E2', now: MATCHDAY, clock: [['kickoff', 10, 1]] }));
  const v = await openViewer(newDevice, relay, links);
  await expect(tafel(v, 'E2')).toBeVisible();
  await page.getByTestId('btn-team-remove-E2').click();
  await confirmYes(page);
  await expect(page.getByTestId('live-team-row-E2')).toHaveCount(0);
  // die letzte Mannschaft lässt sich nicht entfernen
  await expect(page.getByTestId('btn-team-remove-E1')).toHaveCount(0);
  await expect(tafel(v, 'E2')).toHaveCount(0);
});

test('006 US5 Übersicht: je Mannschaft "zuletzt gesendet"', async ({ page, recorded, relay }) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await startGame(page, { ownTeam: E1, opponent: 'TSV Musterstadt' });
  await settle(page);
  await expect.poll(async () => (await latestState(relay, links.viewer))?.team).toBe('E1');
  await openLive(page);
  await expect(page.getByTestId('live-team-sent-E1')).toHaveText(/^zuletzt gesendet heute \d\d:\d\d Uhr$/);
  await expect(page.getByTestId('live-team-sent-E2')).toHaveText('noch nichts gesendet');
});

test('006 US5-S2 Live beenden (bis Spec 020 "Kopplung beenden"): das Handy sendet nichts mehr, die Spiele bleiben', async ({
  page,
  recorded,
  relay,
}) => {
  await createLive(page, recorded, { teams: ['E1'] });
  await startGame(page, { ownTeam: E1, opponent: 'TSV Musterstadt' });
  await settle(page);
  await openLive(page);
  await page.getByTestId('btn-live-end').click();
  await confirmYes(page);
  await expect(page.getByTestId('live-empty')).toBeVisible();
  const before = relay.all().length;
  await page.getByTestId('nav-game').click();
  await expect(page.getByTestId('ticker-status')).toHaveCount(0);
  await page.getByTestId('btn-goal-own').click();
  await settle(page);
  expect(relay.all().length).toBe(before);
  await page.getByTestId('nav-history').click();
  await expect(page.getByTestId('history-list')).toContainText('TSV Musterstadt');
});

test('006 US5-S3 alle Links neu ausstellen: neue Links, alte Handys und Dashboards bekommen nur einen Hinweis', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const old = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  const b = await newDevice();
  await pasteLink(b, old.trainer);
  await page.getByTestId('btn-live-reissue').click();
  await confirmYes(page);
  await expect(page.getByTestId('live-reissued')).toBeVisible();
  const links = await currentLinks(page);
  expect(links.viewer).not.toBe(old.viewer);
  expect(links.trainer).not.toBe(old.trainer);
  // Der Hinweis auf dem alten Topic ("retired") verrät die neuen Links nicht.
  const fresh = linkData(links.trainer);
  const oldTopic = linkData(old.viewer).t as string;
  const openedOld = () => Promise.all(relay.messages(oldTopic).map((m) => decodeMessage(old.viewer, m.message)));
  // Der Hinweis geht im Hintergrund hinaus (nach "Neue Links ausgestellt"), also darauf warten.
  await expect.poll(async () => (await openedOld()).some((d) => d.config?.retired === true)).toBe(true);
  const opened = await openedOld();
  for (const d of opened) {
    for (const secret of [fresh.t, fresh.k, fresh.o, (fresh.q as { d: string }).d] as string[])
      expect(JSON.stringify(d)).not.toContain(secret);
  }

  // B (alter Trainer-Link) erfährt "neu ausgestellt", sendet nichts mehr und bittet um den neuen Trainer-Link.
  await b.goto('./#/live-spieltag');
  await expect(b.getByTestId('live-retired')).toBeVisible();
  await expect(b.getByTestId('btn-share-trainer')).toHaveCount(0);
  await b.goto('./#/neu');
  await b.getByTestId('team-chips').getByRole('button', { name: 'E2', exact: true }).click();
  await expect(b.getByTestId('new-live-retired')).toBeVisible();
  await expect(b.getByTestId('new-live-row')).toHaveCount(0);

  // Wer den alten Trainer-Link hat, erreicht das neue Dashboard nicht mehr.
  await sendAs(relay, old.trainer, liveSnap({ team: 'E2', now: MATCHDAY, clock: [['kickoff', 10, 1]] }));
  await startGame(page, { ownTeam: E1, opponent: 'TSV Musterstadt' });
  await settle(page);
  const v = await openViewer(newDevice, relay, links);
  await expect(tafel(v, 'E1')).toBeVisible();
  await expect(tafel(v, 'E2')).toHaveCount(0);
  await expect(v.getByTestId('spieltag-retired')).toHaveCount(0);
  // Der alte Zuschauer-Link zeigt das neue Spiel nicht, aber den Hinweis auf den neuen Link.
  const w = await newDevice();
  await w.clock.setSystemTime(Date.now() + relay.offsetMs);
  await w.goto(asPath(old.viewer));
  await expect(w.getByTestId('spieltag-retired')).toContainText('Bitte den neuen Link aus der Elterngruppe öffnen.');
  await expect(tafel(w, 'E2')).toBeVisible();
  await expect(tafel(w, 'E1')).toHaveCount(0);
});

test('006 US5-S5 zwei Handys erfassen dasselbe E2-Spiel: beide auf der Karte, "Nicht live senden" entfernt eines', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await startGame(page, { ownTeam: E2, opponent: 'TSV Musterstadt' });
  await settle(page);
  await sendAs(
    relay,
    links.trainer,
    liveSnap({ team: 'E2', gameId: 'ersatzhandy', now: MATCHDAY, createdAgo: 60, clock: [['kickoff', 40, 1]] }),
  );
  const v = await openViewer(newDevice, relay, links);
  // 026 Edge Case: zwei Handys derselben Mannschaft, jedes laufende Spiel hat seine Tafel
  await expect(tafel(v, 'E2')).toHaveCount(2);
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('menu-live-toggle').click();
  await settle(page);
  await expect(tafel(v, 'E2')).toHaveCount(1);
  await expect(tafel(v, 'E2')).toHaveAttribute('data-game', 'ersatzhandy');
});

test('006 FR-L21 Sicherung mit Live-Spieltag: neues Handy ist ohne neue Links gekoppelt', async ({
  page,
  recorded,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'], title: 'Saison 26/27' });
  await page.goto('./#/einstellungen');
  await expect(page.getByTestId('backup-live-hint')).toBeVisible();
  await page.getByTestId('btn-export').click();
  await expect.poll(async () => (await recorded()).shares.filter((s) => s.fileName).length).toBe(1);
  const file = (await recorded()).shares.find((s) => s.fileName)?.fileText ?? '';
  expect(JSON.parse(file).live).toMatchObject({ v: 1 });

  const d = await newDevice();
  await d.goto('./#/einstellungen');
  await d
    .getByTestId('input-import')
    .setInputFiles({ name: 'sicherung.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  // Wie beim Koppeln per Link: erst nach Rückfrage (Sicherheitsreview US5)
  await expect(d.getByTestId('confirm-dialog')).toContainText('Live-Spieltag „Saison 26/27“ übernehmen?');
  await expect(d.getByTestId('confirm-dialog')).toContainText('Spiele von Feuerbach E1 und Feuerbach E2');
  await d.getByTestId('confirm-yes').click();
  await expect(d.getByTestId('import-result')).toContainText('Live-Spieltag „Saison 26/27“ übernommen');
  await openLive(d);
  await expect(d.getByTestId('live-title')).toHaveText('Saison 26/27');
  expect(await currentLinks(d)).toEqual(links);

  // Ein Handy mit eigenem Live-Spieltag behält ihn.
  await page.goto('./#/einstellungen');
  await page
    .getByTestId('input-import')
    .setInputFiles({ name: 'sicherung.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await expect(page.getByTestId('import-result')).toContainText('Live-Spieltag nicht übernommen');
});
