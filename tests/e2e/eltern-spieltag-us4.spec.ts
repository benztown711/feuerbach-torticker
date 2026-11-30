import type { Page } from '@playwright/test';
import { expect, test, type Recorded } from './fixtures';
import { MIN, SEC } from './helpers';
import {
  createLive,
  e1WithGoals,
  linkData,
  MATCHDAY,
  onMatchday,
  openViewer,
  recordedOf,
  sendAs,
  sendPlan,
  type LiveLinks,
} from './live-helpers';
import type { FakeRelay } from './relay';
import {
  abschnitt,
  blockStorage,
  e1Ended,
  e2Running,
  height,
  noHorizontalScroll,
  openViewerWith,
  parentTrainer,
  planGame,
  presetStorage,
  settle,
  tafel,
  zeile,
  zoom200,
} from './spieltag-helpers';

/**
 * Spec 026 US4: Filter je Mannschaft ("Alle · E1 · E2"). Heute ist Sa 07.11.2026, 10:41 Uhr. Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });

const T = MATCHDAY;
/** Merkschlüssel je Link (Thema des Live-Spieltags). */
const keyOf = (links: LiveLinks): string => `torticker-spieltag-filter:${String(linkData(links.viewer).t)}`;
const APP_TITLE = 'Feuerbach Torticker';
const chip = (p: Page, key: string) => p.getByTestId(`filter-${key}`);

/** E2 läuft 2:1, E1 hat 1:0 gewonnen und beginnt später wieder (10:51), nächste Woche je ein Spiel. */
async function scene(page: Page, recorded: () => Promise<Recorded>, relay: FakeRelay): Promise<LiveLinks> {
  const links = await parentTrainer(page, recorded, relay);
  await sendAs(relay, links.trainer, e2Running(Date.now() + relay.offsetMs));
  await sendAs(relay, links.trainer, e1Ended(Date.now() + relay.offsetMs));
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'p1', team: 'E1', time: '10:51' }),
    planGame({ id: 'f1', team: 'E1', date: '2026-11-14', time: '10:00' }),
    planGame({ id: 'f2', team: 'E2', date: '2026-11-14', time: '11:00', opp: 'SKV Rutesheim' }),
  ]);
  return links;
}

test('026 US4-S1 US4-S2 Leiste "Alle · E1 · E2" unter dem Kopf; "E2" zeigt nur E2, "Spiel nicht dabei?" bleibt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  test.slow();
  const links = await scene(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  await settle(v);

  // S1: Gruppe "Mannschaft", Reihenfolge wie im Spieltag, "Alle" gewählt, Knöpfe mindestens 64 × 64 pt
  const group = v.getByRole('group', { name: 'Mannschaft' });
  await expect(group.getByRole('button')).toHaveText(['Alle', 'E1', 'E2']);
  await expect(chip(v, 'all')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(v, 'E1')).toHaveAttribute('aria-pressed', 'false');
  for (const key of ['all', 'E1', 'E2']) {
    const box = await chip(v, key).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
  }
  // unter dem Kopf, vor "Jetzt"
  const order = await v
    .locator('[data-testid="spieltag-kopf"], [data-testid="filter"], [data-testid="abschnitt-jetzt"]')
    .evaluateAll((l) => l.map((e) => e.getAttribute('data-testid')));
  expect(order).toEqual(['spieltag-kopf', 'filter', 'abschnitt-jetzt']);
  // gewählt ist deutlich anders gefüllt
  const fill = (key: string) => chip(v, key).evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(await fill('all')).not.toBe(await fill('E1'));
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(zeile(v, 'E1').first()).toBeVisible();

  // S2: "E2": nur Spiele von E2 in allen Abschnitten
  await chip(v, 'E2').click();
  await expect(chip(v, 'E2')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(v, 'all')).toHaveAttribute('aria-pressed', 'false');
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(abschnitt(v, 'gleich')).toHaveCount(0);
  await expect(abschnitt(v, 'vorbei')).toHaveCount(0);
  await expect(v.getByTestId('selbst-tickern')).toBeVisible();
  await v.getByTestId('spielplan-toggle').click();
  await expect(v.locator('[data-testid^="spielplan-zeile-"]')).toHaveText([/E2 gegen SKV Rutesheim/]);

  // "E1": Tafel weg, "Gleich" und "Vorbei" (mit Titel je Filter) bleiben
  await chip(v, 'E1').click();
  await expect(abschnitt(v, 'jetzt')).toHaveCount(0);
  await expect(abschnitt(v, 'gleich').getByTestId('zeile')).toHaveCount(1);
  await expect(abschnitt(v, 'vorbei').getByRole('heading', { level: 2 })).toHaveText('Vorbei · E1 · letzte 10');
  await expect(v.getByTestId('selbst-tickern')).toBeVisible();

  // zurück auf "Alle"
  await chip(v, 'all').click();
  await expect(abschnitt(v, 'jetzt')).toBeVisible();
  await expect(abschnitt(v, 'vorbei').getByRole('heading', { level: 2 })).toHaveText('Vorbei');
});

