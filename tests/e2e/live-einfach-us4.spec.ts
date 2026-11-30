import type { Page } from '@playwright/test';
import { expect, test, type Recorded } from './fixtures';
import { MIN, SEC } from './helpers';
import {
  createLive,
  e1At37,
  e2AtHalf,
  e3Ended,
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

/**
 * Spec 020 US4: Ehrlicher Live-Status je Spiel. Karte in Klartext ("gerade aktualisiert", "vor n Min aktualisiert",
 * ab 5 Minuten "Seit n Min keine Meldung vom Spielfeld"), ruhige Kopfzeile. Heute ist Sa 07.11.2026, 10:41.
 */

// Relay-Nachbau braucht blockierte Service Worker (fixtures.ts).
test.use({ serviceWorkers: 'block' });

const T = MATCHDAY;

async function setup(
  page: Page,
  recorded: () => Promise<Recorded>,
  relay: FakeRelay,
  teams = ['E1'],
): Promise<LiveLinks> {
  const links = await createLive(page, recorded, { teams });
  onMatchday(relay);
  return links;
}

/** Spec 026 F9: Alter bzw. Warnung stehen in der Zeile der Tafel ("<Name> tickert · …", ohne Namen nur der Teil nach "·"). */
const card = (v: Page, key: string) => v.locator(`[data-testid="tafel"][data-team="${key}"]`);
const line = (v: Page, key: string) => card(v, key).getByTestId('tafel-zeile');
const phase = (v: Page, key: string) => card(v, key).getByTestId('tafel-phase');

test('020 US4-S1 026 US1-S2 laufendes Spiel, Meldung unter 1 Minute alt: "gerade aktualisiert" auf der Tafel', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setup(page, recorded, relay);
  await sendAs(relay, links.trainer, e1At37());
  const v = await openViewer(newDevice, relay, links);
  await expect(phase(v, 'E1')).toHaveText("2. Halbzeit · 37'");
  await expect(line(v, 'E1')).toHaveText('gerade aktualisiert');
  // ohne Aufklappen sichtbar, ohne Warnung
  await expect(line(v, 'E1')).not.toHaveClass(/tafel__line--warn/);
});

test('020 US4-S2 026 US1-S13 1 bis 4 Minuten: "vor n Min aktualisiert", ändert sich ohne Neuladen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setup(page, recorded, relay);
  await sendAs(relay, links.trainer, e1At37());
  const v = await openViewer(newDevice, relay, links);
  await v.evaluate(() => {
    (window as unknown as { __same: boolean }).__same = true;
  });
  await later(v, relay, MIN + 5 * SEC);
  await expect(line(v, 'E1')).toHaveText('vor 1 Min aktualisiert');
  await later(v, relay, 2 * MIN);
  await expect(line(v, 'E1')).toHaveText('vor 3 Min aktualisiert');
  await expect(phase(v, 'E1')).toHaveText("2. Halbzeit · 40'");
  await later(v, relay, MIN);
  await expect(line(v, 'E1')).toHaveText('vor 4 Min aktualisiert');
  expect(await v.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true);
});

test('020 US4-S3 026 US1-S13 ab 5 Minuten: Warnung auf der Tafel, Minute läuft weiter, kein "Letzte Meldung vor"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setup(page, recorded, relay, ['E1', 'E2']);
  await sendAs(relay, links.trainer, e1At37());
  // E2: Uhr angehalten (z. B. Verletzung) zählt als laufendes Spiel
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team: 'E2',
      now: T,
      clock: [
        ['kickoff', 10, 1],
        ['pause', 4, 1],
      ],
    }),
  );
  const v = await openViewer(newDevice, relay, links);
  await expect(phase(v, 'E2')).toHaveText('Uhr angehalten');
  // Die genaue Grenze (5:00) prüft der Unit-Test; hier genügt ein Abstand, der Last auf dem Rechner verträgt.
  await later(v, relay, 3 * MIN);
  await expect(line(v, 'E1')).not.toContainText('keine Meldung');
  await later(v, relay, 2 * MIN + 10 * SEC);
  const warn = line(v, 'E1');
  await expect(warn).toHaveText(/^Seit [5-6] Min keine Meldung vom Spielfeld$/);
  await expect(warn).toHaveClass(/tafel__line--warn/);
  await later(v, relay, 2 * MIN);
  await expect(warn).toHaveText(/^Seit [7-8] Min keine Meldung vom Spielfeld$/);
  // Minute läuft weiter, kein Alter daneben
  await expect(phase(v, 'E1')).toHaveText(/^2\. Halbzeit · (44|45)'$/);
  await expect(warn).not.toContainText('aktualisiert');
  // Symbol nur Schmuck, der Text trägt die Aussage (FR-E34)
  await expect(warn.locator('svg')).toHaveAttribute('aria-hidden', 'true');
  await expect(warn.getByRole('img')).toHaveCount(0);
  // Uhr angehalten: dieselbe Warnung
  await expect(line(v, 'E2')).toHaveText(/^Seit [7-8] Min keine Meldung vom Spielfeld$/);
  // auch auf der Spielseite gibt es den alten Hinweis nicht mehr
  await card(v, 'E1').getByTestId('alle-tore').click();
  await expect(v.getByTestId('torliste')).toBeVisible();
  await expect(v.getByText('Letzte Meldung vor')).toHaveCount(0);
  await expect(v.getByLabel(/Letzte Meldung vor/)).toHaveCount(0);
});

