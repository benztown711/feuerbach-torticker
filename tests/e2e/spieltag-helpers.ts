import type { Locator, Page } from '@playwright/test';
import { expect, type Recorded } from './fixtures';
import { MIN, seedRoster } from './helpers';
import { asPath, liveSnap, onMatchday, type LiveLinks } from './live-helpers';
import { ROSTER, shareTrainerWithSquads } from './paket-helpers';
import { setupPlan, sync } from './plan-helpers';
import type { FakeRelay } from './relay';

/**
 * Spec 026: Helfer für den Eltern-Spieltag (Testkennungen R-W11). Uhr der Geräte: Sa 07.11.2026, 10:41 (MATCHDAY).
 * Testdaten der Spec mit fiktiven Namen: E2 läuft 2:1 (Max 12' mit Vorlage Ben, Paul tickert), E1 beginnt später
 * gegen FV Zuffenhausen, E1 hat gegen TSV Weilimdorf 1:0 gewonnen.
 */

type Json = Record<string, unknown>;

export const spieltag = (p: Page) => p.getByTestId('spieltag');
export const abschnitt = (p: Page, id: 'jetzt' | 'gleich' | 'vorbei') => p.getByTestId(`abschnitt-${id}`);
export const tafel = (p: Page, team: string): Locator => p.locator(`[data-testid="tafel"][data-team="${team}"]`);
export const zeile = (p: Page, team: string): Locator => p.locator(`[data-testid="zeile"][data-team="${team}"]`);
/** Stand und Phase der Tafel eines laufenden Spiels, Ergebnis der Zeile eines beendeten Spiels. */
export const stand = (p: Page, team: string): Locator => tafel(p, team).getByTestId('tafel-stand');
export const phase = (p: Page, team: string): Locator => tafel(p, team).getByTestId('tafel-phase');
export const ergebnis = (p: Page, team: string): Locator => zeile(p, team).getByTestId('zeile-ergebnis');
/** "Ich tickere dieses Spiel" unter der "Gleich"-Zeile einer Mannschaft (US3-S1). */
export const tickButton = (p: Page, team: string): Locator =>
  p
    .locator('[data-testid^="tick-karte-"]')
    .filter({ has: zeile(p, team) })
    .locator('.zeile-karte__tick');

/** Schmale Seite (320 pt) und iPhone SE bei 200 % Schrift (188 × 333 CSS-Pixel, research.md R-W4). */
export const schmal = (p: Page) => p.setViewportSize({ width: 320, height: 640 });
export const zoom200 = (p: Page) => p.setViewportSize({ width: 188, height: 333 });
export const iphoneSe = (p: Page) => p.setViewportSize({ width: 375, height: 667 });

/** Kein waagrechtes Scrollen. */
export async function noHorizontalScroll(p: Page): Promise<void> {
  const [scroll, client] = await p.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scroll).toBeLessThanOrEqual(client);
}

/**
 * Keine Zeile beginnt mit dem Trennpunkt "·": Jedes "·" steht in derselben Zeile wie das Zeichen davor (gemessen
 * je Zeichen über die Rechtecke des Textes).
 */
export async function noLineStartsWithDot(l: Locator): Promise<void> {
  const bad = await l.evaluateAll((els) => {
    const out: string[] = [];
    for (const el of els) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let prevTop: number | null = null;
      for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
        const range = document.createRange();
        for (let i = 0; i < n.length; i++) {
          const ch = n.data[i] as string;
          if (/\s/.test(ch) && ch !== ' ') continue;
          range.setStart(n, i);
          range.setEnd(n, i + 1);
          const top = range.getClientRects()[0]?.top;
          if (top === undefined) continue;
          if (ch === '·' && prevTop !== null && Math.abs(top - prevTop) > 2) out.push(el.textContent ?? '');
          prevTop = top;
        }
      }
    }
    return out;
  });
  expect(bad).toEqual([]);
}

/** Höhe eines Elements (pt = CSS-Pixel). */
export const height = async (l: Locator): Promise<number> => (await l.boundingBox())?.height ?? 0;

/** Element liegt ganz im sichtbaren Bereich (ohne Scrollen). */
export async function inView(p: Page, l: Locator): Promise<boolean> {
  const box = await l.boundingBox();
  const vh = p.viewportSize()?.height ?? 0;
  return !!box && box.y >= 0 && box.y + box.height <= vh;
}

/**
 * E2 läuft (Heim) 2:1 in der 2. Halbzeit, 14' (2 × 8 Minuten), Tore 4' Tom (Vorlage Leo), 9' Gegentor, 12' Max
 * (Vorlage Ben), Halbzeit 1:0; Paul tickert.
 */
export const e2Running = (now: number, extra: Json = {}): Json => ({
  ...liveSnap({
    team: 'E2',
    now,
    gameId: 'spiel-e2',
    sections: 2,
    minutes: 8,
    clock: [
      ['kickoff', 15, 1],
      ['sectionEnd', 7, 1],
      ['kickoff', 5.5, 2],
    ],
    goals: [
      { side: 'own', minute: 4, who: 'Tom', assist: 'Leo' },
      { side: 'opp', minute: 9, section: 2 },
      { side: 'own', minute: 12, section: 2, who: 'Max', assist: 'Ben' },
    ],
  }),
  by: 'Paul',
  ...extra,
});

