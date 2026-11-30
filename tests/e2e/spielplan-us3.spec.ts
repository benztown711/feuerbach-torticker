import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { confirmYes, forward, MIN } from './helpers';
import { liveSnap, MATCHDAY, openViewer, planPayloads, sendAs, sendPlan } from './live-helpers';
import { addGame, openPlan, setupPlan, sync } from './plan-helpers';

/**
 * Spec 015 US3: Eltern sehen die nächsten Spiele. Seit Spec 026 stehen sie im Spieltag je Spiel: heutige Planspiele
 * als Zeile unter "Gleich", laufende als Tafel unter "Jetzt", beendete unter "Vorbei", spätere im "Spielplan".
 * Heute ist Sa 07.11.2026, 10:41 (MATCHDAY).
 */

// Service Worker blockieren, damit WebKit die Anfragen an den Vermittlungsdienst durch den Nachbau leitet (fixtures.ts).
test.use({ serviceWorkers: 'block' });

/** Planspiel in der Form der Plan-Meldung (contracts/plan-message.md). */
const entry = (i: string, k: string, d: string, o: string | null, more: Record<string, unknown> = {}) => ({
  i,
  k,
  d,
  t: '12:00',
  h: 1,
  ...(o === null ? {} : { o }),
  u: 1,
  ...more,
});

const gleich = (v: Page, key: string) =>
  v.getByTestId('abschnitt-gleich').locator(`[data-testid="zeile"][data-team="${key}"]`);

test('015 US3-S1 026 F14 US1-S8 US5-S1 heute kein Spiel: "Nächstes Spiel" und Spielplan; nach dem Spiel das Ergebnis unter "Vorbei"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  await sendPlan(relay, links.trainer, [entry('p1', 'E1', '2026-11-14', 'TSV Musterstadt', { w: 'Kreisstaffel' })]);
  const v = await openViewer(newDevice, relay, links);
  // 026 F14: statt "ALS NÄCHSTES" und Karte der Zustand ohne Spiel mit "Nächstes Spiel"; das Planspiel steht im "Spielplan" (F17)
  await expect(v.getByTestId('spieltag-leer')).toContainText('Heute kein Spiel');
  await expect(v.getByTestId('naechstes-spiel')).toContainText('Nächstes Spiel: Sa, 14.11.');
  await expect(v.getByTestId('naechstes-spiel')).toContainText('Feuerbach E1 gegen TSV Musterstadt');
  await expect(v.getByTestId('spieltag')).not.toContainText('ALS NÄCHSTES');
  await v.getByTestId('spielplan-toggle').click();
  await expect(v.getByTestId('spielplan-tag-2026-11-14')).toContainText('Sa 14.11.');
  await expect(v.getByTestId('spielplan-zeile-p1')).toContainText('TSV Musterstadt');

  // E1 hat heute gespielt: das Ergebnis steht unter "Vorbei", das nächste Spiel im "Spielplan"
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team: 'E1',
      now: MATCHDAY,
      opp: 'SV Vormittag',
      sections: 1,
      clock: [
        ['kickoff', 60, 1],
        ['fullTime', 35, 1],
      ],
      goals: [{ side: 'own', minute: 3 }],
    }),
  );
  await v.clock.runFor(5_000);
  const row = v.getByTestId('abschnitt-vorbei').getByTestId('zeile');
  await expect(row.getByTestId('zeile-ergebnis')).toHaveText('1:0');
  await expect(row.getByTestId('zeile-detail')).toHaveText('gegen SV Vormittag · Ende');
  await expect(v.getByTestId('spielplan-zeile-p1')).toContainText('TSV Musterstadt');
});

test('015 US3-S2 026 US1-S7 US2-S9 heute geplant, nicht angelegt: Zeile unter "Gleich" mit Anstoß, ohne Stand', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    entry('p1', 'E1', '2026-11-07', 'TSV Musterstadt'),
    entry('p2', 'E2', '2026-11-07', 'SV Beispielhausen', { h: 0, t: '11:00' }),
  ]);
  const v = await openViewer(newDevice, relay, links);
  // nach Anstoß: E2 (11:00) vor E1 (12:00)
  await expect(v.getByTestId('abschnitt-gleich').getByTestId('zeile')).toHaveCount(2);
  await expect(v.getByTestId('abschnitt-gleich').getByTestId('zeile').first()).toHaveAttribute('data-team', 'E2');
  await expect(gleich(v, 'E1')).toContainText('12:00');
  await expect(gleich(v, 'E1')).toContainText('Feuerbach E1');
  await expect(gleich(v, 'E1').getByTestId('zeile-detail')).toHaveText(/^gegen TSV Musterstadt/);
  // auswärts: "bei"
  await expect(gleich(v, 'E2').getByTestId('zeile-detail')).toHaveText(/^bei SV Beispielhausen/);
  await expect(v.getByTestId('spieltag-leer')).toHaveCount(0);
  // US2-S9: ein nicht angelegtes Planspiel ist kein Knopf ("Noch nicht angelegt")
  await expect(gleich(v, 'E1')).not.toHaveRole('button');
});

