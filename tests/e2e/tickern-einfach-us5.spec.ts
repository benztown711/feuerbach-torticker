import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { MIN } from './helpers';
import { openViewer, sendPlan } from './live-helpers';
import { iphoneSe, inView, planGame, settle, tafel, zeile } from './spieltag-helpers';
import {
  expectTouchTarget,
  latestState,
  localGames,
  openFreeGame,
  sheet,
  startAsParent,
  statesOf,
  tickerTrainer,
} from './tickern-helpers';

/**
 * Spec 027 US5: Schutz vor doppeltem Tickern und Nachsenden bleiben (FR-T38 bis FR-T41). Uhr der Geräte
 * Sa 07.11.2026, 10:41; Planspiel E1 gegen FV Zuffenhausen. Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });
test.slow();

const SPIEL = /#\/live\/[A-Za-z0-9_-]+\/spiel\/[\w-]+$/;

async function openSheet(p: Page, name: string): Promise<void> {
  await openFreeGame(p, 'p1');
  await p.getByTestId('free-game-tick').click();
  await expect(sheet(p)).toBeVisible();
  await p.getByTestId('ticker-start-name').fill(name);
}

test('027 US5-S1 US5-S3 Doppeltipp gibt ein Spiel; Meldung vor dem Anpfiff', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links);
  const z = await openViewer(newDevice, relay, links);
  await settle(p);
  await openSheet(p, 'Paul');

  // S1: nach dem ersten Tipp gesperrt mit "Wird gestartet …"
  const go = p.getByTestId('ticker-go');
  await go.dblclick();
  await expect(go).toHaveText('Wird gestartet …');
  await expect(go).toBeDisabled();
  await expect(p).toHaveURL(SPIEL);
  expect(await localGames(p)).toBe(1);

  // S3: noch vor dem Anpfiff meldet das Handy, dass es tickert
  await expect(p.getByTestId('btn-kickoff')).toBeVisible();
  await expect.poll(async () => (await latestState(relay, links.viewer))?.by).toBe('Paul');
  await settle(z);
  await expect(zeile(z, 'E1').getByTestId('zeile-detail')).toContainText('Paul tickert');
});

test('027 US5-S2 SC-027-07 zwei Handys starten fast gleichzeitig: genau ein Spiel, eine Tafel, das andere Handy zeigt "tickert bereits"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links);
  const a = await openViewer(newDevice, relay, links);
  const z = await openViewer(newDevice, relay, links);
  await settle(p);
  await settle(a);
  await openSheet(p, 'Paul');
  await openSheet(a, 'Anna');

  // Beide tippen zugleich. Kommt Pauls Meldung schon vorher bei Anna an, zeigt ihr Blatt "tickert bereits" und
  // ihr Tipp trifft keinen "Los geht’s" mehr; das Ergebnis ist dasselbe.
  const tap = (x: Page) =>
    x
      .getByTestId('ticker-go')
      .click({ timeout: 2_000 })
      .catch(() => undefined);
  await Promise.all([tap(p), tap(a)]);
  // Spätestens nach 3 Sekunden steht fest, wer tickert: zuerst angekommen bzw. bei Gleichzeitigkeit der zuletzt
  // gespeicherte Stand (US5-S2).
  await expect
    .poll(
      async () => [
        SPIEL.test(p.url()) ? 'spiel' : await sheet(p).getAttribute('data-case'),
        SPIEL.test(a.url()) ? 'spiel' : await sheet(a).getAttribute('data-case'),
      ],
      { timeout: 6_000 },
    )
    .toEqual(expect.arrayContaining(['spiel', 'busy']));
  const [winner, loser, name] = SPIEL.test(p.url()) ? [p, a, 'Paul'] : [a, p, 'Anna'];
  await expect(sheet(loser).getByRole('heading')).toHaveText(`${name} tickert bereits.`);
  await expect(loser.getByTestId('ticker-busy-watch')).toBeVisible();
  await expect(loser.getByTestId('ticker-cancel')).toBeVisible();
  // Das andere Handy hat sein Spiel nur bei sich gelöscht, ohne Grabstein: es gibt genau eine Tafel
  expect(await localGames(loser)).toBe(0);
  expect(await localGames(winner)).toBe(1);
  await winner.getByTestId('btn-kickoff').click();
  await settle(winner);
  await settle(z);
  await expect(tafel(z, 'E1')).toHaveCount(1);
  await expect(tafel(z, 'E1').getByTestId('tafel-zeile')).toContainText(`${name} tickert`);
  expect((await statesOf(relay, links.viewer)).filter((s) => s.gameId === 'p1' && s.state !== 'live')).toEqual([]);
});

test('027 US5-S4 Netz weg nach dem Start: lokal weiter, Tore gehen in Reihenfolge raus', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links);
  await settle(p);
  await startAsParent(p, 'p1', 'Paul');
  await p.getByTestId('btn-kickoff').click();
  await settle(p);

  await relay.setOffline(p.context(), true);
  await p.clock.runFor(MIN);
  await p.getByTestId('btn-goal-opp').click();
  await p.clock.runFor(MIN);
  await p.getByTestId('btn-goal-own').click();
  await p.getByTestId('scorer-picker').getByRole('button', { name: /Ohne/ }).click();
  await expect(p.getByTestId('ticker-status-line1')).toHaveText(/^Kein Netz/);
  await expect(p.getByTestId('ticker-status-line2')).toHaveText('2 Tore warten, gehen automatisch raus');
  await expect(sheet(p)).toHaveCount(0);

  await relay.setOffline(p.context(), false);
  await settle(p);
  await expect
    .poll(async () => (await latestState(relay, links.viewer))?.goals?.map((g) => (g as { side?: string }).side))
    .toEqual(['opp', 'own']);
});

test('027 US5-S5 "Anpfiff" und "Spiel läuft schon" nebeneinander, 64 pt, iPhone SE ohne Scrollen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:30' })]);
  const p = await openViewer(newDevice, relay, links);
  const z = await openViewer(newDevice, relay, links);
  await settle(p);
  await iphoneSe(p);
  await startAsParent(p, 'p1', 'Paul');
  const kick = p.getByTestId('btn-kickoff');
  const late = p.getByTestId('btn-late');
  await expect(late).toHaveText('Spiel läuft schon');
  for (const b of [kick, late]) {
    expect((await b.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(64);
    expect(await inView(p, b)).toBe(true);
  }
  const [kb, lb] = [await kick.boundingBox(), await late.boundingBox()];
  expect(Math.abs((kb?.y ?? 0) - (lb?.y ?? 1))).toBeLessThan(2);

  // Blatt aus Spec 023 unverändert: 2. Halbzeit, noch 10 Minuten, 1:1
  await late.click();
  await expect(p.getByTestId('late-sheet')).toBeVisible();
  await p.getByTestId('late-choice-s2').click();
  for (let i = 0; i < 3; i++) await p.getByTestId('late-rest-m5').click();
  await expect(p.getByTestId('late-rest')).toHaveText('Noch 10 Min');
  await p.getByTestId('late-own-plus').click();
  await p.getByTestId('late-opp-plus').click();
  await p.getByTestId('late-save').click();
  await settle(p);
  await settle(z);
  await expect(tafel(z, 'E1').getByTestId('tafel-stand')).toHaveText('1:1');
});

test('027 US5-S6 abgelöstes Handy erfasst nur noch lokal', async ({ page, recorded, relay, newDevice }) => {
  const links = await tickerTrainer(page, recorded, relay);
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const p = await openViewer(newDevice, relay, links);
  const a = await openViewer(newDevice, relay, links);
  await settle(p);
  await startAsParent(p, 'p1', 'Paul');
  await p.getByTestId('btn-kickoff').click();
  await settle(p);
  await settle(a);
  await tafel(a, 'E1').getByTestId('alle-tore').click();
  await a.getByTestId('spielmenue').click();
  await a.getByTestId('spielmenue-uebernehmen').click();
  await a.getByTestId('ticker-takeover-name').fill('Anna');
  await a.getByTestId('ticker-takeover-yes').click();
  await expect(a).toHaveURL(SPIEL);
  await a.getByTestId('btn-goal-opp').click();
  await settle(a);
  await settle(p);
  await expect(p.getByTestId('live-handed-over')).toContainText(
    'Anna tickert jetzt E1. Hier wird nur noch lokal erfasst.',
  );
  await expectTouchTarget(a.getByTestId('btn-goal-opp'));
});
