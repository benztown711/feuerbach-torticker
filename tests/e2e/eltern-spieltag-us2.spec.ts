import type { Page } from '@playwright/test';
import { expect, test, type Recorded } from './fixtures';
import { ensureTeam, SEC } from './helpers';
import {
  createLive,
  openTrainerSection,
  later,
  liveSnap,
  MATCHDAY,
  onMatchday,
  openViewer,
  sendAs,
  sendPlan,
  type LiveLinks,
} from './live-helpers';
import type { FakeRelay } from './relay';
import {
  e1Ended,
  e2Running,
  height,
  inView,
  iphoneSe,
  MIN,
  noHorizontalScroll,
  parentTrainer,
  planGame,
  schmal,
  settle,
  spieltag,
  tafel,
  zeile,
  zoom200,
} from './spieltag-helpers';

/**
 * Spec 026 US2: Spielseite "Alle Tore" mit Torliste und Spielmenü "…" (FR-W34). Heute ist Sa 07.11.2026, 10:41 Uhr.
 * Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });

const T = MATCHDAY;
type Json = Record<string, unknown>;

async function live(page: Page, recorded: () => Promise<Recorded>, relay: FakeRelay): Promise<LiveLinks> {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  return links;
}

const seite = (v: Page) => v.getByTestId('spielseite');
const tore = (v: Page) => v.getByTestId('torliste').locator('li');

async function alleTore(v: Page, team: string): Promise<void> {
  await tafel(v, team).getByTestId('alle-tore').click();
  await expect(seite(v)).toBeVisible();
}

const rawGoal = (side: 'own' | 'opp', minute: number, p: Json = {}): Json => ({
  side,
  minute,
  stoppage: null,
  section: 1,
  who: null,
  penalty: false,
  ownGoal: false,
  ...p,
});

test('026 US2-S1 US2-S2 US2-S10 US2-S14 Spielseite mit Tafel, Zeile und Torliste; zurück ohne Neuladen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  await sendAs(relay, links.trainer, e2Running(T));
  const v = await openViewer(newDevice, relay, links);
  await v.evaluate(() => {
    (window as unknown as { __same: boolean }).__same = true;
  });
  await alleTore(v, 'E2');

  // S1: "‹ Spieltag", Tafel ohne "Zuletzt" und ohne Fuß, Zeile "Paul tickert · gerade aktualisiert"
  await expect(v).toHaveURL(/#\/live\/[\w-]+\/tore\/E2\/spiel-e2$/);
  const back = v.getByTestId('spielseite-zurueck').first();
  await expect(back).toHaveText('‹ Spieltag');
  expect(await height(back)).toBeGreaterThanOrEqual(64);
  const t = seite(v).getByTestId('tafel');
  await expect(t.getByTestId('tafel-marke')).toHaveText('Live');
  await expect(t.getByTestId('tafel-phase')).toHaveText("2. Halbzeit · 14'");
  await expect(t.getByTestId('tafel-stand')).toHaveText('2:1');
  await expect(t.getByTestId('tafel-zuletzt')).toHaveCount(0);
  await expect(t.getByRole('button')).toHaveCount(0);
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert · gerade aktualisiert');

  // S2: neueste zuerst, Trenner "Halbzeit 1:0", feste Spalten
  await expect(tore(v)).toHaveText([
    "12'MaxVorlage Ben2:1",
    "9'TSV Musterstadt1:1",
    'Halbzeit 1:0',
    "4'TomVorlage Leo1:0",
  ]);
  const left = (i: number, cls: string) =>
    tore(v)
      .nth(i)
      .locator(cls)
      .evaluate((e) => e.getBoundingClientRect().left);
  expect(await left(0, '.torliste__who')).toBe(await left(1, '.torliste__who'));
  expect(await left(0, '.torliste__score')).toBeCloseTo(await left(3, '.torliste__score'), 0);
  await expect(seite(v).getByText('Tore kommen von selbst.')).toBeVisible();

  // S14: keine Leiste, kein Ausgang in die Trainer-App, nichts zum Aufklappen
  await expect(v.getByTestId('nav')).toHaveCount(0);
  await expect(v.getByTestId('viewer-nav')).toHaveCount(0);
  await expect(seite(v).locator('[aria-expanded]')).toHaveCount(0);
  await expect(seite(v).getByRole('link')).toHaveCount(0);

  // S10: "‹ Spieltag" und Zurück-Geste kehren ohne Neuladen zurück
  await back.click();
  await expect(spieltag(v)).toBeVisible();
  await alleTore(v, 'E2');
  await v.goBack();
  await expect(spieltag(v)).toBeVisible();
  expect(await v.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true);

  // S10: Neuladen auf der Spielseite zeigt dieselbe Spielseite
  await alleTore(v, 'E2');
  await v.reload();
  await expect(seite(v).getByTestId('tafel-stand')).toHaveText('2:1');
  await v.getByTestId('spielseite-zurueck').click();
  await expect(spieltag(v)).toBeVisible();

  // S14: ohne Verbindung dieselbe Statuszeile wie auf dem Spieltag
  await alleTore(v, 'E2');
  relay.fail = true;
  await expect(seite(v).getByTestId('spieltag-status')).toContainText('Keine Verbindung');
  await expect(seite(v).getByTestId('tafel-zeile')).toHaveText('Paul tickert');
  relay.fail = false;
});

test('026 US2-S3 US2-S4 US2-S7 Gegner mit Namen, Eigentor, Elfmeter, vor Tickerbeginn; beendet "Getickert von"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  const ended = e1Ended(T);
  ended.goals = [
    rawGoal('own', 1, { who: 'Leo', pre: true }),
    rawGoal('opp', 3, { who: 'Nr. 7' }),
    rawGoal('own', 5, { ownGoal: true }),
    rawGoal('own', 12, { section: 2, who: 'Max', penalty: true }),
    rawGoal('own', 15, { section: 2 }),
  ];
  ended.by = 'Paul';
  ended.shootout = {
    first: 'own',
    done: true,
    shots: [
      ['own', true, null],
      ['opp', false, null],
    ],
  };
  await sendAs(relay, links.trainer, ended);
  // E2 in der ersten Halbzeit mit einem Tor: kein Trenner
  await sendAs(
    relay,
    links.trainer,
    liveSnap({ team: 'E2', now: T, clock: [['kickoff', 5, 1]], goals: [{ side: 'own', minute: 3 }] }),
  );
  const v = await openViewer(newDevice, relay, links);

  // S4: kein Trenner in der ersten Halbzeit
  await alleTore(v, 'E2');
  await expect(tore(v)).toHaveText(["3'Feuerbach E21:0"]);
  await v.getByTestId('spielseite-zurueck').click();

  // S3, S7: beendetes Spiel über "Vorbei"
  await zeile(v, 'E1').click();
  await expect(seite(v)).toBeVisible();
  await expect(tore(v)).toHaveText([
    "15'Feuerbach E14:1",
    "12'Max (Elfmeter)3:1",
    'Halbzeit 2:1',
    "5'Eigentor2:1",
    "3'Nr. 7 (Gegner)1:1",
    '–Leovor Tickerbeginn1:0',
  ]);
  await expect(v.getByTestId('torliste-elfmeter')).toHaveText('Elfmeterschießen 1:0');
  const t = seite(v).getByTestId('tafel');
  await expect(t.getByTestId('tafel-marke')).toHaveText('Ende i. E.');
  await expect(t.locator('.tafel__dot')).toHaveCount(0);
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Getickert von Paul');
  await expect(t.getByTestId('tafel-zeile').locator('.ticker-tag')).toHaveText('Paul');
  await expect(seite(v).getByText('Tore kommen von selbst.')).toHaveCount(0);
});

test('026 US2-S4 mehr als zwei Abschnitte: "Abschnitt <n> <Stand>"', async ({ page, recorded, relay, newDevice }) => {
  const links = await live(page, recorded, relay);
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team: 'E2',
      now: T,
      sections: 3,
      minutes: 10,
      clock: [
        ['kickoff', 30, 1],
        ['sectionEnd', 20, 1],
        ['kickoff', 18, 2],
        ['sectionEnd', 8, 2],
        ['kickoff', 6, 3],
      ],
      goals: [
        { side: 'own', minute: 2 },
        { side: 'opp', minute: 12, section: 2 },
      ],
    }),
  );
  const v = await openViewer(newDevice, relay, links);
  await alleTore(v, 'E2');
  await expect(v.getByTestId('trenner')).toHaveText(['Abschnitt 2 1:1', 'Abschnitt 1 1:0']);
});

test('026 US2-S5 US2-S6 "Noch keine Tore.", dann erscheint ein Tor ohne Neuladen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  const snap = (now: number, goals: Json[]) => ({
    ...liveSnap({ team: 'E2', now, clock: [['kickoff', 5 + (now - T) / MIN, 1]] }),
    goals,
    by: 'Paul',
  });
  await sendAs(relay, links.trainer, snap(T, []));
  const v = await openViewer(newDevice, relay, links);
  await alleTore(v, 'E2');
  await expect(v.getByTestId('torliste-leer')).toHaveText('Noch keine Tore.Tore kommen von selbst.');
  await later(v, relay, 10 * SEC);
  await sendAs(relay, links.trainer, snap(T + 10 * SEC, [rawGoal('own', 6, { who: 'Max' })]));
  await expect(tore(v)).toHaveText(["6'Max1:0"]);
  await expect(seite(v).getByTestId('tafel-stand')).toHaveText('1:0');
  await expect(seite(v).getByTestId('tafel')).toHaveClass(/tafel--flash/);
  await expect.poll(() => v.title()).toBe('Tor! Feuerbach E2 1:0');
  await expect(v.getByTestId('dash-goal-announce')).toHaveText('Tor für Feuerbach E2, 1 zu 0, Max');
});

test('026 US2-S8 US2-S9 angelegtes, nicht angepfiffenes Spiel über "Gleich": "Beginnt", "–:–", "Paul tickert"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    { ...planGame({ id: 'p1', team: 'E1', time: '10:51' }), g: 'spiel-e1' },
    planGame({ id: 'p2', team: 'E2', time: '11:30', opp: 'SKV Rutesheim' }),
  ]);
  await sendAs(relay, links.trainer, {
    ...liveSnap({ team: 'E1', now: T, gameId: 'spiel-e1', opp: 'FV Zuffenhausen', createdAgo: 5 }),
    by: 'Paul',
  });
  const v = await openViewer(newDevice, relay, links);
  // S9: Planspiel ohne angelegtes Spiel ist kein Knopf, angelegtes Spiel schon
  await expect(zeile(v, 'E2')).not.toHaveRole('button');
  await zeile(v, 'E1').click();
  // S8
  const t = seite(v).getByTestId('tafel');
  await expect(t.getByTestId('tafel-marke')).toHaveText('Beginnt 10:51 · in 10 Min');
  await expect(t.locator('.tafel__dot')).toHaveCount(0);
  await expect(t.getByTestId('tafel-stand')).toHaveText('–:–');
  await expect(t.getByTestId('tafel-phase')).toHaveCount(0);
  await expect(t.getByTestId('tafel-zuletzt')).toHaveCount(0);
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert');
});

test('026 US2-S11 entferntes Spiel: "Dieses Spiel wird nicht mehr angezeigt." mit "‹ Spieltag"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  await sendAs(relay, links.trainer, e2Running(T));
  const v = await openViewer(newDevice, relay, links);
  await alleTore(v, 'E2');
  await later(v, relay, 5 * SEC);
  await sendAs(relay, links.trainer, {
    v: 1,
    kind: 'game',
    state: 'off',
    gameId: 'spiel-e2',
    team: 'E2',
    sentAt: T + 5 * SEC,
    h: 0,
  });
  await expect(v.getByTestId('spielseite-weg')).toHaveText('Dieses Spiel wird nicht mehr angezeigt.');
  await seite(v).locator('.spielseite__gone').getByTestId('spielseite-zurueck').click();
  await expect(spieltag(v)).toBeVisible();
});

test('026 US2-S13 200 % und 320 pt ohne waagrechtes Scrollen; drei Tore auf dem iPhone SE ohne Scrollen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  await sendAs(relay, links.trainer, e2Running(T));
  const v = await openViewer(newDevice, relay, links);
  await alleTore(v, 'E2');
  await iphoneSe(v);
  expect(await inView(v, tore(v).last())).toBe(true);
  const t = seite(v).getByTestId('tafel');
  for (const size of [schmal, zoom200]) {
    await size(v);
    const y = async (id: string) => (await t.getByTestId(id).boundingBox())?.y ?? -1;
    expect(await y('tafel-stand')).toBeGreaterThan(await y('tafel-heim'));
    expect(await y('tafel-gast')).toBeGreaterThan(await y('tafel-stand'));
    await noHorizontalScroll(v);
  }
});

test('026 US2-S12 US2-S15 US2-S16 Spielmenü "…" mit "Spiel übernehmen" nur für Eltern; Fehler steht auf der Spielseite', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay);
  // Paul sendet E2 (über das Eltern-Paket des Trainers nachgebildet: Name "Paul" im Stand)
  await sendAs(relay, links.trainer, e2Running(Date.now() + relay.offsetMs));
  await sendAs(relay, links.trainer, e1Ended(Date.now() + relay.offsetMs));
  const a = await openViewer(newDevice, relay, links);
  await settle(a);
  await alleTore(a, 'E2');

  // S12: Menü oben rechts, mindestens 64 × 64 pt, Name "Spielmenü"
  const menu = a.getByRole('button', { name: 'Spielmenü' });
  await expect(menu).toBeVisible();
  const box = await menu.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
  await menu.click();
  await expect(a.getByTestId('spielmenue-uebernehmen')).toHaveText('Spiel übernehmen');
  await a.getByTestId('spielmenue-uebernehmen').click();
  // Spec 027 US6-S3: ohne gemerkten Namen fragt die Rückfrage ihn mit ab
  await a.getByTestId('ticker-takeover-name').fill('Anna');
  // 025 FR-F35 Zeile 2 "Spielmenü Eltern"
  await expect(a.getByTestId('ticker-takeover')).toContainText("Paul tickert bereits (2:1, 14'). Übernehmen?");
  await expect(a.getByTestId('ticker-takeover')).toContainText(
    'Bei Paul steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.',
  );
  await a.getByTestId('ticker-takeover-no').click();

  // S15: nach 7 Minuten Stille heißt der Eintrag weiter "Spiel übernehmen", die Rückfrage nennt die Stille
  await later(a, relay, 7 * MIN);
  await menu.click();
  await expect(a.getByTestId('spielmenue-uebernehmen')).toHaveText('Spiel übernehmen');
  await a.getByTestId('spielmenue-uebernehmen').click();
  await expect(a.getByTestId('ticker-takeover')).toContainText('Von Paul kommt seit 7 Min nichts. Übernehmen?');
  // Spec 027 FR-T09: abgebrochen, also kein gemerkter Name; die Rückfrage fragt ihn wieder mit ab
  await a.getByTestId('ticker-takeover-name').fill('Anna');
  await expect(a.getByTestId('ticker-takeover')).toContainText('Bei Paul steht danach „Anna tickert jetzt E2“');
  await a.getByTestId('ticker-takeover-no').click();

  // S12: scheitert die Übernahme (Trainer schalten "Eltern dürfen tickern" währenddessen aus), steht die Meldung
  // auf der Spielseite, nicht im verborgenen Spieltag
  await menu.click();
  await a.getByTestId('spielmenue-uebernehmen').click();
  await expect(a.getByTestId('ticker-takeover')).toBeVisible();
  await a.getByTestId('ticker-takeover-name').fill('Anna');
  await page.goto('./#/live-spieltag');
  await openTrainerSection(page);
  await page.getByTestId('parent-allow-E2').click();
  await expect(page.getByTestId('parent-allow-E2')).toHaveAttribute('aria-checked', 'false');
  await settle(page);
  await settle(a);
  await a.getByTestId('ticker-takeover-yes').click();
  await expect(seite(a).getByTestId('dash-ticker-error')).toHaveText(
    'Für diese Mannschaft dürfen Eltern nicht tickern.',
  );
  await expect(seite(a).getByTestId('dash-ticker-error')).toBeVisible();

  // S16: beendetes Spiel ohne Menü und ohne Zweitknopf
  await a.getByTestId('spielseite-zurueck').click();
  await zeile(a, 'E1').click();
  await expect(seite(a)).toBeVisible();
  await expect(a.getByTestId('spielmenue')).toHaveCount(0);
  await expect(seite(a).getByRole('button', { name: /Spiel übernehmen|Weiter tickern/ })).toHaveCount(0);

  // S16: Trainer-Handy ohne Menü
  const tr = await openViewer(async () => page, relay, links);
  await tafel(tr, 'E2').getByTestId('alle-tore').click();
  await expect(tr.getByTestId('torliste')).toBeVisible();
  await expect(tr.getByTestId('spielmenue')).toHaveCount(0);
});

test('026 US2-S1 Kürzel mit Leerzeichen und Klammern ("E1 (2)") öffnet die Spielseite, auch nach Neuladen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  // Zwei Mannschaften mit Kürzel "E1": die zweite heißt im Live-Spieltag "E1 (2)" (Spec 006).
  await ensureTeam(page, 'Feuerbach E1');
  const links = await live(page, recorded, relay);
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team: 'E1 (2)',
      gameId: 'e1b',
      now: T,
      clock: [['kickoff', 5, 1]],
      goals: [{ side: 'own', minute: 3, who: 'Max' }],
    }),
  );
  const v = await openViewer(newDevice, relay, links);
  await alleTore(v, 'E1 (2)');
  await expect(v).toHaveURL(/\/tore\/E1%20\(2\)\/e1b$/);
  await expect(tore(v)).toHaveText(["3'Max1:0"]);
  await v.reload();
  await expect(tore(v)).toHaveText(["3'Max1:0"]);
});
