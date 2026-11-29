import type { Locator, Page } from '@playwright/test';
import { expect, type Recorded } from './fixtures';
import { MIN, seedRoster } from './helpers';
import { liveSnap, type LiveLinks } from './live-helpers';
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

/** Höhe eines Elements (pt = CSS-Pixel). */
export const height = async (l: Locator): Promise<number> => (await l.boundingBox())?.height ?? 0;

/** Element liegt ganz im sichtbaren Bereich (ohne Scrollen). */
export async function inView(p: Page, l: Locator): Promise<boolean> {
  const box = await l.boundingBox();
  const vh = p.viewportSize()?.height ?? 0;
  return !!box && box.y >= 0 && box.y + box.height <= vh;
}

/** E2 läuft (Heim) 2:1 in der 2. Halbzeit, 14' (2 × 10 Minuten), Max 12' mit Vorlage Ben, Paul tickert. */
export const e2Running = (now: number, extra: Json = {}): Json => ({
  ...liveSnap({
    team: 'E2',
    now,
    gameId: 'spiel-e2',
    sections: 2,
    minutes: 10,
    clock: [
      ['kickoff', 18, 1],
      ['sectionEnd', 8, 1],
      ['kickoff', 3.5, 2],
    ],
    goals: [
      { side: 'own', minute: 4, who: 'Tom', assist: 'Leo' },
      { side: 'opp', minute: 9, section: 1 },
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
  time?: string;
  opp?: string;
  away?: boolean;
  c?: boolean;
}) => ({
  i: o.id,
  k: o.team,
  d: '2026-11-07',
  ...(o.time ? { t: o.time } : {}),
  h: o.away ? 0 : 1,
  o: o.opp ?? 'FV Zuffenhausen',
  ...(o.c ? { c: 1 } : {}),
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
): Promise<LiveLinks> {
  const links = await setupPlan(page, recorded, relay);
  await seedRoster(page, ROSTER);
  await shareTrainerWithSquads(page);
  await sync(page);
  await page.goto('./#/live-spieltag');
  await page.clock.runFor(20_000);
  return links;
}

/** Sender bündelt 5 s; Empfänger brauchen einen Moment. */
export const settle = (p: Page) => p.clock.runFor(6_000);

export { MIN };
