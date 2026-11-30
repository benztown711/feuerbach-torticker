import type { Page } from '@playwright/test';
import { expect, test, type Recorded } from './fixtures';
import { MIN } from './helpers';
import {
  createLive,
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
  abschnitt,
  noHorizontalScroll,
  noLineStartsWithDot,
  parentTrainer,
  planGame,
  schmal,
  settle,
  spieltag,
  zeile,
  zoom200,
} from './spieltag-helpers';

/**
 * Spec 026 US5: unter der Woche, "Nächstes Spiel" und frühere Spiele. Die Spiele stammen vom Samstag 07.11.2026
 * (MATCHDAY), die Zuschauer-Uhr steht auf Mittwoch 11.11.2026, 10:41 Uhr (`page.clock` über die Serveruhr).
 */

test.use({ serviceWorkers: 'block' });

const DAY = 24 * 60 * MIN;
const T = MATCHDAY;
const chip = (p: Page, key: string) => p.getByTestId(`filter-${key}`);
const leer = (p: Page) => p.getByTestId('spieltag-leer');

/** Beendetes E2-Spiel vom Samstag, `ago` Minuten vor T angepfiffen (1:0, Gegner `opp`). */
const e2Ended = (id: string, opp: string, ago: number, goals: 'win' | 'draw' = 'draw') =>
  liveSnap({
    team: 'E2',
    now: T,
    gameId: id,
    opp,
    sections: 2,
    minutes: 10,
    createdAgo: ago + 30,
    clock: [
      ['kickoff', ago, 1],
      ['sectionEnd', ago - 10, 1],
      ['kickoff', ago - 14, 2],
      ['fullTime', ago - 24, 2],
    ],
    goals:
      goals === 'win'
        ? [
            { side: 'own', minute: 3, who: 'Max' },
            { side: 'own', minute: 6, who: 'Ben' },
            { side: 'opp', minute: 9 },
          ]
        : [
            { side: 'own', minute: 3, who: 'Max' },
            { side: 'opp', minute: 6 },
          ],
  });

/** Samstag: drei beendete E2-Spiele; danach Mittwoch 11.11., 10:41 Uhr. */
async function saturday(page: Page, recorded: () => Promise<Recorded>, relay: FakeRelay): Promise<LiveLinks> {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, e2Ended('a', 'SV Zuffenhausen', 150));
  await sendAs(relay, links.trainer, e2Ended('b', 'TSV Musterstadt', 100, 'win'));
  await sendAs(relay, links.trainer, e2Ended('c', 'SKV Rutesheim', 50));
  relay.offsetMs += 4 * DAY;
  return links;
}

const nextGame = (p: Page) => p.getByTestId('naechstes-spiel');

test('026 US5-S1 US5-S5 US5-S8 Mittwoch, Filter "E2": Block mit nächstem Spiel, Vorbei mit Datum, kein "ZULETZT"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await saturday(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'n1', team: 'E2', date: '2026-11-14', time: '10:00', opp: 'SKV Rutesheim' }),
    planGame({ id: 'n2', team: 'E1', date: '2026-11-13', time: '18:00' }),
  ]);
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('spieltag-datum')).toHaveText('Mi, 11.11.');
  await chip(v, 'E2').click();

  // S1: statt "Jetzt" und "Gleich" der Block
  await expect(leer(v).getByRole('heading', { level: 2 })).toHaveText('Heute kein Spiel für E2');
  await expect(nextGame(v)).toContainText('Nächstes Spiel: Sa, 14.11. · 10:00');
  await expect(nextGame(v)).toContainText('Feuerbach E2 gegen SKV Rutesheim · Heimspiel');
  await expect(abschnitt(v, 'jetzt')).toHaveCount(0);
  await expect(abschnitt(v, 'gleich')).toHaveCount(0);
  // "Nächstes Spiel" ist die Hauptzeile, "Heute kein Spiel für E2" steht ruhiger darüber
  const weight = (l: ReturnType<typeof v.locator>) => l.evaluate((e) => Number(getComputedStyle(e).fontWeight));
  expect(await weight(leer(v).getByRole('heading', { level: 2 }))).toBeLessThan(500);
  expect(await weight(nextGame(v).locator('strong'))).toBeGreaterThanOrEqual(700);

  // S5: frühere Spiele mit Datum, Titel je Filter, Ergebnis rechts, neueste zuerst
  const vorbei = abschnitt(v, 'vorbei');
  await expect(vorbei.getByRole('heading', { level: 2 })).toHaveText('Vorbei · E2 · letzte 10');
  const rows = vorbei.getByTestId('zeile');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('07.11.');
  await expect(rows.nth(0)).toContainText('gegen SKV Rutesheim');
  await expect(rows.nth(0).getByTestId('zeile-ergebnis')).toHaveText('1:1');
  await expect(rows.nth(1).getByTestId('zeile-ergebnis')).toHaveText('2:1');
  await expect(rows.nth(1)).toContainText('gegen TSV Musterstadt');
  await expect(rows.nth(2)).toContainText('gegen SV Zuffenhausen');
  await expect(rows.nth(0).getByTestId('zeile-detail')).toHaveText('Ende');

  // "Alle": "Feuerbach E2" mit Unterzeile "gegen … · Ende"
  await chip(v, 'all').click();
  await expect(leer(v).getByRole('heading', { level: 2 })).toHaveText('Heute kein Spiel');
  await expect(nextGame(v)).toContainText('Nächstes Spiel: Fr, 13.11. · 18:00');
  await expect(nextGame(v)).toContainText('Feuerbach E1 gegen FV Zuffenhausen · Heimspiel');
  await expect(abschnitt(v, 'vorbei').getByRole('heading', { level: 2 })).toHaveText('Vorbei');
  const first = abschnitt(v, 'vorbei').getByTestId('zeile').first();
  await expect(first).toContainText('Feuerbach E2');
  await expect(first.getByTestId('zeile-detail')).toHaveText('gegen SKV Rutesheim · Ende');

  // Tippen öffnet die Spielseite (US2-S9)
  await first.click();
  await expect(v.getByTestId('spielseite')).toBeVisible();
  await expect(v.getByTestId('tafel')).toContainText('SKV Rutesheim');

  // S8: kein "Heute noch kein Spiel live", kein "ZULETZT", keine Zeilen "<Mannschaft> · heute noch kein Spiel"
  await v.getByTestId('spielseite-zurueck').click();
  const text = await spieltag(v).innerText();
  for (const word of ['Heute noch kein Spiel', 'ZULETZT', 'Zuletzt', 'heute noch kein Spiel', 'Als nächstes'])
    expect(text).not.toContain(word);
});

