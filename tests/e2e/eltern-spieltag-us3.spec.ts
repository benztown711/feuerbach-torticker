import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { later, openTrainerSection, openViewer, sendAs, sendPlan, liveSnap } from './live-helpers';
import {
  abschnitt,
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
  tafel,
  tickButton,
  zeile,
  zoom200,
} from './spieltag-helpers';

/**
 * Spec 026 US3: Ticker-Knopf "Ich tickere dieses Spiel" unter der "Gleich"-Zeile (Regel F15) und fester Platz
 * "Spiel nicht dabei? Selbst tickern". Uhr der Handys: Sa 07.11.2026, kurz nach 10:41. Den Ablauf dahinter
 * (Spec 024, unverändert) prüfen "026 US3-S8" und "026 US3-S10" in eltern-tickern.spec.ts.
 */

test.use({ serviceWorkers: 'block' });
// Trainer-Handy mit Eltern-Paket und Eltern-Handys: mehr Zeit als ein Einzeltest.
test.slow();

const now = (relay: { offsetMs: number }) => Date.now() + relay.offsetMs;
const detail = (p: Page, team: string) =>
  abschnitt(p, 'gleich').locator(`[data-testid="zeile"][data-team="${team}"]`).getByTestId('zeile-detail');

test('026 US3-S1 US3-S7 US3-S9 US3-S12 Knopf unter der Zeile, fester Platz vor "Vorbei", keine Knöpfe an Tafeln', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay);
  await sendAs(relay, links.trainer, e2Running(now(relay)));
  await sendAs(relay, links.trainer, e1Ended(now(relay)));
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const v = await openViewer(newDevice, relay, links);
  await settle(v);

  // S1: eigener Knopf unter der Zeile, in einer Karte, nicht verschachtelt
  const btn = tickButton(v, 'E1');
  await expect(btn).toHaveText('Ich tickere dieses Spielbin in der Halle');
  await expect(btn).toHaveAccessibleName('Ich tickere dieses Spiel bin in der Halle');
  expect(await height(btn)).toBeGreaterThanOrEqual(64);
  const card = v.getByTestId('tick-karte-p1');
  expect((await btn.boundingBox())?.width).toBeCloseTo((await card.boundingBox())?.width ?? 0, -1);
  await expect(detail(v, 'E1')).toHaveText(/^gegen FV Zuffenhausen · in \d+ Min · niemand tickert$/);
  await expect(card.getByTestId('zeile').getByRole('button')).toHaveCount(0);
  await expect(card.getByTestId('zeile')).not.toHaveRole('button');
  await expect(card.locator('button button')).toHaveCount(0);

  // S7: keine Ticker-Knöpfe an Tafeln und unter "Vorbei"
  await expect(tafel(v, 'E2').getByRole('button')).toHaveText(['Alle Tore']);
  await expect(abschnitt(v, 'vorbei').locator('.zeile-karte__tick')).toHaveCount(0);

  // S9: fester Platz nach "Gleich", vor "Vorbei", gestrichelt, volle Breite, kein Textlink
  const self = v.getByTestId('selbst-tickern');
  await expect(self).toHaveText('Spiel nicht dabei? Selbst tickernz. B. Turnierspiel, das nicht im Spielplan steht');
  expect(await height(self)).toBeGreaterThanOrEqual(64);
  expect(await self.evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe('dashed');
  const order = await v
    .locator('[data-testid="abschnitt-gleich"], [data-testid="selbst-tickern"], [data-testid="abschnitt-vorbei"]')
    .evaluateAll((l) => l.map((e) => e.getAttribute('data-testid')));
  expect(order).toEqual(['abschnitt-gleich', 'selbst-tickern', 'abschnitt-vorbei']);

  // S12: iPhone SE: Zeile, Knopf und Überschrift "Gleich" ohne Scrollen (nach dem einmaligen Hinweis, 026 US7);
  // bei 200 % und 320 pt kein waagrechtes Scrollen
  await v.getByTestId('hinweis-ok').click();
  await iphoneSe(v);
  await v.evaluate(() => window.scrollTo(0, 0));
  for (const l of [abschnitt(v, 'gleich').getByRole('heading'), card.getByTestId('zeile'), btn])
    expect(await inView(v, l)).toBe(true);
  for (const size of [schmal, zoom200]) {
    await size(v);
    await noHorizontalScroll(v);
    expect(await height(btn)).toBeGreaterThanOrEqual(64);
    expect(await height(self)).toBeGreaterThanOrEqual(64);
  }
});

