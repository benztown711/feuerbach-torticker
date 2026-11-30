import { expect, test } from './fixtures';
import { openViewer, sendPlan } from './live-helpers';
import { setupPlan } from './plan-helpers';

/**
 * Spec 015 US7: Ganzer Spielplan für Eltern. Unter den Karten steht "Spielplan": kommende Spiele ab morgen nach
 * Datum (das nächste aufgeklappt), darunter eingeklappt "Vergangene Spiele" mit Endstand. Heute ist Sa 07.11.2026.
 */

// Service Worker blockieren, damit WebKit die Anfragen an den Vermittlungsdienst durch den Nachbau leitet (fixtures.ts).
test.use({ serviceWorkers: 'block' });

const entry = (i: string, k: string, d: string, more: Record<string, unknown> = {}) => ({
  i,
  k,
  d,
  t: '12:00',
  h: 1,
  o: 'TSV Musterstadt',
  w: 'Kreisstaffel',
  u: 1,
  ...more,
});

const PLAN = [
  entry('heute', 'E1', '2026-11-07'),
  entry('a', 'E1', '2026-11-14', { t: '11:00' }),
  entry('b', 'E2', '2026-11-14', { h: 0, o: 'SV Beispielhausen' }),
  entry('c', 'E1', '2026-11-21', { o: 'FC Probestadt' }),
  entry('d', 'E2', '2026-11-21', { c: 1, o: 'SG Ausfall' }),
  entry('alt', 'E1', '2026-10-31', { h: 0, o: 'FC Kirchberg', s: [3, 1] }),
  entry('ab', 'E2', '2026-11-01', { c: 1, o: 'SV Regen' }),
  entry('offen', 'E2', '2026-11-28'),
];
delete (PLAN[7] as Record<string, unknown>).o;

test('015 US7-S1 US7-S2 026 US5-S7 Spielplan ab morgen nach Datum, zugeklappt, je Spiel Anstoß, Gegner, Wettbewerb', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  await sendPlan(relay, links.trainer, PLAN);
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('spielplan')).toBeVisible();
  // heutiges Spiel steht als Zeile unter "Gleich" darüber (026 US1-S7), nicht noch einmal im Plan
  await expect(v.getByTestId('abschnitt-gleich').locator('[data-testid="zeile"][data-team="E1"]')).toContainText(
    '12:00',
  );
  // 026 US5-S7: der Abschnitt ist beim Öffnen zugeklappt
  const toggle = v.getByTestId('spielplan-toggle');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(v.locator('[data-testid^="spielplan-zeile-"]')).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(v.getByTestId('spielplan-zeile-heute')).toHaveCount(0);

  const first = v.getByTestId('spielplan-tag-2026-11-14');
  await expect(first.getByRole('heading', { level: 3 })).toHaveText('Sa 14.11.');
  await expect(first.locator('[data-testid^="spielplan-zeile-"]')).toHaveText([
    /11:00.*E1 gegen TSV Musterstadt.*Kreisstaffel/,
    /12:00.*E2 bei SV Beispielhausen.*Kreisstaffel/,
  ]);

  const second = v.getByTestId('spielplan-tag-2026-11-21');
  await expect(second.getByRole('heading', { level: 3 })).toHaveText('Sa 21.11.');
  await expect(v.getByTestId('spielplan-zeile-c')).toContainText('E1 gegen FC Probestadt');
  await expect(v.getByTestId('spielplan-zeile-d')).toContainText('abgesagt');
});

test('015 US7-S3 026 F17 US5-S10 028 US3-S12 vergangene Spiele mit Endstand unter "Vorbei", im Spieltag der Eltern wie in der App', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  await sendPlan(relay, links.trainer, PLAN);
  const v = await openViewer(newDevice, relay, links);
  // 026 F17: "Vergangene Spiele" entfällt im Spieltag der Eltern ("Vorbei" zeigt sie)
  await expect(v.getByTestId('spielplan')).toBeVisible();
  await v.getByTestId('spielplan-toggle').click();
  await expect(v.getByTestId('dash-plan-past')).toHaveCount(0);
  await expect(v.getByText('Vergangene Spiele')).toHaveCount(0);
  // 026 US5-S10: Ergebnis und Absage aus dem Spielplan stehen stattdessen unter "Vorbei"
  const vorbei = v.getByTestId('abschnitt-vorbei').getByTestId('zeile');
  await expect(vorbei.filter({ hasText: 'FC Kirchberg' })).toContainText('3:1');
  await expect(vorbei.filter({ hasText: 'SV Regen' })).toContainText('abgesagt');

  // 028 US3-S12: der Spieltag der Trainer zeigt dasselbe wie die Eltern (vorher eingeklappt "Vergangene Spiele"):
  // neueste zuerst, mit Endstand bzw. "abgesagt"
  await page.goto('./#/live-spieltag/dashboard');
  await page.clock.runFor(5_000);
  await expect(page.getByText('Vergangene Spiele')).toHaveCount(0);
  const past = page.getByTestId('abschnitt-vorbei').getByTestId('zeile');
  const regen = past.filter({ hasText: 'SV Regen' });
  const kirchberg = past.filter({ hasText: 'FC Kirchberg' });
  // Datum je Zeile, Gegner, Ergebnis bzw. "abgesagt"
  await expect(regen).toContainText('01.11.');
  await expect(regen).toContainText('E2');
  await expect(regen).toContainText('abgesagt');
  await expect(kirchberg).toContainText('31.10.');
  await expect(kirchberg).toContainText('E1');
  await expect(kirchberg.getByTestId('zeile-ergebnis')).toHaveText('3:1');
  // neueste zuerst
  const order = await past.allInnerTexts();
  const iRegen = order.findIndex((t) => t.includes('SV Regen'));
  const iKirchberg = order.findIndex((t) => t.includes('FC Kirchberg'));
  expect(iRegen).toBeGreaterThanOrEqual(0);
  expect(iRegen).toBeLessThan(iKirchberg);
});

test('015 US7-S4 Planspiele ohne Gegner erscheinen nicht', async ({ page, recorded, relay, newDevice }) => {
  const links = await setupPlan(page, recorded, relay);
  await sendPlan(relay, links.trainer, PLAN);
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('spielplan')).toBeVisible();
  await v.getByTestId('spielplan-toggle').click();
  await expect(v.getByTestId('spielplan-zeile-offen')).toHaveCount(0);
  await expect(v.getByTestId('spielplan-tag-2026-11-28')).toHaveCount(0);
});