test('026 US5-S2 US5-S3 Auswärtsspiel, ohne Anstoß, ohne weiteres Spiel im Plan', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await saturday(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  await chip(v, 'E2').click();
  // ohne weiteres Spiel im Plan
  await expect(leer(v)).toContainText('Heute kein Spiel für E2');
  await expect(leer(v)).toContainText('Kein weiteres Spiel im Spielplan.');
  await expect(nextGame(v)).toHaveCount(0);

  await sendPlan(relay, links.trainer, [
    planGame({ id: 'n1', team: 'E2', date: '2026-11-14', opp: 'SKV Rutesheim', away: true }),
  ]);
  await v.clock.runFor(6_000);
  await expect(nextGame(v)).toContainText('Nächstes Spiel: Sa, 14.11.');
  await expect(nextGame(v)).not.toContainText('14.11. ·');
  await expect(nextGame(v)).toContainText('Feuerbach E2 bei SKV Rutesheim · Auswärtsspiel');
  await expect(leer(v)).not.toContainText('Kein weiteres Spiel im Spielplan.');

  // S3: "Alle": das früheste nächste Spiel aller Mannschaften
  await chip(v, 'all').click();
  await expect(leer(v).getByRole('heading', { level: 2 })).toHaveText('Heute kein Spiel');
  await expect(nextGame(v)).toContainText('Feuerbach E2 bei SKV Rutesheim');
});

test('026 US5-S4 heute beendet: "Heute kein weiteres Spiel für E2", "Nächstes Spiel" und "Vorbei" mit den heutigen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await saturday(page, recorded, relay);
  // Mittwoch: ein E2-Spiel um 09:41 angepfiffen und beendet
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team: 'E2',
      now: T + 4 * DAY,
      gameId: 'heute',
      opp: 'FV Zuffenhausen',
      sections: 2,
      minutes: 10,
      clock: [
        ['kickoff', 60, 1],
        ['sectionEnd', 50, 1],
        ['kickoff', 46, 2],
        ['fullTime', 36, 2],
      ],
      goals: [{ side: 'own', minute: 4, who: 'Leo' }],
    }),
  );
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'n1', team: 'E2', date: '2026-11-14', time: '10:00', opp: 'SKV Rutesheim' }),
  ]);
  const v = await openViewer(newDevice, relay, links);
  await expect(leer(v).getByRole('heading', { level: 2 })).toHaveText('Heute kein weiteres Spiel');
  await expect(nextGame(v)).toContainText('Nächstes Spiel: Sa, 14.11. · 10:00');
  await chip(v, 'E2').click();
  await expect(leer(v).getByRole('heading', { level: 2 })).toHaveText('Heute kein weiteres Spiel für E2');
  const rows = abschnitt(v, 'vorbei').getByTestId('zeile');
  // die heutigen zuerst (Anpfiffzeit), danach frühere (Datum)
  await expect(rows.first()).toContainText('09:41');
  await expect(rows.first().getByTestId('zeile-ergebnis')).toHaveText('1:0');
  await expect(rows.nth(1)).toContainText('07.11.');
});

