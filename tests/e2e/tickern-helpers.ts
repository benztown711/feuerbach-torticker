import type { Locator, Page } from '@playwright/test';
import { expect, type Recorded } from './fixtures';
import { seedRoster } from './helpers';
import { decodeMessage, openTrainerSection, openViewer, sendPlan, type LiveLinks } from './live-helpers';
import { ROSTER } from './paket-helpers';
import { setupPlan, sync } from './plan-helpers';
import type { FakeRelay } from './relay';
import { planGame, settle } from './spieltag-helpers';

/**
 * Spec 027: Helfer für "Tickern einfach" (ergänzen `spieltag-helpers.ts` aus 026, nichts doppelt). Eltern starten in
 * drei Tipps: Ticker-Knopf `tick-<plan-id>`, "Ich tickere dieses Spiel" auf der Spielseite, "Los geht’s" im Blatt.
 */

export type State = Record<string, unknown> & {
  gameId?: string;
  h?: number;
  by?: string;
  goals?: { who?: string }[];
};

/** Jüngster Live-Stand; Meldungen, die der Schlüssel für Eltern nicht öffnet (Kader der Trainer), fallen weg. */
export async function latestState(relay: FakeRelay, viewer: string): Promise<State | undefined> {
  let last: State | undefined;
  for (const m of relay.all()) {
    const d = await decodeMessage(viewer, m.message).catch(() => null);
    if (d?.content) last = d.content as State;
  }
  return last;
}

/** Zwölf Kinder (Spec 027 FR-T25, Blatt "Kader E1 ist da (12)"), fiktive Namen. */
export const ROSTER12 = [
  '7 Max',
  '9 Ben',
  '10 Tom',
  '11 Leo',
  '14 Maxi',
  '4 Paul',
  '3 Finn',
  '5 Jonas',
  '6 Noah',
  '8 Elias',
  '12 Luca',
  '13 Emil',
].join('\n');

/**
 * Trainer-Handy mit Live-Spieltag E1/E2 und Eltern-Paket wie `parentTrainer` (026); wahlweise anderer Kader oder ohne
 * geteilten Kader ("Ohne Kader teilen", US2-S6).
 */
export async function tickerTrainer(
  page: Page,
  recorded: () => Promise<Recorded>,
  relay: FakeRelay,
  o: { roster?: string; squads?: boolean } = {},
): Promise<LiveLinks> {
  const links = await setupPlan(page, recorded, relay, ['E1', 'E2']);
  await seedRoster(page, o.roster ?? ROSTER);
  await page.goto('./#/live-spieltag');
  await openTrainerSection(page);
  await page.getByTestId('btn-share-trainer').click();
  await page.getByTestId(o.squads === false ? 'squad-share-no' : 'squad-share-yes').click();
  await expect(page.getByTestId('squad-share-sheet')).toBeHidden();
  await sync(page);
  await page.goto('./#/live-spieltag');
  await page.clock.runFor(20_000);
  return links;
}

/** Gemerkter Ticker-Name auf dem Handy (wie nach einem früheren "Los geht’s"), danach neu laden. */
export async function rememberName(p: Page, name: string): Promise<void> {
  await p.evaluate(
    (n) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('torticker');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('settings', 'readwrite');
          const store = tx.objectStore('settings');
          const get = store.get('app');
          get.onsuccess = () => store.put({ ...(get.result ?? {}), tickerName: n }, 'app');
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    name,
  );
  await p.reload();
  await expect(p.getByTestId('spieltag')).toBeVisible();
}

/**
 * Szene für Bilder und axe (027 US1, US2): Trainer mit 12 Kindern, Planspiel E1 gegen FV Zuffenhausen um 10:51, ein
 * Eltern-Handy (`scheme`) mit gemerktem Namen "Paul"; zurück kommt das Handy auf der freien Spielseite.
 */
export async function freeGameScene(
  page: Page,
  recorded: () => Promise<Recorded>,
  relay: FakeRelay,
  newDevice: () => Promise<Page>,
  scheme: 'light' | 'dark' = 'light',
  o: { name?: boolean } = {},
): Promise<{ v: Page; links: LiveLinks }> {
  const links = await tickerTrainer(page, recorded, relay, { roster: ROSTER12 });
  await sendPlan(relay, links.trainer, [planGame({ id: 'p1', team: 'E1', time: '10:51' })]);
  const v = await openViewer(newDevice, relay, links, scheme);
  if (o.name !== false) await rememberName(v, 'Paul');
  await settle(v);
  await openFreeGame(v, 'p1');
  await expect(v.getByTestId('free-game-tick')).toBeVisible();
  return { v, links };
}

/** Spiele in der Datenbank des Handys (US5-S1: genau ein Spiel). */
export const localGames = (p: Page): Promise<number> =>
  p.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open('torticker');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const req = open.result.transaction('games').objectStore('games').count();
          req.onsuccess = () => {
            open.result.close();
            resolve(req.result);
          };
          req.onerror = () => reject(req.error);
        };
      }),
  );