test('026 US3-S2 US3-S3 US3-S4 US3-S5 US3-S6 30 Minuten vorher, überfällig, ohne Anstoß, nur das früheste, abgesagt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay);
  const v0 = now(relay);
  // Anstoß in 31 Minuten (auf die Minute der Handy-Uhr gerechnet)
  const at = (minutes: number) => {
    const d = new Date(v0 + minutes * MIN);
    const local = new Intl.DateTimeFormat('de-DE', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Berlin',
    }).format(d);
    return local;
  };
  const e1Time = at(31);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'p1', team: 'E1', time: e1Time }),
    planGame({ id: 'p2', team: 'E2', time: '10:30', opp: 'SKV Rutesheim' }),
    planGame({ id: 'p3', team: 'E2', opp: 'SV Zuffenhausen' }),
  ]);
  const v = await openViewer(newDevice, relay, links);
  await settle(v);

  // S2: 31 Minuten vorher kein Knopf, kein "niemand tickert"
  await expect(zeile(v, 'E1')).toBeVisible();
  await expect(tickButton(v, 'E1')).toHaveCount(0);
  await expect(detail(v, 'E1')).not.toContainText('niemand tickert');

  // S3: überfällig: Knopf mit "Anstoß vor … Min"; S5: nur das früheste der Mannschaft
  await expect(v.getByTestId('tick-p2')).toBeVisible();
  await expect(detail(v, 'E2').first()).toHaveText(/^gegen SKV Rutesheim · Anstoß vor \d+ Min · niemand tickert$/);
  await expect(v.getByTestId('tick-p3')).toHaveCount(0);

  // S2: genau 30 Minuten vorher steht er
  await later(v, relay, 70_000);
  await expect(v.getByTestId('tick-p1')).toBeVisible();

  // S6 abgesagt, S4 ohne Anstoßzeit: p2 abgesagt, dann hat p3 (ohne Anstoß) den Knopf
  await sendPlan(relay, links.trainer, [
    { ...planGame({ id: 'p2', team: 'E2', time: '10:30', opp: 'SKV Rutesheim', c: true }), u: 2 },
  ]);
  await settle(v);
  await expect(v.getByTestId('tick-p2')).toHaveCount(0);
  await expect(zeile(v, 'E2').filter({ hasText: 'SKV Rutesheim' }).getByTestId('zeile-detail')).toHaveText(
    'gegen SKV Rutesheim · abgesagt',
  );
  await expect(v.getByTestId('tick-p3')).toBeVisible();
});

test('026 US3-S6 US3-S11 US1-S12 kein Knopf: angelegt, ohne Verbindung, Tickern aus, Trainer-Handy', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentTrainer(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  await settle(v);
  // US1-S12: leerer Spieltag, "Spiel nicht dabei? Selbst tickern" bleibt
  await expect(v.getByTestId('spieltag-leer')).toContainText('Heute kein Spiel');
  await expect(v.getByTestId('selbst-tickern')).toBeVisible();

  await sendPlan(relay, links.trainer, [
    planGame({ id: 'p1', team: 'E1', time: '10:51' }),
    planGame({ id: 'p2', team: 'E2', time: '10:55', opp: 'SKV Rutesheim' }),
  ]);
  await settle(v);
  await expect(v.getByTestId('tick-p1')).toBeVisible();
  await expect(v.getByTestId('tick-p2')).toBeVisible();

  // ohne Verbindung
  relay.fail = true;
  await expect(v.getByTestId('spieltag-status')).toHaveAttribute('data-state', 'offline');
  await expect(v.getByTestId('tick-p1')).toHaveCount(0);
  relay.fail = false;
  await settle(v);
  await expect(v.getByTestId('tick-p1')).toBeVisible();

  // angelegt (Paul tickert): kein Knopf
  await sendAs(relay, links.trainer, {
    ...liveSnap({ team: 'E2', now: now(relay), gameId: 'p2', opp: 'SKV Rutesheim', createdAgo: 1 }),
    by: 'Paul',
  });
  await settle(v);
  await expect(v.getByTestId('tick-p2')).toHaveCount(0);
  await expect(detail(v, 'E2')).toHaveText('gegen SKV Rutesheim · Paul tickert');

  // "Eltern dürfen tickern" für E1 aus
  await page.goto('./#/live-spieltag');
  await openTrainerSection(page);
  await page.getByTestId('parent-allow-E1').click();
  await expect(page.getByTestId('parent-allow-E1')).toHaveAttribute('aria-checked', 'false');
  await settle(page);
  await settle(v);
  await expect(v.getByTestId('tick-p1')).toHaveCount(0);

  // US3-S11: Trainer-Handy: weder Knopf noch fester Platz
  const tr = await openViewer(async () => page, relay, links);
  await settle(tr);
  await expect(zeile(tr, 'E1')).toBeVisible();
  await expect(tr.locator('.zeile-karte__tick')).toHaveCount(0);
  await expect(tr.getByTestId('selbst-tickern')).toHaveCount(0);
});
