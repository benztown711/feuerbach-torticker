import type { Page } from '@playwright/test';
import { expect, test, type Recorded } from './fixtures';
import { MIN } from './helpers';
import {
  createLive,
  e1WithGoals,
  MATCHDAY,
  onMatchday,
  openViewer,
  recordedOf,
  sendAs,
  type GoalSpec,
  type LiveLinks,
} from './live-helpers';
import type { FakeRelay } from './relay';
import {
  blockStorage,
  height,
  noHorizontalScroll,
  openViewerWith,
  presetStorage,
  tafel,
  zoom200,
} from './spieltag-helpers';

/**
 * Spec 026 US6: Knopf "Ton" im Kopf statt des Schalters "Ton bei Toren". Heute ist Sa 07.11.2026, 10:41 Uhr; E1
 * führt 2:1 (37. Minute). Die Aufzeichnung der Tests zählt hörbar gestartete Töne (fixtures.ts).
 */

test.use({ serviceWorkers: 'block' });

const T = MATCHDAY;
const ton = (p: Page) => p.getByRole('switch', { name: 'Ton', exact: true });
const extra = (n: number): GoalSpec[] =>
  Array.from({ length: n }, (_, i) => ({ side: 'own' as const, minute: 32 + i, section: 2, who: 'Tom' }));

interface Ctx {
  links: LiveLinks;
  v: Page;
  /** Sendet E1 mit `n` weiteren Toren (n-tes Tor neu). */
  goal: (n: number) => Promise<void>;
  rec: () => Promise<Recorded>;
}

async function open(
  page: Page,
  recorded: () => Promise<Recorded>,
  relay: FakeRelay,
  newDevice: () => Promise<Page>,
  prepare?: (p: Page) => Promise<void>,
): Promise<Ctx> {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e1WithGoals());
  const v = prepare
    ? await openViewerWith(newDevice, relay, links, prepare)
    : await openViewer(newDevice, relay, links);
  await expect(tafel(v, 'E1').getByTestId('tafel-stand')).toHaveText('2:1');
  let seq = 0;
  const goal: Ctx['goal'] = async (n) => {
    const elapsed = relay.nowMs() - T;
    await sendAs(relay, links.trainer, e1WithGoals(extra(n), T + elapsed + 1000 * ++seq, elapsed / MIN));
  };
  return { links, v, goal, rec: recordedOf(v) };
}

/** Berührung irgendwo auf der Seite (nicht auf dem Knopf). */
const touch = (v: Page) => v.getByTestId('spieltag-kopf').getByRole('heading').click();

test('026 US6-S1 US6-S7 Knopf mit Lautsprecher und "Ton aus" im Kopf; Schalter-Rolle, Name "Ton"; kein alter Schalter', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { v } = await open(page, recorded, relay, newDevice);
  const knopf = ton(v);
  await expect(v.getByTestId('spieltag-kopf').getByTestId('ton')).toHaveText('Ton aus');
  await expect(knopf.locator('svg')).toHaveCount(1);
  // kein Glockensymbol, Lautsprecher mit Kreuz ("aus")
  await expect(knopf.locator('svg path')).toHaveCount(2);
  const box = await knopf.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
  // S7: Rolle Schalter, Name "Ton", Zustand nur über aria-checked (nicht "Ton an, gedrückt")
  await expect(knopf).toHaveAttribute('aria-checked', 'false');
  await expect(knopf).toHaveAccessibleName('Ton');
  await expect(knopf).not.toHaveAttribute('aria-pressed', /.*/);
  // der bisherige Schalter und "Ton aus · tippen" gibt es nicht mehr
  await expect(v.getByTestId('dash-sound')).toHaveCount(0);
  await expect(v.getByTestId('dash-sound-locked')).toHaveCount(0);
  await expect(v.getByText('Ton bei Toren')).toHaveCount(0);
  await expect(v.getByText('Ton aus · tippen')).toHaveCount(0);
});