/** Alle Live-Stände eines Spiels in der Reihenfolge beim Dienst. */
export async function statesOf(relay: FakeRelay, viewer: string): Promise<State[]> {
  const out: State[] = [];
  for (const m of relay.all()) {
    const d = await decodeMessage(viewer, m.message).catch(() => null);
    const c = d?.content as State | undefined;
    if (c?.gameId) out.push(c);
  }
  return out;
}

export const sheet = (p: Page): Locator => p.getByTestId('ticker-start');
export const seite = (p: Page): Locator => p.getByTestId('spielseite');

/** Ticker-Knopf der Planspiel-Zeile, dann Spielseite mit freier Lage. */
export async function openFreeGame(p: Page, planId: string): Promise<void> {
  await p.getByTestId(`tick-${planId}`).click();
  await expect(seite(p)).toBeVisible();
}

/**
 * Eltern-Start in drei Tipps (SC-027-01): Ticker-Knopf, "Ich tickere dieses Spiel", "Los geht’s"; beim ersten Mal mit
 * Vornamen im selben Blatt (`name`), sonst `null`.
 */
export async function startAsParent(p: Page, planId: string, name: string | null): Promise<void> {
  await openFreeGame(p, planId);
  await p.getByTestId('free-game-tick').click();
  await expect(sheet(p)).toBeVisible();
  if (name !== null) await p.getByTestId('ticker-start-name').fill(name);
  await p.getByTestId('ticker-go').click();
  await expect(p).toHaveURL(/#\/live\/[A-Za-z0-9_-]+\/spiel\/[\w-]+$/);
}

/** FR-T44, SC-027-05: Bedienfläche mindestens 64 × 64 pt. */
export async function expectTouchTarget(l: Locator): Promise<void> {
  const box = await l.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(64);
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(64);
}

/**
 * FR-T45, SC-027-06: Kein Wort bricht mitten im Wort: Erstes und letztes Zeichen jedes Wortes stehen in derselben
 * Zeile (gemessen über die Rechtecke des Textes).
 */
export async function noMidWordBreak(l: Locator): Promise<void> {
  const bad = await l.evaluateAll((els) => {
    const out: string[] = [];
    for (const el of els) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
        const re = /\S+/g;
        for (let m = re.exec(n.data); m; m = re.exec(n.data)) {
          const range = document.createRange();
          range.setStart(n, m.index);
          range.setEnd(n, m.index + 1);
          const first = range.getClientRects()[0]?.top;
          range.setStart(n, m.index + m[0].length - 1);
          range.setEnd(n, m.index + m[0].length);
          const last = range.getClientRects()[0]?.top;
          if (first !== undefined && last !== undefined && Math.abs(first - last) > 2) out.push(m[0]);
        }
      }
    }
    return out;
  });
  expect(bad).toEqual([]);
}

/** Farbe eines Tokens aus `tokens.css`, wie der Browser sie als Hintergrund berechnet. */
export async function tokenColor(p: Page, token: string): Promise<string> {
  return p.evaluate((t) => {
    const d = document.createElement('div');
    d.style.background = `var(--color-${t})`;
    document.body.append(d);
    const c = getComputedStyle(d).backgroundColor;
    d.remove();
    return c;
  }, token);
}

export const bg = (l: Locator): Promise<string> => l.evaluate((e) => getComputedStyle(e).backgroundColor);
export const fg = (l: Locator): Promise<string> => l.evaluate((e) => getComputedStyle(e).color);

export { settle };

/** Uhr des Dienstes (wie die der Geräte, Sa 07.11.2026). */
export const now = (relay: { offsetMs: number }): number => Date.now() + relay.offsetMs;

/**
 * Szene für Bilder und axe (027 US3): wie `freeGameScene`, Paul tickert (12 Kinder), angepfiffen, Minute 4, Tor für
 * Feuerbach: das angedockte Feld "Wer hat getroffen?" ist offen. iPhone SE (375 × 667).
 */
export async function fieldScene(
  page: Page,
  recorded: () => Promise<Recorded>,
  relay: FakeRelay,
  newDevice: () => Promise<Page>,
  scheme: 'light' | 'dark' = 'light',
): Promise<Page> {
  const { v } = await freeGameScene(page, recorded, relay, newDevice, scheme);
  await v.getByTestId('free-game-tick').click();
  await v.getByTestId('ticker-go').click();
  await v.getByTestId('btn-kickoff').click();
  await v.clock.runFor(3 * 60_000 + 10_000);
  await v.setViewportSize({ width: 375, height: 667 });
  await v.getByTestId('btn-goal-own').click();
  await expect(v.getByTestId('scorer-picker')).toBeVisible();
  return v;
}

/**
 * SC-027-01, SC-027-02: zählt Tipps auf Bedienelemente (Knöpfe, Links) ab jetzt; Texteingaben zählen nicht.
 * Liefert eine Funktion, die die bisherige Zahl liest.
 */
export async function countTaps(p: Page): Promise<() => Promise<number>> {
  await p.evaluate(() => {
    const w = window as unknown as { __taps: number };
    w.__taps = 0;
    document.addEventListener(
      'click',
      (e) => {
        if ((e.target as Element | null)?.closest('button, a, [role="button"], [role="switch"]')) w.__taps += 1;
      },
      true,
    );
  });
  return () => p.evaluate(() => (window as unknown as { __taps: number }).__taps);
}
