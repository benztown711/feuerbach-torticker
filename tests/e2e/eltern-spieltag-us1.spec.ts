import type { Page } from '@playwright/test';
import { expect, test, type Recorded } from './fixtures';
import { confirmYes, SEC } from './helpers';
import {
  asPath,
  createLive,
  later,
  liveSnap,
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
  e1Ended,
  e2Running,
  height,
  inView,
  iphoneSe,
  MIN,
  noHorizontalScroll,
  planGame,
  schmal,
  spieltag,
  tafel,
  zeile,
  zoom200,
} from './spieltag-helpers';

/**
 * Spec 026 US1: Eltern-Spieltag auf einen Blick (Kopf, "Jetzt" mit Tafeln, "Gleich", "Vorbei"). Heute ist
 * Sa 07.11.2026, 10:41 Uhr. Fiktive Namen.
 */

test.use({ serviceWorkers: 'block' });

const T = MATCHDAY;

async function live(
  page: Page,
  recorded: () => Promise<Recorded>,
  relay: FakeRelay,
  o: { title?: string } = {},
): Promise<LiveLinks> {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'], ...o });
  onMatchday(relay);
  return links;
}

/** Testdaten der Spec: E2 läuft 2:1, E1 beginnt um 10:51 (in 10 Min), E1 hat 1:0 gewonnen. */
async function scene(page: Page, recorded: () => Promise<Recorded>, relay: FakeRelay): Promise<LiveLinks> {
  const links = await live(page, recorded, relay);
  await sendAs(relay, links.trainer, e2Running(T));
  await sendAs(relay, links.trainer, e1Ended(T));
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  return links;
}

test('026 US1-S1 US1-S2 US1-S7 US1-S8 US1-S19 SC-026-01 SC-026-09 Kopf, Jetzt, Gleich und Vorbei ohne Leiste', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await scene(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);

  // S1: Kopf mit Wappen, "Spieltag", Datum, Teilen und Hilfe; keine Leiste unten
  const kopf = v.getByTestId('spieltag-kopf');
  await expect(kopf.getByRole('img', { name: 'Wappen der Sportvg Feuerbach' })).toBeVisible();
  await expect(kopf.getByRole('heading', { level: 1 })).toHaveText('Spieltag');
  await expect(v.getByTestId('spieltag-datum')).toHaveText('Sa, 07.11.');
  await expect(v.getByTestId('kopf-teilen')).toHaveText('Teilen');
  await expect(v.getByTestId('kopf-hilfe')).toHaveText('Hilfe');
  await expect(v.getByTestId('viewer-nav')).toHaveCount(0);
  await expect(v.getByTestId('nav')).toHaveCount(0);

  // S2: Tafel E2 unter "Jetzt"
  const t = tafel(v, 'E2');
  await expect(abschnitt(v, 'jetzt').getByRole('heading', { level: 2 })).toHaveText('Jetzt');
  await expect(t.getByTestId('tafel-marke')).toHaveText('Live');
  await expect(t.locator('.tafel__dot')).toHaveCount(1);
  await expect(t.getByTestId('tafel-phase')).toHaveText("2. Halbzeit · 14'");
  await expect(t.getByTestId('tafel-heim')).toHaveText('Feuerbach E2');
  await expect(t.getByTestId('tafel-stand')).toHaveText('2:1');
  await expect(t.getByTestId('tafel-gast')).toHaveText('TSV Musterstadt');
  await expect(t.getByTestId('tafel-zuletzt')).toHaveText("Zuletzt: Tor Max (12'), Vorlage Ben");
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert · gerade aktualisiert');
  await expect(t.getByTestId('tafel-zeile').locator('.ticker-tag')).toHaveText('Paul');
  const alle = t.getByTestId('alle-tore');
  await expect(alle).toHaveText('Alle Tore');
  expect(await height(alle)).toBeGreaterThanOrEqual(64);
  // Die Tafel selbst ist kein Knopf (F4)
  await expect(t.getByRole('button')).toHaveCount(1);

  // S7: "Gleich" mit Uhrzeit, Mannschaft und Gegner; ein Planspiel ist kein Knopf
  const g = zeile(v, 'E1').filter({ hasText: 'FV Zuffenhausen' });
  await expect(abschnitt(v, 'gleich').getByRole('heading', { level: 2 })).toHaveText('Gleich');
  await expect(g).toContainText('10:51');
  await expect(g).toContainText('Feuerbach E1');
  // Mit Eltern-Paket steht dahinter "niemand tickert" (US3-S1)
  await expect(g.getByTestId('zeile-detail')).toContainText('gegen FV Zuffenhausen · in 10 Min');
  await expect(abschnitt(v, 'gleich').locator('button[data-testid="zeile"]')).toHaveCount(0);

  // S8: "Vorbei" mit Anpfiff, Mannschaft, Gegner und Ergebnis aus Sicht der Mannschaft
  const p = abschnitt(v, 'vorbei').getByTestId('zeile');
  await expect(abschnitt(v, 'vorbei').getByRole('heading', { level: 2 })).toHaveText('Vorbei');
  await expect(p).toContainText('09:41');
  await expect(p).toContainText('Feuerbach E1');
  await expect(p.getByTestId('zeile-detail')).toHaveText('gegen TSV Weilimdorf · Ende');
  await expect(p.getByTestId('zeile-ergebnis')).toHaveText('1:0');

  // S19, SC-026-09: genau eine Überschrift erster Ordnung, Abschnitte zweiter Ordnung, keine alten Begriffe
  await expect(v.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(t).toHaveAttribute('aria-label', 'Feuerbach E2 gegen TSV Musterstadt');
  await expect(t.locator('.visually-hidden')).toHaveText('2 zu 1');
  await expect(t.getByTestId('tafel-stand')).toHaveAttribute('aria-hidden', 'true');
  const text = await spieltag(v).innerText();
  for (const word of ['Dashboard', 'Zuschauer-Link', 'Spiele verfolgen']) expect(text).not.toContain(word);
});