test('020 US4-S4 026 US1-S13 Halbzeit seit 12 Minuten ohne Meldung: nur die Phase, keine Warnung', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setup(page, recorded, relay, ['E2']);
  await sendAs(relay, links.trainer, e2AtHalf());
  const v = await openViewer(newDevice, relay, links);
  await expect(phase(v, 'E2')).toHaveText('Halbzeit');
  await later(v, relay, 12 * MIN);
  await expect(phase(v, 'E2')).toHaveText('Halbzeit');
  // ohne Tickernden und ohne Alter entfällt die Zeile (F9)
  await expect(line(v, 'E2')).toHaveCount(0);
});

test('020 US4-S5 026 US1-S8 US2-S8 beendet, noch nicht angepfiffen und Planspiel: kein Alter, keine Warnung', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setup(page, recorded, relay, ['E1', 'E3', 'E4']);
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: T }));
  await sendAs(relay, links.trainer, e3Ended());
  await sendPlan(relay, links.trainer, [
    { i: 'p1', k: 'E4', d: '2026-11-14', t: '12:00', h: 1, o: 'TSV Musterstadt', u: 1 },
  ]);
  const v = await openViewer(newDevice, relay, links);
  const row = (key: string) => v.locator(`[data-testid="zeile"][data-team="${key}"]`);
  await expect(row('E1').getByTestId('zeile-detail')).toHaveText('gegen TSV Musterstadt');
  await expect(row('E3').getByTestId('zeile-detail')).toHaveText('gegen SG Beispieltal · Ende');
  await v.getByTestId('spielplan-toggle').click();
  await expect(v.getByTestId('spielplan-tag-2026-11-14')).toContainText('Sa 14.11.');
  await later(v, relay, 10 * MIN);
  await expect(v.getByText(/aktualisiert|keine Meldung vom Spielfeld/)).toHaveCount(0);
  await expect(row('E3').getByTestId('zeile-detail')).toHaveText('gegen SG Beispieltal · Ende');
  // Spielseite des nicht angepfiffenen Spiels: ohne Alter (FR-W17)
  await row('E1').click();
  await expect(v.getByTestId('spielseite').getByTestId('tafel-zeile')).toHaveCount(0);
});

test('020 US4-S6 026 US1-S10 verbunden keine Statuszeile, nur "Aktualisiert sich von selbst."; beim Verbinden "Verbinde …"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setup(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  // 026 F10 ersetzt "Aktualisiert sich automatisch" in der Kopfzeile durch die Fußzeile
  await expect(v.getByTestId('spieltag-status')).toHaveCount(0);
  await expect(v.getByTestId('spieltag-fuss')).toHaveText('Aktualisiert sich von selbst.');
  await expect(v.getByTestId('spieltag')).not.toContainText('Aktualisiert sich automatisch');

  // beim Verbinden (der Dienst antwortet erst nach einigen Sekunden)
  const other = await openViewerSlow(newDevice, relay, links);
  await expect(other.getByTestId('spieltag-status')).toHaveAttribute('data-state', 'connecting');
  await expect(other.getByTestId('spieltag-status')).toContainText('Verbinde …');
  relay.delayMs = 0;
});

test('020 US4-S7 026 US1-S10 Verbindung weg: hervorgehobener Hinweis, danach wieder ohne Statuszeile', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setup(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  const status = v.getByTestId('spieltag-status');
  await expect(status).toHaveCount(0);
  relay.fail = true;
  await expect(status).toHaveAttribute('data-state', 'offline');
  await expect(status).toContainText(/Keine Verbindung · Stand von 10:4\d Uhr\. Aktualisiert sich von selbst\./);
  await expect(status).toHaveClass(/spieltag-status--alert/);
  relay.fail = false;
  await v.clock.runFor(5 * SEC);
  await expect(status).toHaveCount(0);
});

test('020 US4-S8 FR-E64 026 US1-S10 ohne eigene Verbindung keine Warnung und kein Alter auf den Tafeln, danach wieder', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await setup(page, recorded, relay, ['E1', 'E2']);
  await sendAs(relay, links.trainer, e1At37());
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team: 'E2',
      now: T,
      clock: [
        ['kickoff', 10, 1],
        ['pause', 4, 1],
      ],
    }),
  );
  const v = await openViewer(newDevice, relay, links);
  const status = v.getByTestId('spieltag-status');
  await later(v, relay, 6 * MIN);
  await expect(line(v, 'E1')).toContainText('keine Meldung vom Spielfeld');
  await expect(line(v, 'E2')).toContainText('keine Meldung vom Spielfeld');

  // Das Gerät verliert die Verbindung: die Statuszeile genügt.
  relay.fail = true;
  await expect(status).toHaveAttribute('data-state', 'offline');
  await expect(status).toContainText('Keine Verbindung');
  for (const key of ['E1', 'E2']) await expect(line(v, key)).toHaveCount(0);
  await expect(v.getByText('keine Meldung vom Spielfeld')).toHaveCount(0);
  // Die Minute läuft weiter.
  await expect(phase(v, 'E1')).toHaveText(/^2\. Halbzeit · 4\d'$/);

  // Verbindung zurück: Warnung wie bisher.
  relay.fail = false;
  await v.clock.runFor(5 * SEC);
  await expect(status).toHaveCount(0);
  await expect(line(v, 'E1')).toContainText('keine Meldung vom Spielfeld');
  await expect(line(v, 'E2')).toContainText('keine Meldung vom Spielfeld');
});

/** Zuschauer-Handy, dessen Verbindung beim Öffnen noch nicht steht (der Dienst antwortet verzögert). */
async function openViewerSlow(newDevice: () => Promise<Page>, relay: FakeRelay, links: LiveLinks): Promise<Page> {
  relay.delayMs = 4_000;
  const v = await newDevice();
  await v.clock.setSystemTime(Date.now() + relay.offsetMs);
  await v.goto(`./${links.viewer.slice(links.viewer.indexOf('#'))}`);
  await expect(v.getByTestId('spieltag')).toBeVisible();
  return v;
}