/** E1 hat heute gegen TSV Weilimdorf 1:0 gewonnen (Anpfiff vor 60 Minuten). */
export const e1Ended = (now: number): Json =>
  liveSnap({
    team: 'E1',
    now,
    gameId: 'spiel-e1-alt',
    opp: 'TSV Weilimdorf',
    sections: 2,
    minutes: 10,
    clock: [
      ['kickoff', 60, 1],
      ['sectionEnd', 50, 1],
      ['kickoff', 45, 2],
      ['fullTime', 35, 2],
    ],
    goals: [{ side: 'own', minute: 3, who: 'Leo' }],
  });

/** Planspiel (contracts/plan-message.md) am 07.11.2026. */
export const planGame = (o: {
  id: string;
  team: string;
  /** Datum "JJJJ-MM-TT", Vorgabe heute (Sa 07.11.2026). */
  date?: string;
  time?: string;
  opp?: string;
  away?: boolean;
  c?: boolean;
  /** Wettbewerb (contracts/plan-message.md, Feld `w`). */
  w?: string;
  /** Ergebnis aus Sicht der Mannschaft, eigene Tore zuerst (Feld `s`). */
  s?: [number, number];
}) => ({
  i: o.id,
  k: o.team,
  d: o.date ?? '2026-11-07',
  ...(o.time ? { t: o.time } : {}),
  h: o.away ? 0 : 1,
  o: o.opp ?? 'FV Zuffenhausen',
  ...(o.c ? { c: 1 } : {}),
  ...(o.w ? { w: o.w } : {}),
  ...(o.s ? { s: o.s } : {}),
  u: 1,
});

/**
 * Trainer-Handy mit Live-Spieltag E1/E2, geteiltem Kader und Eltern-Paket (Spec 024 R-E1): Eltern-Handys können
 * danach tickern.
 */
export async function parentTrainer(
  page: Page,
  recorded: () => Promise<Recorded>,
  relay: FakeRelay,
  teams = ['E1', 'E2'],
): Promise<LiveLinks> {
  const links = await setupPlan(page, recorded, relay, teams);
  await seedRoster(page, ROSTER);
  await shareTrainerWithSquads(page);
  await sync(page);
  await page.goto('./#/live-spieltag');
  await page.clock.runFor(20_000);
  return links;
}

/**
 * Wie `openViewer`, aber mit Vorbereitung der Seite vor dem Laden (z. B. gesperrter Speicher, gemerkte Wahl);
 * der Init-Skript läuft bei jedem Laden und Neuladen.
 */
export async function openViewerWith(
  newDevice: () => Promise<Page>,
  relay: FakeRelay,
  links: LiveLinks,
  prepare: (p: Page) => Promise<void>,
): Promise<Page> {
  if (relay.offsetMs === 0) onMatchday(relay);
  const v = await newDevice();
  await prepare(v);
  await v.clock.setSystemTime(Date.now() + relay.offsetMs);
  await v.goto(asPath(links.viewer));
  await expect(v.getByTestId('spieltag')).toBeVisible();
  return v;
}

/** Speicher der Seite gesperrt wie im privaten Surfen: Schreiben und Lesen der Schlüssel `torticker-spieltag-*` und `torticker-goal-sound` schlagen fehl. */
export const blockStorage = async (p: Page): Promise<void> => {
  await p.addInitScript(() => {
    const mine = (k: string): boolean => k.startsWith('torticker-spieltag-') || k === 'torticker-goal-sound';
    const get = Storage.prototype.getItem;
    const set = Storage.prototype.setItem;
    Storage.prototype.getItem = function (k: string) {
      if (mine(k)) throw new DOMException('denied', 'SecurityError');
      return get.call(this, k);
    };
    Storage.prototype.setItem = function (k: string, v: string) {
      if (mine(k)) throw new DOMException('denied', 'SecurityError');
      return set.call(this, k, v);
    };
  });
};

/** Gemerkte Werte auf dem Gerät vor dem Laden setzen (Init-Skript, jedes Laden). */
export const presetStorage = async (p: Page, items: Record<string, string>): Promise<void> => {
  await p.addInitScript((kv) => {
    for (const [k, v] of Object.entries(kv))
      if (window.localStorage.getItem(k) === null) window.localStorage.setItem(k, v);
  }, items);
};

/** Alle Bedienelemente des Spieltags (sichtbar), wie sie ein Mensch zählt (SC-026-02). */
export const operable = (p: Page): Locator =>
  spieltag(p).locator('button:visible, a[href]:visible, [role="switch"]:visible, input:visible, select:visible');

/** Sender bündelt 5 s; Empfänger brauchen einen Moment. */
export const settle = (p: Page) => p.clock.runFor(6_000);

export { MIN };
