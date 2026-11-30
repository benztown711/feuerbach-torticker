import { expect, test } from './fixtures';
import { createLive, e1At37, liveSnap, MATCHDAY, onMatchday, openViewer, sendAs } from './live-helpers';

/** Spec 012 US5: Das Dashboard zeigt jede Mannschaft, auch ohne Spiel. */

test.use({ serviceWorkers: 'block' });

test('012 US5-S1 US5-S2 026 F14 US1-S7 E1 spielt, E2 ohne Spiel ohne eigene Zeile, bis E2 ein Spiel anlegt', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e1At37());
  const v = await openViewer(newDevice, relay, links);
  await expect(v.locator('[data-testid="tafel"][data-team="E1"]')).toBeVisible({ timeout: 5_000 });
  // 026 F14: Mannschaften ohne Spiel ("heute noch kein Spiel") entfallen auf dem Spieltag
  await expect(v.getByTestId('spieltag')).not.toContainText('heute noch kein Spiel');
  const row = v.locator('[data-testid="zeile"][data-team="E2"]');
  await expect(row).toHaveCount(0);

  await sendAs(relay, links.trainer, liveSnap({ team: 'E2', now: MATCHDAY, gameId: 'spiel-E2', createdAgo: 1 }));
  await expect(row).toBeVisible({ timeout: 10_000 });
  await expect(row.getByTestId('zeile-detail')).toHaveText('gegen TSV Musterstadt');
});

test('012 US5-S3 026 US1-S12 ohne Spiel bleibt es beim Leerzustand ohne Zeilen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('spieltag-leer')).toContainText('Heute kein Spiel');
  await expect(v.getByTestId('zeile')).toHaveCount(0);
});
