import type { Page } from '@playwright/test';
import { expect } from './fixtures';
import { liveSnap, sendAs, type LiveLinks } from './live-helpers';
import type { FakeRelay } from './relay';
import { e2Running } from './spieltag-helpers';

/**
 * Spec 028 US1: Helfer für den Start eines gekoppelten Trainer-Handys: Lage und Größe der Knöpfe messen und die drei
 * Zustände des Kopfbereichs (Wappen, einzelne Tafel, Sammeltafel) herstellen und wieder auflösen. Fiktive Namen:
 * E2 läuft 2:1 (Paul tickert), E1 läuft 0:0 gegen FV Zuffenhausen, E3 läuft auswärts.
 */

type Json = Record<string, unknown>;

/** Knöpfe unter dem Kopfbereich, deren Lage sich nie ändern darf (Spec 018 E3, FR-C02). */
export const START_BUTTONS = ['btn-new-game', 'start-follow', 'start-live-quick'] as const;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const round = (n: number): number => Math.round(n * 100) / 100;

/** Lage und Größe (pt) der Start-Knöpfe und die Höhe des Kopfbereichs, auf zwei Stellen gerundet. */
export async function startLayout(p: Page): Promise<Record<string, Box>> {
  const out: Record<string, Box> = {};
  // Definierter Endzustand: Der nachgeladene Live-Teil steht (Platzhalter vorhanden), erst dann ist die Lage maßgeblich.
  await expect(p.locator('.start__ghost')).toHaveCount(1);
  for (const id of [...START_BUTTONS, 'start-head']) {
    const box = await p.getByTestId(id).boundingBox();
    if (!box) throw new Error(`${id} ist nicht sichtbar`);
    out[id] = { x: round(box.x), y: round(box.y), width: round(box.width), height: round(box.height) };
  }
  return out;
}

/** Nur die Knöpfe, ohne den Kopfbereich selbst (für den Vergleich der Zustände). */
export const buttonsOf = (l: Record<string, Box>): Record<string, Box> =>
  Object.fromEntries(START_BUTTONS.map((id) => [id, l[id] as Box]));

/** Heute läuft E2 (Heim) 2:1 in der 2. Halbzeit, 14'; Paul tickert (Spec 026 Testdaten). */
export const e2Live = (relay: FakeRelay, extra: Json = {}): Json => e2Running(Date.now() + relay.offsetMs, extra);

/** Heute läuft E1 0:0 gegen FV Zuffenhausen, 6'. */
export const e1Live = (relay: FakeRelay, extra: Json = {}): Json => ({
  ...liveSnap({
    team: 'E1',
    now: Date.now() + relay.offsetMs,
    gameId: 'spiel-e1',
    opp: 'FV Zuffenhausen',
    sections: 2,
    minutes: 10,
    clock: [['kickoff', 5, 1]],
  }),
  ...extra,
});

/** Heute läuft E3 auswärts bei SV Beispielhausen, 3'. */
export const e3Live = (relay: FakeRelay, extra: Json = {}): Json => ({
  ...liveSnap({
    team: 'E3',
    now: Date.now() + relay.offsetMs,
    gameId: 'spiel-e3',
    opp: 'SV Beispielhausen',
    away: true,
    clock: [['kickoff', 2, 1]],
  }),
  ...extra,
});

/** Dasselbe Spiel nach dem Schlusspfiff (Zeiten relativ zu jetzt). */
export const ended = (relay: FakeRelay, team: string, opp = 'TSV Musterstadt', gameId = `spiel-${team}`): Json =>
  liveSnap({
    team,
    now: Date.now() + relay.offsetMs,
    gameId,
    opp,
    sections: 2,
    minutes: 10,
    clock: [
      ['kickoff', 60, 1],
      ['sectionEnd', 50, 1],
      ['kickoff', 45, 2],
      ['fullTime', 1, 2],
    ],
  });

/** Ein Trainer-Handy (anderes Handy) meldet ein Spiel; der Dienst nimmt es an. */
export async function transmit(relay: FakeRelay, links: LiveLinks, snap: Json): Promise<void> {
  await sendAs(relay, links.trainer, snap);
}

/** Wartet, bis der Kopfbereich die Tafel zeigt (nicht mehr das Wappen). */
export async function expectTafel(p: Page): Promise<void> {
  await expect(p.getByTestId('tafel')).toBeVisible();
}

/** Wartet, bis die Tafel weg ist und das Wappen wieder steht. */
export async function expectWappen(p: Page): Promise<void> {
  await expect(p.locator('[data-testid="tafel"], [data-testid="start-sammeltafel"]')).toHaveCount(0);
  await expect(p.getByAltText('Wappen der Sportvg Feuerbach')).toBeVisible();
}