test('026 US6-S2 US6-S3 US6-S4 Einschalten spielt den Ton zur Probe, jedes Tor einmal, Ausschalten schweigt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { v, goal, rec } = await open(page, recorded, relay, newDevice);
  const knopf = ton(v);
  expect((await rec()).sounds).toBe(0);
  await knopf.click();
  // S2: Probeton (Vorgabe Pfiff), Knopf zeigt "Ton an", "an"
  await expect(knopf).toHaveText('Ton an');
  await expect(knopf).toHaveAttribute('aria-checked', 'true');
  expect(await rec()).toMatchObject({ sounds: 1, lastSound: 'pfiff' });
  expect(await v.evaluate(() => window.localStorage.getItem('torticker-goal-sound'))).toBe('1');
  // S3: ein Tor, ein Signalton (ohne das Vibrationsmuster des Abschnittsendes)
  await goal(1);
  await expect.poll(async () => (await rec()).sounds).toBe(2);
  await goal(2);
  await expect.poll(async () => (await rec()).sounds).toBe(3);
  expect((await rec()).vibrations).toBe(2);
  // S4: ausschalten: es klingt nichts mehr
  await knopf.click();
  await expect(knopf).toHaveText('Ton aus');
  await expect(knopf).toHaveAttribute('aria-checked', 'false');
  await goal(3);
  await expect.poll(() => v.title()).toMatch(/^Tor! Feuerbach E1 5:1/);
  expect((await rec()).sounds).toBe(3);
});

test('026 US6-S5 alter Schlüssel "Ton bei Toren" an: startet mit "Ton an" (nach der ersten Berührung)', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { v, goal, rec } = await open(page, recorded, relay, newDevice, (p) =>
    presetStorage(p, { 'torticker-goal-sound': '1' }),
  );
  // der Browser hat den Ton noch nicht freigegeben: ehrlich "Ton aus", die gemerkte Wahl bleibt (F21)
  await expect(ton(v)).toHaveText('Ton aus');
  await touch(v);
  await expect(ton(v)).toHaveText('Ton an');
  expect((await rec()).sounds).toBe(0);
  await goal(1);
  await expect.poll(async () => (await rec()).sounds).toBe(1);
});

test('026 US6-S5 gemerkt auf dem Gerät: bleibt nach Neuladen; ohne nutzbaren Speicher "Ton aus" nach dem Neuladen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { links, v } = await open(page, recorded, relay, newDevice);
  await ton(v).click();
  await expect(ton(v)).toHaveText('Ton an');
  await v.reload();
  await expect(tafel(v, 'E1')).toBeVisible();
  await touch(v);
  await expect(ton(v)).toHaveText('Ton an');

  // Speicher gesperrt: einschalten geht bis zum Neuladen
  const w = await openViewerWith(newDevice, relay, links, blockStorage);
  await ton(w).click();
  await expect(ton(w)).toHaveText('Ton an');
  await w.reload();
  await touch(w);
  await expect(ton(w)).toHaveText('Ton aus');
});

test('026 US6-S6 gesperrter Ton nach Neuladen: Berührung irgendwo schaltet frei (ohne Probeton), Tipp auf den Knopf mit Probeton', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  test.slow();
  const { v, goal, rec } = await open(page, recorded, relay, newDevice);
  await ton(v).click();
  await expect(ton(v)).toHaveText('Ton an');
  const before = (await rec()).sounds;

  // Berührung irgendwo: sofort "Ton an", ohne Probeton
  await v.reload();
  await expect(ton(v)).toHaveText('Ton aus');
  await expect(ton(v)).toHaveAttribute('aria-checked', 'false');
  // Uhr anhalten: kein Sekundentakt, der die Seite ohnehin neu zeichnet
  await v.clock.pauseAt(await v.evaluate(() => Date.now() + 1000));
  await touch(v);
  await expect(ton(v)).toHaveText('Ton an');
  expect((await rec()).sounds).toBe(0);
  await v.clock.resume();
  await goal(1);
  await expect.poll(async () => (await rec()).sounds).toBe(1);
  expect(before).toBe(1);

  // iOS sperrt nach der Rückkehr aus dem Hintergrund wieder
  await v.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(ton(v)).toHaveText('Ton aus');

  // Tipp auf den Knopf: schaltet frei, spielt den Probeton, zeigt "Ton an" (schaltet nicht aus)
  await v.reload();
  await expect(ton(v)).toHaveText('Ton aus');
  expect((await rec()).sounds).toBe(0);
  await ton(v).tap();
  await expect(ton(v)).toHaveText('Ton an');
  await expect(ton(v)).toHaveAttribute('aria-checked', 'true');
  expect(await rec()).toMatchObject({ sounds: 1, lastSound: 'pfiff' });
  // ein zweiter Tipp schaltet jetzt aus
  await ton(v).tap();
  await expect(ton(v)).toHaveText('Ton aus');
  expect((await rec()).sounds).toBe(1);
});