test('026 US1-S1 US1-S9 US1-S12 Titel im Kopf; ohne Spiel "Heute kein Spiel" und keine leeren Abschnitte', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay, { title: 'Hallenturnier' });
  const v = await openViewer(newDevice, relay, links);
  await expect(v.getByTestId('spieltag-datum')).toHaveText('Sa, 07.11. · Hallenturnier');
  await expect(v.getByTestId('spieltag-leer')).toContainText('Heute kein Spiel');
  await expect(v.getByTestId('spieltag-leer')).toContainText(
    'Sobald ein Trainer ein Spiel von E1 oder E2 anlegt, erscheint es hier.',
  );
  for (const id of ['jetzt', 'gleich', 'vorbei'] as const) await expect(abschnitt(v, id)).toHaveCount(0);
  await expect(v.getByTestId('spieltag-fuss')).toHaveText('Aktualisiert sich von selbst.');
});

test('026 US1-S3 US1-S4 US1-S5 Auswärtsspiel Heim zuerst; nebeneinander auf dem iPhone SE, untereinander bei 200 %', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team: 'E2',
      now: T,
      away: true,
      opp: 'FV Zuffenhausen II',
      clock: [['kickoff', 10, 1]],
      goals: [
        { side: 'opp', minute: 2 },
        { side: 'own', minute: 5, who: 'Leo' },
        { side: 'opp', minute: 8 },
      ],
    }),
  );
  const v = await openViewer(newDevice, relay, links);
  const t = tafel(v, 'E2');
  // S3: Heim zuerst, Stand Heim:Gast (E2 liegt 1:2 zurück), Farbmarken
  await expect(t.getByTestId('tafel-heim')).toHaveText('FV Zuffenhausen II');
  await expect(t.getByTestId('tafel-stand')).toHaveText('2:1');
  await expect(t.getByTestId('tafel-gast')).toHaveText('Feuerbach E2');
  await expect(t.locator('.team__mark')).toHaveCount(2);

  // S4: iPhone SE, normale Schrift: nebeneinander in einer Zeile
  await iphoneSe(v);
  const top = async (id: string) => (await t.getByTestId(id).boundingBox())?.y ?? -1;
  const mid = async (id: string) => {
    const b = await t.getByTestId(id).boundingBox();
    return b ? b.y + b.height / 2 : -1;
  };
  expect(Math.abs((await mid('tafel-heim')) - (await mid('tafel-stand')))).toBeLessThan(30);
  expect(Math.abs((await mid('tafel-gast')) - (await mid('tafel-stand')))).toBeLessThan(30);

  // S5: 200 % bzw. 320 pt: untereinander, ohne waagrechtes Scrollen, Kopf vollständig, Aktionen ≥ 64 pt
  for (const size of [schmal, zoom200]) {
    await size(v);
    expect(await top('tafel-stand')).toBeGreaterThan(await top('tafel-heim'));
    expect(await top('tafel-gast')).toBeGreaterThan(await top('tafel-stand'));
    await noHorizontalScroll(v);
    for (const id of ['kopf-teilen', 'kopf-hilfe']) {
      await expect(v.getByTestId(id)).toBeVisible();
      const box = await v.getByTestId(id).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
    }
    expect(await height(t.getByTestId('alle-tore'))).toBeGreaterThanOrEqual(64);
  }
  // Der lange Name bricht nur zwischen Wörtern um: jedes Wort steht ganz in einer Zeile
  const words = await t
    .getByTestId('tafel-heim')
    .locator('.tafel__name')
    .evaluate((el) => {
      const range = document.createRange();
      const node = el.firstChild as Text;
      return (el.textContent ?? '').split(' ').map((w, i, all) => {
        const start = all.slice(0, i).join(' ').length + (i > 0 ? 1 : 0);
        range.setStart(node, start);
        range.setEnd(node, start + w.length);
        return range.getClientRects().length;
      });
    });
  expect(words.every((n) => n === 1)).toBe(true);
});