test('026 US4-S3 Wahl bleibt nach Neuladen; ohne nutzbaren Speicher nur bis zum Neuladen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  await sendAs(relay, links.trainer, e1Ended(T));
  const v = await openViewer(newDevice, relay, links);
  await chip(v, 'E2').click();
  await expect(chip(v, 'E2')).toHaveAttribute('aria-pressed', 'true');
  expect(await v.evaluate((k) => window.localStorage.getItem(k), keyOf(links))).toBe('E2');
  await v.reload();
  await expect(chip(v, 'E2')).toHaveAttribute('aria-pressed', 'true');
  await expect(abschnitt(v, 'vorbei')).toHaveCount(0);

  // Privates Surfen: Speicher gesperrt, die Wahl gilt bis zum Neuladen
  const w = await openViewerWith(newDevice, relay, links, blockStorage);
  await expect(chip(w, 'all')).toHaveAttribute('aria-pressed', 'true');
  await chip(w, 'E2').click();
  await expect(chip(w, 'E2')).toHaveAttribute('aria-pressed', 'true');
  await expect(abschnitt(w, 'vorbei')).toHaveCount(0);
  await w.reload();
  await expect(chip(w, 'all')).toHaveAttribute('aria-pressed', 'true');
  await expect(abschnitt(w, 'vorbei')).toBeVisible();
});

test('026 US4-S4 gemerkte Mannschaft gehört nicht mehr zum Spieltag: "Alle"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  await sendAs(relay, links.trainer, e1Ended(T));
  const v = await openViewerWith(newDevice, relay, links, (p) => presetStorage(p, { [keyOf(links)]: 'E9' }));
  await expect(chip(v, 'all')).toHaveAttribute('aria-pressed', 'true');
  await expect(chip(v, 'E9')).toHaveCount(0);
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(abschnitt(v, 'vorbei')).toBeVisible();
});

test('026 US4-S5 Spieltag mit genau einer Mannschaft: keine Leiste, "Vorbei" wie bei "Alle"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'], without: ['E1'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  const v = await openViewerWith(newDevice, relay, links, (p) => presetStorage(p, { [keyOf(links)]: 'E2' }));
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(v.getByTestId('filter')).toHaveCount(0);
  await expect(v.getByRole('group', { name: 'Mannschaft' })).toHaveCount(0);
});