test('026 US6-S8 200 % Schrift: der Knopf im Kopf bleibt sichtbar und lesbar, der Kopf wird zweizeilig', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { v } = await open(page, recorded, relay, newDevice);
  await zoom200(v);
  for (const id of ['ton', 'kopf-teilen', 'kopf-hilfe']) {
    const l = v.getByTestId(id);
    await expect(l).toBeVisible();
    const box = await l.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
    expect((box?.x ?? -1) + (box?.width ?? 0)).toBeLessThanOrEqual(188);
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
  }
  await expect(ton(v)).toHaveText('Ton aus');
  // Text ganz im Knopf, nichts abgeschnitten
  expect(await ton(v).evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight)).toBe(true);
  await noHorizontalScroll(v);
  expect(await height(v.getByTestId('spieltag-kopf'))).toBeGreaterThan(80);
});

test('026 US6-S9 Tab-Titel und Vibration gelten unabhängig von "Ton"; in der App-Ansicht der Trainer gibt es keinen Ton', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { v, goal, rec } = await open(page, recorded, relay, newDevice);
  // Ton aus: Tab-Titel und Vibration trotzdem
  await expect(ton(v)).toHaveText('Ton aus');
  await goal(1);
  await expect.poll(() => v.title()).toBe('Tor! Feuerbach E1 3:1');
  await expect.poll(async () => (await rec()).vibrations).toBe(1);
  expect((await rec()).sounds).toBe(0);

  // Spieltag der Trainer in der App (028 US3): weiter kein Ton, auch wenn die Eltern-Ansicht auf diesem Gerät "Ton"
  // an gemerkt hat
  await page.clock.setSystemTime(Date.now() + relay.offsetMs);
  await page.evaluate(() => window.localStorage.setItem('torticker-goal-sound', '1'));
  await page.goto('./#/live-spieltag/dashboard');
  await expect(page.locator('[data-testid="tafel"][data-team="E1"]').getByTestId('tafel-stand')).toHaveText('3:1');
  await expect(page.getByTestId('ton')).toHaveCount(0);
  await expect(page.getByRole('switch')).toHaveCount(0);
  expect(await recorded()).toMatchObject({ sounds: 0, vibrations: 0 });
});

test('026 US6-S6 scheitert das Freischalten, laufen Anzeige und gemerkte Wahl nicht auseinander', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const { v } = await open(page, recorded, relay, newDevice, (p) => presetStorage(p, { 'torticker-goal-sound': '1' }));
  const saved = () => v.evaluate(() => window.localStorage.getItem('torticker-goal-sound'));
  const block = (on: boolean) =>
    v.evaluate((b) => ((window as unknown as { __rec: { blockAudio: boolean } }).__rec.blockAudio = b), on);
  // gemerkt "an", aber gesperrt: "Ton aus"; der Browser lehnt auch den Tipp auf den Knopf ab
  await expect(ton(v)).toHaveText('Ton aus');
  expect(await saved()).toBe('1');
  await block(true);
  await ton(v).tap();
  await expect.poll(saved).toBe('0');
  await expect(ton(v)).toHaveText('Ton aus');
  await expect(ton(v)).toHaveAttribute('aria-checked', 'false');
  // später erlaubt der Browser den Ton: ein Tipp schaltet ein, Anzeige und Wahl stimmen überein
  await block(false);
  await ton(v).tap();
  await expect(ton(v)).toHaveText('Ton an');
  expect(await saved()).toBe('1');
  // Ausschalten, dann Einschalten bei gesperrtem Browser: bleibt aus, auch gemerkt
  await ton(v).tap();
  await expect(ton(v)).toHaveText('Ton aus');
  await block(true);
  await ton(v).tap();
  await expect(ton(v)).toHaveText('Ton aus');
  await expect.poll(saved).toBe('0');
});
