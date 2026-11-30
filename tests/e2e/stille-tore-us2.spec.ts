import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { MIN, SEC, confirmYes, forward, startGame } from './helpers';
import { createLive, openViewer } from './live-helpers';
import {
  E2,
  cardScore,
  finish,
  gameIdOf,
  line1,
  line2,
  marks,
  nameTrainer,
  ownGoal,
  parentPhone,
  parentsTrainer,
  paulKicksOff,
  paulTicks,
  settle,
  statusLine,
} from './stille-tore-helpers';

/**
 * Spec 025 US2 (PR 2): Ehrlicher Status in zwei Stufen. Eltern-Handy P (Paul) tickert E2, Handy Z zeigt den Spieltag,
 * Trainer-Handy T hat den Spieltag angelegt. Zeitgrenzen mit `page.clock` (SC-025-08). Fiktive Namen: Paul, Max, Jonas.
 */

test.use({ serviceWorkers: 'block' });
// Drei Handys mit Zeitsprüngen.
test.slow();

const box = async (l: Locator) => {
  const b = await l.boundingBox();
  if (!b) throw new Error('Element nicht sichtbar');
  return b;
};

/** Zählt Textänderungen in Zeile 1 und 2 der Statuszeile (Flackern, F16). */
async function watchLines(p: Page): Promise<() => Promise<number>> {
  await p.evaluate(() => {
    const w = window as unknown as { __lineChanges: number };
    w.__lineChanges = 0;
    const el = document.querySelector('[data-testid="ticker-status"]') as Element;
    new MutationObserver(() => (w.__lineChanges += 1)).observe(el, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  return () => p.evaluate(() => (window as unknown as { __lineChanges: number }).__lineChanges);
}

/** Merkt sich jede Ansage der Live-Region (US2-S16). */
async function recordAnnouncements(p: Page): Promise<() => Promise<string[]>> {
  await p.evaluate(() => {
    const w = window as unknown as { __said: string[] };
    w.__said = [];
    const el = document.querySelector('[data-testid="ticker-status-live"]') as Element;
    const note = () => {
      const t = el.textContent ?? '';
      if (t !== '') w.__said.push(t);
    };
    new MutationObserver(note).observe(el, { subtree: true, childList: true, characterData: true });
  });
  return () => p.evaluate(() => (window as unknown as { __said: string[] }).__said);
}

test('025 US2-S1 US2-S2 US2-S3 US2-S6 US2-S4 US2-S5 Statuszeile in zwei Stufen: Wird gesendet, Gesendet, Im Spieltag sichtbar', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  const z = await openViewer(newDevice, relay, links);
  await paulKicksOff(p);
  await settle(p);

  // S1: Statuszeile mit Symbol und zwei Zeilen statt "Du tickerst als Paul · live"
  await expect(statusLine(p)).toBeVisible();
  await expect(statusLine(p).locator('svg')).toHaveCount(1);
  await expect(p.getByTestId('parent-as')).toHaveCount(0);
  await expect(p.getByText('Du tickerst als Paul · live')).toHaveCount(0);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 0:0');

  // Ab hier bleibt das eigene Echo aus (die Verbindung bleibt offen, der Dienst verteilt den Stand nicht).
  relay.echo = false;
  // S2: sofort "Wird gesendet", das Tor "wartet": direkt nach einer Sendung wartet die nächste bis zu 5 Sekunden
  await p.getByTestId('btn-pause').click();
  await p.getByTestId('confirm-yes').click();
  await p.getByTestId('btn-resume').click();
  await ownGoal(p);
  await expect(line1(p)).toHaveText('Wird gesendet: 1:0');
  await expect(line2(p)).toHaveText('noch nicht im Spieltag');
  expect(await marks(p)).toEqual(['wartet']);
  await expect(statusLine(p)).not.toHaveClass(/ticker-status--alert/);

  // S3: gespeichert, aber das Echo bleibt aus: "Gesendet", Tor "gesendet"
  await p.clock.runFor(6_000);
  await expect(line1(p)).toHaveText('Gesendet: 1:0');
  await expect(line2(p)).toHaveText('wird gleich im Spieltag sichtbar');
  expect(await marks(p)).toEqual(['gesendet']);

  // S6: nach 20 Sekunden ohne Echo "noch nicht im Spieltag bestätigt", neutral
  await p.clock.runFor(20_000);
  await expect(line1(p)).toHaveText('Gesendet: 1:0');
  await expect(line2(p)).toHaveText('noch nicht im Spieltag bestätigt');
  await expect(statusLine(p)).not.toHaveClass(/ticker-status--alert/);

  // S4: das Echo kommt (Herzschlag), Konfiguration bekannt: "Im Spieltag sichtbar", Tor "sichtbar"
  relay.echo = true;
  // der nächste Herzschlag (spätestens nach 3 Minuten) bringt das Echo; in kleinen Schritten, damit "eben" noch gilt
  for (let i = 0; i < 20 && !(await line1(p).textContent())?.startsWith('Im Spieltag'); i++)
    await p.clock.runFor(10_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  await expect(line2(p)).toHaveText('du tickerst als Paul · eben bestätigt');
  expect(await marks(p)).toEqual(['sichtbar']);
  await settle(z);
  await expect(cardScore(z)).toHaveText('1:0');

  // S5: 60 Sekunden später ohne "eben bestätigt"
  await p.clock.runFor(61_000);
  await expect(line2(p)).toHaveText('du tickerst als Paul');
});

test('025 US2-S4 US2-S9 Meldeband "Tor <Wer>, <Stand>. Im Spieltag sichtbar." mit "Rückgängig" 64 × 64', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  // ohne Torschützen-Wahl die Mannschaft
  await expect(p.getByTestId('undo-bar')).toContainText(/^Tor (Feuerbach )?E2, 1:0\. Im Spieltag sichtbar\./);
  const undo = await box(p.getByTestId('btn-undo'));
  expect(undo.width).toBeGreaterThanOrEqual(64);
  expect(undo.height).toBeGreaterThanOrEqual(64);
  await p.clock.runFor(10_000);
  // mit Torschütze Max; der Satz folgt dem Zustand
  relay.fail = true;
  await p.getByTestId('btn-goal-own').click();
  await p
    .getByTestId('scorer-picker')
    .getByRole('button', { name: /^\d*\s*Max$/ })
    .click();
  // Spec 027 FR-T22: Eltern werden immer nach der Vorlage gefragt
  await p.getByTestId('assist-skip').click();
  await expect(p.getByTestId('undo-bar')).toContainText('Tor Max, 2:0. Wird gesendet.');
  relay.fail = false;
  await p.clock.runFor(6_000);
  await expect(p.getByTestId('undo-bar')).toContainText('Tor Max, 2:0. Im Spieltag sichtbar.');
});

test('025 US2-S7 Echo vor der Konfiguration: "Gesendet", erst mit Konfiguration "Im Spieltag sichtbar"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  // Neustart: der gemerkte Spieltag enthält das eigene Echo, die Konfiguration kommt erst gleich (langsamer Dienst)
  relay.delayMs = 3_000;
  await p.reload();
  await expect(line1(p)).toHaveText('Gesendet: 1:0');
  relay.delayMs = 0;
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0', { timeout: 15_000 });
});

test('025 US2-S8 zweites Tor 1:1: nur das jüngste Tor trägt "sichtbar"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  expect(await marks(p)).toEqual(['sichtbar']);
  await p.getByTestId('btn-goal-opp').click();
  await settle(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:1');
  expect(await marks(p)).toEqual(['sichtbar']);
  // die Marke steht am jüngsten Tor (oben in der Liste)
  await expect(p.locator('.goal-row').first().locator('.goal-mark')).toHaveAttribute('data-mark', 'sichtbar');
});

test('025 US2-S10 "Rückgängig": der Stand ohne das Tor durchläuft die Stufen, das Tor trägt keine Marke', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  relay.fail = true;
  await p.getByTestId('btn-undo').click();
  await expect(line1(p)).toHaveText('Wird gesendet: 0:0');
  expect(await marks(p)).toEqual([]);
  relay.fail = false;
  await p.clock.runFor(11_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 0:0');
  expect(await marks(p)).toEqual([]);
});

test('025 US2-S11 "Uhr anhalten" und "Pausenpfiff": der neue Stand durchläuft dieselben Stufen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  relay.fail = true;
  await p.getByTestId('btn-pause').click();
  await p.getByTestId('confirm-yes').click();
  await expect(line1(p)).toHaveText('Wird gesendet: 1:0');
  relay.fail = false;
  await p.clock.runFor(11_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  relay.fail = true;
  await p.getByTestId('btn-resume').click();
  await p.getByTestId('btn-section-end').click();
  await p.getByTestId('confirm-yes').click();
  await expect(line1(p)).toHaveText('Wird gesendet: 1:0');
  relay.fail = false;
  await p.clock.runFor(11_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
});

test('025 US2-S12 Herzschlag und Rückkehr in die App ändern Statuszeile und Marken nicht', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulTicks(p);
  await p.clock.runFor(61_000);
  await expect(line2(p)).toHaveText('du tickerst als Paul');
  const changes = await watchLines(p);
  const posts = relay.posts.length;
  await p.clock.runFor(3 * MIN + 6_000);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.clock.runFor(6_000);
  // der Herzschlag ging hinaus, die Anzeige blieb gleich
  expect(relay.posts.length).toBeGreaterThan(posts);
  expect(await changes()).toBe(0);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  await expect(line2(p)).toHaveText('du tickerst als Paul');
  expect(await marks(p)).toEqual(['sichtbar']);
});

test('025 US2-S13 Schlusspfiff bei 3:1: der Endstand wird bei offenem Bildschirm "Im Spieltag sichtbar"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  const z = await openViewer(newDevice, relay, links);
  await paulKicksOff(p);
  relay.fail = true;
  await ownGoal(p);
  await p.clock.runFor(11_000);
  await ownGoal(p);
  await p.clock.runFor(11_000);
  await p.getByTestId('btn-goal-opp').click();
  await p.clock.runFor(11_000);
  await ownGoal(p);
  await p.clock.runFor(11_000);
  await finish(p);
  await expect(p.getByTestId('parent-back-end')).toBeVisible();
  relay.fail = false;
  await p.clock.runFor(31_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 3:1');
  await settle(z);
  await expect(cardScore(z)).toHaveText('3:1');
});

test('025 US2-S14 Trainer-Handy: dieselben Stufen, "du tickerst als Trainer" bzw. "… als Trainer Jonas", kein Kennzeichen "Live"', async ({
  page,
  recorded,
  relay,
}) => {
  void relay;
  await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await startGame(page, { ownTeam: E2, opponent: 'TSV Musterstadt' });
  await page.clock.runFor(MIN);
  await ownGoal(page);
  await settle(page);
  await expect(line1(page)).toHaveText('Im Spieltag sichtbar: 1:0');
  await expect(line2(page)).toHaveText('du tickerst als Trainer · eben bestätigt');
  await expect(page.getByTestId('live-pill')).toHaveCount(0);
  await expect(page.getByText('Wartet auf Netz')).toHaveCount(0);
  const url = page.url();
  await nameTrainer(page, 'Jonas');
  await page.goto(url);
  await ownGoal(page);
  await settle(page);
  await expect(line1(page)).toHaveText('Im Spieltag sichtbar: 2:0');
  await expect(line2(page)).toHaveText('du tickerst als Trainer Jonas · eben bestätigt');
});

test('025 US2-S15 kein Text sagt "bei allen", "angekommen" oder "alle sehen"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  const seen: string[] = [];
  const grab = async () => seen.push(await p.locator('main').innerText());
  await paulKicksOff(p);
  relay.fail = true;
  await ownGoal(p);
  await grab();
  await p.clock.runFor(31_000);
  await grab();
  relay.echo = false;
  relay.fail = false;
  await p.clock.runFor(31_000);
  await grab();
  relay.echo = true;
  await p.clock.runFor(3 * MIN + 1_000);
  await grab();
  await relay.setOffline(p.context(), true);
  await ownGoal(p);
  await grab();
  await relay.setOffline(p.context(), false);
  for (const t of seen) expect(t).not.toMatch(/bei allen|angekommen|alle sehen/i);
  expect(seen.join(' ')).toContain('Im Spieltag sichtbar');
});