test('026 US5-S6 zwölf frühere und zwei heutige E2-Spiele: zwei heutige und die acht neuesten früheren', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  test.slow();
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  for (let i = 0; i < 12; i++) await sendAs(relay, links.trainer, e2Ended(`alt${i}`, `Gegner ${i}`, 600 - i * 40));
  relay.offsetMs += 4 * DAY;
  for (const [id, ago] of [
    ['h1', 90],
    ['h2', 130],
  ] as const)
    await sendAs(
      relay,
      links.trainer,
      liveSnap({
        team: 'E2',
        now: T + 4 * DAY,
        gameId: id,
        opp: `Heute ${id}`,
        sections: 2,
        minutes: 10,
        clock: [
          ['kickoff', ago, 1],
          ['sectionEnd', ago - 10, 1],
          ['kickoff', ago - 14, 2],
          ['fullTime', ago - 24, 2],
        ],
        goals: [{ side: 'own', minute: 4, who: 'Leo' }],
      }),
    );
  const v = await openViewer(newDevice, relay, links);
  await chip(v, 'E2').click();
  const vorbei = abschnitt(v, 'vorbei');
  await expect(vorbei.getByRole('heading', { level: 2 })).toHaveText('Vorbei · E2 · letzte 10');
  const rows = vorbei.getByTestId('zeile');
  await expect(rows).toHaveCount(10);
  await expect(rows.nth(0)).toContainText('Heute h1');
  await expect(rows.nth(1)).toContainText('Heute h2');
  await expect(rows.nth(2)).toContainText('07.11.');
  // bei "Alle" gilt dieselbe Grenze für alle Mannschaften zusammen
  await chip(v, 'all').click();
  await expect(abschnitt(v, 'vorbei').getByTestId('zeile')).toHaveCount(10);
});

test('026 US5-S7 Spielplan zugeklappt, Tage ab morgen, gefiltert, "abgesagt", keine Vergangenen Spiele', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await saturday(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'vorher', team: 'E2', date: '2026-11-06', time: '10:00' }),
    planGame({ id: 'a', team: 'E2', date: '2026-11-14', time: '10:00', opp: 'SKV Rutesheim' }),
    planGame({ id: 'b', team: 'E2', date: '2026-11-14', time: '11:15', c: true }),
    planGame({ id: 'c', team: 'E1', date: '2026-11-21', time: '12:00', opp: 'FC Probestadt' }),
  ]);
  const v = await openViewer(newDevice, relay, links);
  const toggle = v.getByTestId('spielplan-toggle');
  await expect(v.getByRole('heading', { level: 2, name: 'Spielplan' })).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect((await toggle.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(64);
  await expect(v.locator('[data-testid^="spielplan-zeile-"]')).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(v.locator('[data-testid^="spielplan-tag-"]')).toHaveCount(2);
  await expect(v.getByTestId('spielplan-zeile-a')).toContainText('E2 gegen SKV Rutesheim');
  await expect(v.getByTestId('spielplan-zeile-b')).toContainText('abgesagt');
  await expect(v.getByTestId('spielplan-zeile-c')).toContainText('E1 gegen FC Probestadt');
  await expect(v.getByTestId('spielplan-zeile-vorher')).toHaveCount(0);
  await expect(v.getByText('Vergangene Spiele')).toHaveCount(0);

  // gefiltert
  await chip(v, 'E2').click();
  await expect(v.getByTestId('spielplan-zeile-c')).toHaveCount(0);
  await expect(v.getByTestId('spielplan-zeile-a')).toBeVisible();
  // ohne Plan fehlt der Abschnitt
  await chip(v, 'E1').click();
  await expect(v.getByTestId('spielplan-zeile-c')).toBeVisible();
});

test('026 US5-S7 ohne Plan fehlt der Abschnitt "Spielplan"', async ({ page, recorded, relay, newDevice }) => {
  const links = await saturday(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('spielplan')).toHaveCount(0);
});

test('026 US5-S8 "Spiel nicht dabei? Selbst tickern" steht nach dem Block', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  test.slow();
  const links = await parentTrainer(page, recorded, relay);
  await sendAs(relay, links.trainer, e2Ended('a', 'SV Zuffenhausen', 150));
  await sendPlan(relay, links.trainer, [planGame({ id: 'n1', team: 'E2', date: '2026-11-14', time: '10:00' })]);
  relay.offsetMs += 4 * DAY;
  const v = await openViewer(newDevice, relay, links);
  await settle(v);
  // erst auf den geladenen Zustand warten (WebKit: Spiele kommen nach dem Eltern-Paket), dann die Reihenfolge prüfen
  await expect(abschnitt(v, 'vorbei').getByTestId('zeile')).toBeVisible();
  await expect(leer(v)).toBeVisible();
  const order = await v
    .locator('[data-testid="spieltag-leer"], [data-testid="selbst-tickern"], [data-testid="abschnitt-vorbei"]')
    .evaluateAll((l) => l.map((e) => e.getAttribute('data-testid')));
  expect(order).toEqual(['spieltag-leer', 'selbst-tickern', 'abschnitt-vorbei']);
});

