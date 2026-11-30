import type { Locator, Page } from '@playwright/test';
import { expect } from './fixtures';
import { decodeMessage } from './live-helpers';
import type { FakeRelay } from './relay';
import { settle } from './spieltag-helpers';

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