test('026 US4-S6 Tor in E1 bei Filter "E2": kein Tab-Titel, keine Ansage, keine Vibration, kein Ton; bei "Alle" schon', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  await sendAs(relay, links.trainer, e1WithGoals());
  const v = await openViewer(newDevice, relay, links);
  const rec = recordedOf(v);
  // F11: nach dem Filter läuft nur E2, die Tafel ist normal (ohne Filter beide kompakt)
  await expect(tafel(v, 'E1')).toHaveAttribute('data-compact', '1');
  await chip(v, 'E2').click();
  await expect(tafel(v, 'E1')).toHaveCount(0);
  await expect(tafel(v, 'E2')).not.toHaveAttribute('data-compact', '1');
  await v.getByTestId('ton').click();
  await expect(v.getByTestId('ton')).toHaveText('Ton an');
  expect((await rec()).sounds).toBe(1);

  let seq = 0;
  const goalE1 = async (n: number): Promise<void> => {
    const elapsed = relay.nowMs() - T;
    await sendAs(
      relay,
      links.trainer,
      e1WithGoals(
        Array.from({ length: n }, (_, i) => ({ side: 'own' as const, minute: 32 + i, section: 2, who: 'Tom' })),
        T + elapsed + 1000 * ++seq,
        elapsed / MIN,
      ),
    );
  };
  await goalE1(1);
  await v.clock.runFor(8 * SEC);
  await expect(tafel(v, 'E1')).toHaveCount(0);
  expect(await v.title()).toBe(APP_TITLE);
  await expect(v.getByTestId('dash-goal-announce')).toHaveText('');
  expect(await rec()).toMatchObject({ sounds: 1, vibrations: 0 });

  // "Alle": Tore von E1 melden sich wieder
  await chip(v, 'all').click();
  await goalE1(2);
  await expect.poll(() => v.title()).toMatch(/^Tor! Feuerbach E1 /);
  await expect(v.getByTestId('dash-goal-announce')).toContainText('Tom');
  await expect.poll(async () => (await rec()).sounds).toBe(2);
  expect((await rec()).vibrations).toBe(1);
});

test('026 US4-S7 200 % Schrift: Leiste umbricht, kein Knopf verschwindet, kein waagrechtes Scrollen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  const v = await openViewer(newDevice, relay, links);
  await zoom200(v);
  const keys = ['all', 'E1', 'E2'];
  for (const key of keys) {
    await expect(chip(v, key)).toBeVisible();
    const box = await chip(v, key).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
    expect((box?.x ?? -1) + (box?.width ?? 0)).toBeLessThanOrEqual(188);
  }
  await noHorizontalScroll(v);
  expect(await height(chip(v, 'E2'))).toBeGreaterThanOrEqual(64);
});

test('026 US4-S3 die Wahl gilt je Link: ein anderer Spieltag auf demselben Handy beginnt mit "Alle"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  const v = await openViewerWith(newDevice, relay, links, (p) => presetStorage(p, { [keyOf(links)]: 'E2' }));
  await expect(chip(v, 'E2')).toHaveAttribute('aria-pressed', 'true');
  // gleicher Speicher des Handys, anderer Link (anderes Thema): dessen Wahl bleibt unberührt
  await v.evaluate(() => window.localStorage.setItem('torticker-spieltag-filter:anderer-spieltag', 'E1'));
  expect(await v.evaluate((k) => window.localStorage.getItem(k), keyOf(links))).toBe('E2');
  await chip(v, 'all').click();
  expect(await v.evaluate(() => window.localStorage.getItem('torticker-spieltag-filter:anderer-spieltag'))).toBe('E1');
  expect(await v.evaluate((k) => window.localStorage.getItem(k), keyOf(links))).toBe('all');
});

test('026 FR-W25 US4-S6 offene Spielseite meldet Tore ihres Spiels, auch wenn der Filter eine andere Mannschaft zeigt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Running(T));
  await sendAs(relay, links.trainer, e1WithGoals());
  const v = await openViewerWith(newDevice, relay, links, (p) => presetStorage(p, { [keyOf(links)]: 'E2' }));
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(tafel(v, 'E1')).toHaveCount(0);
  // Spielseite von E1 (ohne ihre Tafel im Spieltag) öffnen
  const base = new URL(v.url()).hash;
  await v.evaluate((h) => (window.location.hash = h), `${base}/tore/E1/spiel-E1`);
  await expect(v.getByTestId('torliste')).toBeVisible();
  let seq = 0;
  const goalE1 = async (): Promise<void> => {
    const elapsed = relay.nowMs() - T;
    await sendAs(
      relay,
      links.trainer,
      e1WithGoals([{ side: 'own', minute: 33, section: 2, who: 'Tom' }], T + elapsed + 1000 * ++seq, elapsed / MIN),
    );
  };
  await goalE1();
  await expect.poll(() => v.title()).toMatch(/^Tor! Feuerbach E1 /);
  await expect(v.getByTestId('dash-goal-announce')).toContainText('Tom');
  // zurück im Spieltag: Filter "E2" wirkt wieder, Tore von E1 melden sich nicht mehr
  await v.getByTestId('spielseite-zurueck').click();
  await expect(tafel(v, 'E1')).toHaveCount(0);
});