test('026 US1-S6 US1-S20 SC-026-03 zwei laufende Spiele kompakt, "Gleich" auf dem iPhone SE sichtbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  await sendAs(relay, links.trainer, {
    ...liveSnap({ team: 'E1', now: T, gameId: 'e1', clock: [['kickoff', 5.5, 1]] }),
    by: 'Jonas',
    tr: 1,
  });
  relay.offsetMs += 70 * SEC;
  await sendAs(relay, links.trainer, e2Running(T + 70 * SEC));
  await sendPlan(relay, links.trainer, [planGame({ id: 'p2', team: 'E2', time: '12:15', opp: 'SKV Rutesheim' })]);
  const v = await openViewer(newDevice, relay, links);
  // beim ersten Öffnen mit dem einmaligen Hinweis (026 US7): er liegt über dem Inhalt und schiebt nichts
  await iphoneSe(v);
  for (const team of ['E1', 'E2']) {
    await expect(tafel(v, team)).toHaveAttribute('data-compact', '1');
    await expect(tafel(v, team).getByTestId('tafel-zuletzt')).toHaveCount(0);
    await expect(tafel(v, team).getByTestId('alle-tore')).toBeVisible();
  }
  await expect(tafel(v, 'E1').getByTestId('tafel-zeile')).toHaveText('Trainer Jonas tickert · vor 1 Min aktualisiert');
  await expect(tafel(v, 'E2').getByTestId('tafel-zeile')).toHaveText('Paul tickert · gerade aktualisiert');
  // SC-026-03: Überschrift "Gleich" ohne Scrollen
  expect(await inView(v, abschnitt(v, 'gleich').getByRole('heading'))).toBe(true);
  // Reihenfolge der Mannschaften des Spieltags
  expect(
    await abschnitt(v, 'jetzt')
      .getByTestId('tafel')
      .evaluateAll((l) => l.map((e) => e.getAttribute('data-team'))),
  ).toEqual(['E1', 'E2']);
});

test('026 US1-S6 SC-026-03 ein laufendes Spiel normal, "Gleich" und erste Zeile auf dem iPhone SE sichtbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await scene(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  // beim ersten Öffnen mit dem einmaligen Hinweis (026 US7): er liegt über dem Inhalt und schiebt nichts
  await iphoneSe(v);
  await expect(tafel(v, 'E2')).not.toHaveAttribute('data-compact', '1');
  await expect(tafel(v, 'E2').getByTestId('tafel-zuletzt')).toBeVisible();
  expect(await inView(v, abschnitt(v, 'gleich').getByRole('heading'))).toBe(true);
  expect(await inView(v, abschnitt(v, 'gleich').getByTestId('zeile').first())).toBe(true);
});