test('025 US2-S16 Statuszeile ist eine höfliche Live-Region; je Stufe und Stand höchstens eine Ansage', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await paulKicksOff(p);
  await settle(p);
  await expect(p.getByTestId('ticker-status-live')).toHaveAttribute('aria-live', 'polite');
  const said = await recordAnnouncements(p);
  relay.fail = true;
  await ownGoal(p);
  await expect(line1(p)).toHaveText('Wird gesendet: 1:0');
  relay.fail = false;
  await p.clock.runFor(11_000);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  await p.clock.runFor(3 * MIN + 61_000);
  const list = await said();
  expect(list).toContain('Wird gesendet: 1:0');
  expect(list).toContain('Im Spieltag sichtbar: 1:0');
  expect(new Set(list).size).toBe(list.length);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`025 US2-S17 iPhone SE, 200 % Schrift (${scheme === 'light' ? 'hell' : 'dunkel'}): Statuszeile höchstens 64 pt (F23), Tor-Flächen sichtbar, axe ohne Verstöße`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const links = await parentsTrainer(page, recorded, relay, { plan: true });
    const p = await parentPhone(newDevice, relay, links);
    await p.setViewportSize({ width: 375, height: 667 });
    await p.emulateMedia({ colorScheme: scheme });
    await paulTicks(p);
    await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
    expect((await box(statusLine(p))).height).toBeLessThanOrEqual(64);
    for (const id of ['btn-goal-own', 'btn-goal-opp']) {
      const g = await box(p.getByTestId(id));
      expect(g.height).toBeGreaterThanOrEqual(64);
      expect(g.y + g.height).toBeLessThanOrEqual(667);
    }
    expect((await new AxeBuilder({ page: p }).analyze()).violations).toEqual([]);
    // 200 %: kein waagerechtes Scrollen, Umbruch nur zwischen Wörtern, Tor-Flächen weiter sichtbar
    await p.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const s = statusLine(p);
    expect(await s.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect(await s.evaluate((el) => getComputedStyle(el).overflowWrap)).not.toBe('anywhere');
    const scroll = await p.evaluate(() => {
      const el = document.scrollingElement as HTMLElement;
      return { sw: el.scrollWidth, iw: window.innerWidth };
    });
    expect(scroll.sw).toBeLessThanOrEqual(scroll.iw);
    for (const id of ['btn-goal-own', 'btn-goal-opp']) {
      const g = await box(p.getByTestId(id));
      expect(g.height).toBeGreaterThanOrEqual(64);
      expect(g.y + g.height).toBeLessThanOrEqual(667);
    }
  });
}

