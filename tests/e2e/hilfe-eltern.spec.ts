import type { Page } from '@playwright/test';
import { expect, test, type Recorded } from './fixtures';
import { createLive, e1At37, onMatchday, openViewer, sendAs } from './live-helpers';

/**
 * Spec 010 US2-S6 bis S8: Teilen und Hilfe in der Ansicht über den Link für Eltern. Seit Spec 026 US1-S1 stehen
 * "Teilen" und "Hilfe" im Kopf des Spieltags statt in einer Leiste unten.
 */

// Relay-Nachbau aus Spec 006 (fixtures.ts) braucht blockierte Service Worker.
test.use({ serviceWorkers: 'block' });

const rec = (v: Page): Promise<Recorded> => v.evaluate(() => (window as unknown as { __rec: Recorded }).__rec);

test('010 US2-S6 FR-H16 026 US1-S1 Kopf mit "Spieltag", "Teilen" und "Hilfe", auch ohne Spiel, keine Leiste', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('spieltag-leer')).toBeVisible();
  await expect(v.getByTestId('viewer-nav')).toHaveCount(0);
  await expect(v.getByTestId('spieltag-kopf').getByRole('heading', { level: 1 })).toHaveText('Spieltag');
  await expect(v.getByTestId('kopf-teilen')).toHaveText('Teilen');
  await expect(v.getByTestId('kopf-hilfe')).toHaveText('Hilfe');
  // Keine Leiste der App (Spec 006 US1-S5); seit Spec 020 FR-E40 auch kein Link "Zum Torticker" mehr
  await expect(v.getByTestId('nav')).toHaveCount(0);
  await expect(v.getByRole('link', { name: 'Zum Torticker' })).toHaveCount(0);
});

test('010 US2-S7 FR-H16 026 US1-S16 Eltern-Hilfe nur mit Eltern-Einträgen, Suche, "‹ Spieltag" ohne Neuladen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e1At37());
  const v = await openViewer(newDevice, relay, links);
  await expect(v.locator('[data-testid="tafel"][data-team="E1"]').getByTestId('tafel-stand')).toHaveText('2:1');
  await v.evaluate(() => {
    (window as unknown as { __same: boolean }).__same = true;
  });

  await v.getByTestId('kopf-hilfe').click();
  await expect(v).toHaveURL(/#\/live\/[A-Za-z0-9_-]+\/hilfe$/);
  await expect(v.getByRole('heading', { name: 'Hilfe', exact: true })).toBeVisible();
  const rows = v.getByTestId('help-results').locator('[data-testid^="help-row-"]');
  await expect(rows).toHaveText([
    'Wie verfolge ich die Spiele als Elternteil?',
    // Spec 026 US2
    'Wo sehe ich Torschützen und Torverlauf?',
    // Spec 026 US4
    'Wie sehe ich nur die Spiele einer Mannschaft?',
    // Spec 024 US1, US2
    'Wie tickere ich ein Spiel als Elternteil?',
    'Wie komme ich zu meinem Spiel zurück?',
    'Wie trage ich als Elternteil den Torschützen ein?',
    'Wie sehe ich, ob schon jemand tickert?',
    // Spec 025 US2 bis US4
    'Was bedeuten „Gesendet“ und „Im Spieltag sichtbar“?',
    'Wo sehe ich frühere Ergebnisse?',
    'Wie lege ich den Spieltag auf den Home-Bildschirm?',
    'Wie teile ich den Spieltag mit Familie und Freunden?',
    'Was bedeutet „Keine Verbindung“?',
    'Merke ich, wenn ein Tor fällt?',
    'Was bedeutet „keine Meldung vom Spielfeld“?',
    'Ich trainiere selbst. Wo finde ich den Torticker?',
    'Welche Daten verlassen mein Handy?',
  ]);
  // Gleiche Suche, nur über die Eltern-Einträge
  await v.getByTestId('help-search').fill('oma');
  await expect(rows.first()).toHaveAttribute('data-testid', 'help-row-eltern-teilen');
  await v.getByTestId('help-search').fill('tor löschen');
  await expect(v.getByTestId('help-none')).toBeVisible();
  // Eintrag ohne "Öffnen"-Knopf (Eltern haben keine App-Bildschirme)
  await v.getByTestId('help-search').fill('');
  await v.getByTestId('help-row-eltern-home').click();
  await expect(v.getByTestId('help-entry')).toContainText('Zum Home-Bildschirm');
  await expect(v.getByTestId('help-open')).toHaveCount(0);

  await v.getByTestId('help-back').click();
  await v.getByTestId('help-back').click();
  await expect(v.getByTestId('spieltag')).toBeVisible();
  await expect(v.locator('[data-testid="tafel"][data-team="E1"]').getByTestId('tafel-stand')).toHaveText('2:1');
  expect(await v.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true);
});

test('010 US2-S8 FR-H17 026 US1-S15 "Teilen" im Kopf öffnet das Teilen-Menü mit dem Link, sonst Zwischenablage', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  const v = await openViewer(newDevice, relay, links);
  const text = `Unser Spieltag live (Sportvg Feuerbach E1 und E2). Der Link gilt die ganze Saison: ${links.viewer}`;

  await v.getByTestId('kopf-teilen').click();
  await expect.poll(async () => (await rec(v)).shares.map((s) => s.text)).toEqual([text]);

  // Nach einem Besuch der Eltern-Hilfe wird derselbe Link geteilt (ohne "/hilfe")
  await v.getByTestId('kopf-hilfe').click();
  await v.getByTestId('help-back').click();
  await v.getByTestId('kopf-teilen').click();
  await expect.poll(async () => (await rec(v)).shares.length).toBe(2);
  expect((await rec(v)).shares[1]?.text).toBe(text);

  // Ohne Teilen-Menü: Link in die Zwischenablage, Hinweis "Link kopiert."
  await v.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
  });
  await v.getByTestId('kopf-teilen').click();
  await expect(v.getByRole('status').filter({ hasText: 'Link kopiert.' })).toBeVisible();
  expect((await rec(v)).clipboard).toBe(text);
});