test('026 US1-S10 Statuszeile nur beim Verbinden und ohne Verbindung; dann ohne Alter, Minute läuft weiter', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await scene(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  const t = tafel(v, 'E2');
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert · gerade aktualisiert');
  await expect(v.getByTestId('spieltag-status')).toHaveCount(0);
  await expect(v.getByTestId('spieltag-fuss')).toHaveText('Aktualisiert sich von selbst.');
  await expect(spieltag(v)).not.toContainText('Aktualisiert sich automatisch');
  await expect(spieltag(v)).not.toContainText('Tippe auf ein Spiel');

  relay.fail = true;
  const status = v.getByTestId('spieltag-status');
  await expect(status).toHaveAttribute('data-state', 'offline');
  await expect(status).toHaveText(/^Keine Verbindung · Stand von 10:4\d Uhr\. Aktualisiert sich von selbst\.$/);
  await expect(status.locator('svg')).toHaveCount(1);
  await later(v, relay, 7 * MIN);
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert');
  await expect(t.getByTestId('tafel-phase')).toHaveText("2. Halbzeit · 16+5'");
  relay.fail = false;
  await v.clock.runFor(5 * SEC);
  await expect(status).toHaveCount(0);

  // Verbindungsaufbau: "Verbinde …"
  relay.delayMs = 8_000;
  const w = await newDevice();
  await w.clock.setSystemTime(Date.now() + relay.offsetMs);
  await w.goto(asPath(links.viewer));
  await expect(w.getByTestId('spieltag-status')).toHaveAttribute('data-state', 'connecting');
  await expect(w.getByTestId('spieltag-status')).toHaveText('Verbinde …');
  relay.delayMs = 0;
});

test('026 US1-S13 US1-S17 Alter und Stille in der Zeile; "Zuletzt" ohne Torschützen, Gegentor, Elfmeter, Eigentor', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  const base = { team: 'E2', now: T, clock: [['kickoff', 12, 1]] as [string, number, number][] };
  await sendAs(relay, links.trainer, { ...liveSnap({ ...base, goals: [{ side: 'own', minute: 11 }] }), by: 'Paul' });
  const v = await openViewer(newDevice, relay, links);
  const t = tafel(v, 'E2');
  await expect(t.getByTestId('tafel-zuletzt')).toHaveText("Zuletzt: Tor Feuerbach E2 (11')");
  await later(v, relay, 3 * MIN);
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert · vor 3 Min aktualisiert');
  await later(v, relay, 4 * MIN);
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert · Seit 7 Min keine Meldung vom Spielfeld');
  await expect(t.getByTestId('tafel-zeile')).toHaveClass(/tafel__line--warn/);
  await expect(t.getByTestId('tafel-zeile').locator('svg')).toHaveAttribute('aria-hidden', 'true');

  // Gegentor, Elfmeter, Eigentor; ohne bekannten Tickernden nur der Teil nach "·"
  const now = T + 7 * MIN;
  let n = 0;
  const send = (goals: Parameters<typeof liveSnap>[0]['goals']) => {
    n += 1;
    return sendAs(
      relay,
      links.trainer,
      liveSnap({ team: 'E2', now: now + n * SEC, clock: [['kickoff', 19, 1]], goals }),
    );
  };
  await send([{ side: 'opp', minute: 9, who: 'Nr. 7' }]);
  await expect(t.getByTestId('tafel-zuletzt')).toHaveText("Zuletzt: Tor TSV Musterstadt (9')");
  await expect(t.getByTestId('tafel-zeile')).toHaveText('gerade aktualisiert');
  await send([{ side: 'own', minute: 12, who: 'Max', penalty: true }]);
  await expect(t.getByTestId('tafel-zuletzt')).toHaveText("Zuletzt: Tor Max (12', Elfmeter)");
  await send([]);
  await expect(t.getByTestId('tafel-zuletzt')).toHaveCount(0);

  // Halbzeit: weder Alter noch Warnung
  await later(v, relay, 10 * SEC);
  await sendAs(relay, links.trainer, {
    ...liveSnap({
      team: 'E2',
      now: now + 10 * SEC,
      clock: [
        ['kickoff', 40, 1],
        ['sectionEnd', 14, 1],
      ],
    }),
    by: 'Paul',
  });
  await expect(t.getByTestId('tafel-phase')).toHaveText('Halbzeit');
  await later(v, relay, 8 * MIN);
  await expect(t.getByTestId('tafel-zeile')).toHaveText('Paul tickert');
});