test('025 US2-S17 FR-F19 Statuszeile (zweizeilige Fassung) höchstens 64 pt bei 390 × 844', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await parentsTrainer(page, recorded, relay, { plan: true });
  const p = await parentPhone(newDevice, relay, links);
  await p.setViewportSize({ width: 390, height: 844 });
  await paulTicks(p);
  await expect(line1(p)).toHaveText('Im Spieltag sichtbar: 1:0');
  expect((await box(statusLine(p))).height).toBeLessThanOrEqual(64);
});

test('025 US2-S13 F15 ein altes beendetes Spiel öffnet keine Verbindung: nach dem Schlusspfiff nur lauschen, solange etwas zu bestätigen ist', async ({
  page,
  recorded,
  relay,
}) => {
  // vor der Kopplung gespielt und beendet (z. B. aus der Woche davor)
  await startGame(page, { ownTeam: E2, sections: 1, minutes: 12 });
  await forward(page, 2 * MIN);
  await page.getByTestId('btn-goal-own').click();
  await forward(page, 11 * SEC);
  await page.getByTestId('btn-section-end').click();
  await confirmYes(page);
  await expect(page.getByTestId('section-label')).toHaveText('Schlusspfiff');
  const id = gameIdOf(page);
  await createLive(page, recorded, { teams: ['E1', 'E2'] });
  // Ausgangslage: Verbindungen, die die App unabhängig vom Spiel hält (z. B. geteilte Kader, Spec 016)
  await page.goto('./#/historie');
  await page.clock.runFor(10_000);
  const before = relay.openSockets(page.context());
  await page.goto(`./#/spiel/${id}`);
  await expect(page.getByTestId('section-label')).toHaveText('Schlusspfiff');
  await page.clock.runFor(10_000);
  expect(relay.openSockets(page.context())).toBe(before);
  await expect(statusLine(page)).toHaveCount(0);
});