test('026 US5-S9 alle sieben Wochentage deutsch, unabhängig von der Telefonsprache', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await saturday(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  // Mi 11.11. ist der Ausgang; danach Do bis Di
  const days = ['Mi, 11.11.', 'Do, 12.11.', 'Fr, 13.11.', 'Sa, 14.11.', 'So, 15.11.', 'Mo, 16.11.', 'Di, 17.11.'];
  for (const [i, day] of days.entries()) {
    if (i > 0) await later(v, relay, DAY);
    await expect(v.getByTestId('spieltag-datum')).toHaveText(day);
  }
});

test('026 US5 FR-W29 Block und Zeilen bei 320 pt und 200 % ohne waagrechtes Scrollen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await saturday(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'n1', team: 'E2', date: '2026-11-14', time: '10:00', opp: 'FV Zuffenhausen II' }),
  ]);
  const v = await openViewer(newDevice, relay, links);
  await chip(v, 'E2').click();
  await chip(v, 'all').click();
  for (const size of [schmal, zoom200]) {
    await size(v);
    await noHorizontalScroll(v);
    await expect(nextGame(v)).toBeVisible();
    await expect(zeile(v, 'E2').first()).toBeVisible();
    // keine Zeile beginnt mit dem Trennpunkt "·" (z. B. "· Ende")
    await noLineStartsWithDot(abschnitt(v, 'vorbei').getByTestId('zeile-detail'));
  }
});

test('026 US5-S10 nur im Spielplan stehende Ergebnisse und Absagen früherer Tage stehen unter "Vorbei", ohne Spielseite', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await saturday(page, recorded, relay);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'alt', team: 'E2', date: '2026-10-31', time: '10:00', opp: 'FC Kirchberg', away: true, s: [3, 1] }),
    planGame({ id: 'ab', team: 'E2', date: '2026-11-01', time: '12:00', opp: 'SV Regen', c: true }),
    planGame({ id: 'leer', team: 'E2', date: '2026-11-02', time: '12:00', opp: 'FC Ohne' }),
  ]);
  const v = await openViewer(newDevice, relay, links);
  await chip(v, 'E2').click();
  const rows = abschnitt(v, 'vorbei').getByTestId('zeile');
  // neueste zuerst: drei Spiele vom Samstag, dann die Absage vom 01.11., dann das Ergebnis vom 31.10.
  await expect(rows).toHaveCount(5);
  const absage = rows.nth(3);
  await expect(absage).toContainText('01.11.');
  await expect(absage).toContainText('gegen SV Regen');
  await expect(absage.getByTestId('zeile-detail')).toHaveText('abgesagt');
  await expect(absage.getByTestId('zeile-ergebnis')).toHaveText('–');
  const ergebnis = rows.nth(4);
  await expect(ergebnis).toContainText('31.10.');
  await expect(ergebnis).toContainText('bei FC Kirchberg');
  await expect(ergebnis.getByTestId('zeile-ergebnis')).toHaveText('3:1');
  // ohne Spielseite: kein Knopf, kein Pfeil; ohne Ergebnis und nicht abgesagt gar nicht
  for (const r of [absage, ergebnis]) {
    await expect(r).not.toHaveRole('button');
    await expect(r.locator('.zeile__chev')).toHaveCount(0);
  }
  await expect(abschnitt(v, 'vorbei')).not.toContainText('FC Ohne');
  // "Alle": mit Mannschaftsname
  await chip(v, 'all').click();
  await expect(abschnitt(v, 'vorbei').getByTestId('zeile').filter({ hasText: 'FC Kirchberg' })).toContainText(
    'Feuerbach E2',
  );
});

test('026 US5-S2 Leertext "Sobald ein Trainer …" nur, wenn nichts im Spielplan und unter "Vorbei" steht', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendPlan(relay, links.trainer, [
    planGame({ id: 'ab', team: 'E2', date: '2026-11-14', time: '10:00', c: true }),
  ]);
  relay.offsetMs += 4 * DAY;
  const v = await openViewer(newDevice, relay, links);
  await expect(leer(v)).toContainText('Kein weiteres Spiel im Spielplan.');
  await expect(leer(v)).not.toContainText('Sobald ein Trainer');
  await v.getByTestId('spielplan-toggle').click();
  await expect(v.getByTestId('spielplan-zeile-ab')).toContainText('abgesagt');
});