test('026 US1-S14 Tor: Hervorhebung, Tab-Titel, Ansage und Vibration, auch bei offener Hilfe', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await scene(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  await v.evaluate(() => {
    const calls: unknown[] = [];
    (window as unknown as { __vib: unknown[] }).__vib = calls;
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p: unknown) => calls.push(p) > 0 });
  });
  await expect(tafel(v, 'E2').getByTestId('tafel-stand')).toHaveText('2:1');
  const goal = async (n: number) => {
    const snap = e2Running(T + n * 10 * SEC);
    (snap.goals as unknown[]).push(
      ...Array.from({ length: n }, () => ({
        side: 'own',
        minute: 14,
        stoppage: null,
        section: 2,
        who: 'Max',
        penalty: false,
        ownGoal: false,
      })),
    );
    relay.offsetMs += 10 * SEC;
    await v.clock.fastForward(10 * SEC);
    await sendAs(relay, links.trainer, snap);
  };
  await goal(1);
  await expect(tafel(v, 'E2').getByTestId('tafel-stand')).toHaveText('3:1');
  await expect(tafel(v, 'E2')).toHaveClass(/tafel--flash/);
  await expect.poll(() => v.title()).toBe('Tor! Feuerbach E2 3:1');
  await expect(v.getByTestId('dash-goal-announce')).toHaveText('Tor für Feuerbach E2, 3 zu 1, Max');
  await expect.poll(() => v.evaluate(() => (window as unknown as { __vib: unknown[] }).__vib.length)).toBe(1);
  await v.clock.runFor(6 * SEC);
  await expect(tafel(v, 'E2')).not.toHaveClass(/tafel--flash/);

  // bei offener Hilfe
  await v.getByTestId('kopf-hilfe').click();
  await expect(v.getByTestId('help-results')).toBeVisible();
  await goal(2);
  await expect.poll(() => v.title()).toBe('Tor! Feuerbach E2 4:1');
  await expect(v.getByTestId('dash-goal-announce')).toHaveText('Tor für Feuerbach E2, 4 zu 1, Max');
});

test('026 US1-S15 "Teilen" im Kopf: Teilen-Menü, sonst "Link kopiert.", bei Fehlschlag "Teilen hat nicht geklappt."', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await live(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  const rec = recordedOf(v);
  const text = `Unser Spieltag live (Sportvg Feuerbach E1 und E2). Der Link gilt die ganze Saison: ${links.viewer}`;
  await v.getByTestId('kopf-teilen').click();
  await expect.poll(async () => (await rec()).shares.map((s) => s.text)).toEqual([text]);

  await v.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }));
  await v.getByTestId('kopf-teilen').click();
  await expect(v.getByTestId('viewer-msg')).toHaveText('Link kopiert.');
  expect((await rec()).clipboard).toBe(text);

  await v.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error('nein')) },
    }),
  );
  await v.getByTestId('kopf-teilen').click();
  await expect(v.getByTestId('viewer-msg')).toHaveText('Teilen hat nicht geklappt.');
});

test('026 US1-S16 Hilfe mit "‹ Spieltag": Verbindung bleibt, gleiche Bildschirmposition, kein Neuladen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await scene(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  await schmal(v);
  // Erst scrollen, wenn die Spiele da sind: vorher ist die Seite kürzer als der Bildschirm (WebKit lädt langsamer).
  await expect(tafel(v, 'E2')).toBeVisible();
  await expect(abschnitt(v, 'vorbei')).toBeVisible();
  await v.evaluate(() => {
    (window as unknown as { __same: boolean }).__same = true;
  });
  await v.evaluate(() => window.scrollTo(0, 200));
  await v.clock.runFor(SEC);
  await expect.poll(() => v.evaluate(() => window.scrollY)).toBe(200);
  const y = 200;
  // Tipp wie mit dem Finger, ohne dass der Testtreiber vorher zum Knopf scrollt
  await v.getByTestId('kopf-hilfe').dispatchEvent('click');
  await expect(v).toHaveURL(/#\/live\/[A-Za-z0-9_-]+\/hilfe$/);
  await expect(v.getByTestId('help-results').locator('[data-testid^="help-row-"]').first()).toBeVisible();
  const back = v.getByTestId('help-back');
  await expect(back).toHaveText('‹ Spieltag');
  expect(await height(back)).toBeGreaterThanOrEqual(64);
  await back.click();
  await expect(spieltag(v)).toBeVisible();
  await expect.poll(() => v.evaluate(() => window.scrollY)).toBe(y);
  expect(await v.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true);
});