test('015 US3-S3 026 US1-S2 aus dem Plan angelegt und angepfiffen: aus der Zeile wird die Tafel des Spiels', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  await openPlan(page);
  await addGame(page, { team: 'E1', date: '2026-11-07', time: '12:00', opponent: 'TSV Musterstadt' });
  await sync(page);
  const v = await openViewer(newDevice, relay, links);
  await expect(gleich(v, 'E1')).toContainText('12:00');

  await page.goto('./#/neu');
  await page.getByTestId('plan-pick').locator('[data-testid^="plan-pick-"][aria-pressed]').first().click();
  await page.getByTestId('btn-create').click();
  await page.getByTestId('btn-kickoff').click();
  const gameId = /#\/spiel\/([\w-]+)$/.exec(page.url())?.[1];
  await page.clock.runFor(6_000);

  const card = v.locator('[data-testid="tafel"][data-team="E1"]');
  await expect
    .poll(async () => {
      await v.clock.runFor(3_000);
      return card.getAttribute('data-game');
    })
    .toBe(gameId);
  await expect(card.getByTestId('tafel-stand')).toHaveText('0:0');
  await expect(card).toHaveCount(1);
  await expect(v.locator('[data-testid="zeile"][data-team="E1"]')).toHaveCount(0);
});

test('015 US3-S4 026 US1-S7 US1-S8 Turnier: erstes Spiel unter "Vorbei", die nächsten unter "Gleich"; Endstand im Plan', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  await openPlan(page);
  await addGame(page, { team: 'E1', date: '2026-11-07', time: '09:00', opponent: 'TSV Eichberg', schema: '1x10' });
  await addGame(page, { team: 'E1', date: '2026-11-07', time: '14:54', opponent: 'MTV Lindenau 4', away: true });
  await addGame(page, { team: 'E1', date: '2026-11-07', time: '15:42', opponent: 'SC Birkenau' });

  // Erstes Spiel aus dem Plan anlegen, 1:0 gewinnen
  await page.goto('./#/neu');
  await page
    .getByTestId('plan-pick')
    .locator('[data-testid^="plan-pick-"][aria-pressed]')
    .filter({ hasText: 'TSV Eichberg' })
    .click();
  await page.getByTestId('btn-create').click();
  await page.getByTestId('btn-kickoff').click();
  await forward(page, MIN);
  await page.getByTestId('btn-goal-own').click();
  await page.getByTestId('btn-section-end').click();
  await confirmYes(page);
  await expect(page.getByTestId('section-label')).toHaveText('Schlusspfiff');

  // FR-P30: der Endstand geht mit dem Plan hinaus
  await expect
    .poll(async () => {
      await sync(page);
      const entries = (await planPayloads(relay, links.viewer)).flatMap((p) => p.e as { o?: string; s?: number[] }[]);
      return entries.filter((e) => e.o === 'TSV Eichberg').at(-1)?.s;
    })
    .toEqual([1, 0]);

  const v = await openViewer(newDevice, relay, links);
  const rows = v.getByTestId('abschnitt-gleich').getByTestId('zeile');
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText('14:54');
  await expect(rows.first().getByTestId('zeile-detail')).toHaveText(/^bei MTV Lindenau 4/);
  await expect(rows.last()).toContainText('15:42');
  await expect(rows.last().getByTestId('zeile-detail')).toHaveText(/^gegen SC Birkenau/);
  const past = v.getByTestId('abschnitt-vorbei').getByTestId('zeile');
  await expect(past.getByTestId('zeile-detail')).toHaveText('gegen TSV Eichberg · Ende');
  await expect(past.getByTestId('zeile-ergebnis')).toHaveText('1:0');
});

test('015 US3-S5 026 F14 Planspiel ohne Gegner erscheint nicht', async ({ page, recorded, relay, newDevice }) => {
  const links = await setupPlan(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    entry('p1', 'E1', '2026-11-07', null),
    entry('p2', 'E2', '2026-11-07', 'SV Beispielhausen'),
  ]);
  const v = await openViewer(newDevice, relay, links);
  await expect(gleich(v, 'E2')).toBeVisible();
  await expect(v.locator('[data-team="E1"]')).toHaveCount(0);
  await expect(v.getByTestId('spieltag')).not.toContainText('heute noch kein Spiel');
});

test('015 US3-S6 verschoben oder gelöscht: der Spieltag übernimmt die Änderung', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setupPlan(page, recorded, relay);
  await sendPlan(relay, links.trainer, [entry('p1', 'E1', '2026-11-07', 'TSV Musterstadt')]);
  const v = await openViewer(newDevice, relay, links);
  await expect(gleich(v, 'E1')).toContainText('12:00');

  await sendPlan(relay, links.trainer, [entry('p1', 'E1', '2026-11-21', 'TSV Musterstadt', { u: 2 })]);
  await expect
    .poll(async () => {
      await v.clock.runFor(3_000);
      return gleich(v, 'E1').count();
    })
    .toBe(0);
  await v.getByTestId('spielplan-toggle').click();
  await expect(v.getByTestId('spielplan-zeile-p1')).toBeAttached();

  await sendPlan(relay, links.trainer, [{ i: 'p1', k: 'E1', d: '2026-11-21', x: 1, u: 3 }]);
  await expect
    .poll(async () => {
      await v.clock.runFor(3_000);
      return v.getByTestId('spielplan').count();
    })
    .toBe(0);
});