test('026 US1-S18 neu ausgestellt; ungültiger Link für Eltern', async ({ page, recorded, relay, newDevice }) => {
  const links = await live(page, recorded, relay);
  const v = await newDevice();
  await v.goto('./#/live/kaputt');
  await expect(v.getByTestId('spieltag-ungueltig')).toContainText(
    'Dieser Link für Eltern ist nicht gültig. Bitte den ganzen Link aus der Elterngruppe öffnen.',
  );
  // neu ausgestellt (Spec 006 US5-S3): der alte Link zeigt den Hinweis
  await page.getByTestId('btn-live-reissue').click();
  await confirmYes(page);
  await expect(page.getByTestId('live-reissued')).toBeVisible();
  const w = await newDevice();
  await w.clock.setSystemTime(Date.now() + relay.offsetMs);
  await w.goto(asPath(links.viewer));
  await expect(w.getByTestId('spieltag-retired')).toHaveText(
    '„Unser Spieltag“ wurde neu ausgestellt. Bitte den neuen Link aus der Elterngruppe öffnen.',
  );
});

test('026 US1-S5 FR-W03 Kopf bei 200 % (195 px Breite): "Spieltag" ganz sichtbar, kein seitliches Scrollen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await scene(page, recorded, relay);
  const v = await openViewer(newDevice, relay, links);
  await v.setViewportSize({ width: 195, height: 422 });
  const kopf = v.getByTestId('spieltag-kopf');
  const m = await kopf.evaluate((el) => {
    const title = el.querySelector('h1') as HTMLElement;
    const r = title.getBoundingClientRect();
    return {
      scroll: el.scrollWidth,
      client: el.clientWidth,
      titleScroll: title.scrollWidth,
      titleClient: title.clientWidth,
      left: r.left,
      right: r.right,
    };
  });
  console.log(`Kopf bei 195 px: ${JSON.stringify(m)}`);
  expect(m.scroll).toBeLessThanOrEqual(m.client);
  expect(m.titleScroll).toBeLessThanOrEqual(m.titleClient);
  expect(m.left).toBeGreaterThanOrEqual(0);
  expect(m.right).toBeLessThanOrEqual(195);
  await noHorizontalScroll(v);
  // alle drei Knöpfe (026 US6: Ton, Teilen, Hilfe) vollständig im Kopf, ≥ 64 pt, ohne Überlappung mit Titel und Wappen
  const boxes: Record<string, { x: number; y: number; width: number; height: number }> = {};
  for (const id of ['ton', 'kopf-teilen', 'kopf-hilfe']) {
    const box = await v.getByTestId(id).boundingBox();
    expect(box?.width ?? 0, id).toBeGreaterThanOrEqual(64);
    expect(box?.height ?? 0, id).toBeGreaterThanOrEqual(64);
    expect((box?.x ?? -1) + (box?.width ?? 0), id).toBeLessThanOrEqual(195);
    expect(box?.x ?? -1, id).toBeGreaterThanOrEqual(0);
    boxes[id] = box!;
  }
  const title = (await kopf.locator('h1').boundingBox())!;
  const wappen = (await kopf.getByRole('img').boundingBox())!;
  const overlap = (a: typeof title, b: typeof title): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const all: typeof boxes = { ...boxes, titel: title, wappen };
  const ids = Object.keys(all);
  for (const [i, a] of ids.entries())
    for (const b of ids.slice(i + 1)) expect(overlap(all[a]!, all[b]!), `${a} / ${b}`).toBe(false);
});
