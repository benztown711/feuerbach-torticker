import { expect, type Page } from '@playwright/test';
import type { Recorded } from './fixtures';
import { MIN, newGame, seedRoster, startGame, type NewGameOptions } from './helpers';
import { openViewer, type LiveLinks } from './live-helpers';
import { ROSTER, shareTrainerWithSquads } from './paket-helpers';
import { addGame, openPlan, setupPlan, sync } from './plan-helpers';
import type { FakeRelay } from './relay';
import { tafel, tickButton } from './spieltag-helpers';

/**
 * Spec 025: Hilfen für die Tests zu "stille Tore verhindern". Fiktive Namen: Paul, Anna, Max, Ben.
 * Die Eltern-Hilfen sind aus `eltern-tickern.spec.ts` herausgelöst (dort bleibt alles unverändert).
 */

export const FOREIGN = 'FV Zuffenhausen';
export const E2 = 'Sportvg Feuerbach E2';
export const E3 = 'Sportvg Feuerbach E3';

/** Lässt Sender und Empfänger arbeiten (Bündelung 5 s). */
export const settle = (p: Page) => p.clock.runFor(6_000);

/** Handy ohne Kopplung: Spiel anlegen (vor dem Anpfiff, Zustand "angelegt"). */
export const localGame = (page: Page, o: NewGameOptions = {}) => newGame(page, { opponent: FOREIGN, ...o });

/** Handy ohne Kopplung: Spiel anlegen und anpfeifen. */
export const localRunning = (page: Page, o: NewGameOptions = {}) => startGame(page, { opponent: FOREIGN, ...o });

/** Das Band ganz oben im Spiel, erfahrbar für Screenreader und Tests. */
export const band = (p: Page) => p.getByTestId('local-band');

/** Kennung des Spiels aus der Adresse (`#/spiel/<id>`). */
export const gameIdOf = (p: Page): string => /#\/(?:live\/[\w-]+\/)?spiel\/([\w-]+)/.exec(p.url())?.[1] ?? '';

/**
 * T: Live-Spieltag E1/E2 mit geteiltem Kader und (optional) Planspiel heute 11:00 E2 gegen TSV Musterstadt
 * (wie 024 Paket A; seit Spec 026 F15 steht der Ticker-Knopf erst 30 Minuten vor dem Anstoß, Uhr 10:41).
 */
export async function parentsTrainer(
  page: Page,
  recorded: () => Promise<Recorded>,
  relay: FakeRelay,
  o: { plan: boolean },
): Promise<LiveLinks> {
  const links = await setupPlan(page, recorded, relay);
  await seedRoster(page, ROSTER);
  await shareTrainerWithSquads(page);
  if (o.plan) {
    await openPlan(page);
    await addGame(page, { team: 'E2', date: '2026-11-07', time: '11:00', opponent: 'TSV Musterstadt' });
  }
  await sync(page);
  await page.goto('./#/live-spieltag');
  await page.clock.runFor(20_000);
  return links;
}

/**
 * Eltern-Handy tippt "Ich tickere dieses Spiel" unter der Zeile; seit Spec 027 (FR-T06) folgen die Spielseite mit dem
 * Hauptknopf und das Tickern-Blatt mit dem Vornamen (beim ersten Mal eingetragen). "Los geht’s" tippt der Aufrufer.
 */
export async function tickAs(p: Page, name: string | null): Promise<void> {
  await tickButton(p, 'E2').click();
  await p.getByTestId('free-game-tick').click();
  if (name !== null) await p.getByTestId('ticker-start-name').fill(name);
}

/** Paul tickert das Planspiel E2 und erzielt ein Tor (ohne Torschützen); ein Eltern-Handy aus `openViewer`. */
export async function paulTicks(p: Page): Promise<void> {
  await settle(p);
  await tickAs(p, 'Paul');
  await p.getByTestId('ticker-go').click();
  await p.getByTestId('btn-kickoff').click();
  await p.clock.runFor(MIN);
  await p.getByTestId('btn-goal-own').click();
  await p.getByTestId('scorer-picker').getByRole('button', { name: /Ohne/ }).click();
  await settle(p);
}

/** Spec 026 FR-W34: "Spiel übernehmen" im Spielmenü "…" der Spielseite von E2. */
export async function openTakeover(a: Page): Promise<void> {
  await tafel(a, 'E2').getByTestId('alle-tore').click();
  await a.getByTestId('spielmenue').click();
  await a.getByTestId('spielmenue-uebernehmen').click();
}

/** Zuschauer-Handy öffnen (Eltern-Handy) und warten, bis es den Spieltag zeigt. */
export const parentPhone = (newDevice: () => Promise<Page>, relay: FakeRelay, links: LiveLinks) =>
  openViewer(newDevice, relay, links);

/** Erwartet, dass der Netzwerk-Wächter nichts Fremdes gesehen hat und kein WebSocket offen war (Constitution II). */
export function countSockets(p: Page): () => number {
  let n = 0;
  p.on('websocket', () => (n += 1));
  return () => n;
}

/* ---------- PR 2: Statuszeile, Marken, Bänder (US2 bis US4) ---------- */

/** Statuszeile unter der Kopfzeile (Rang in `data-rank`). */
export const statusLine = (p: Page) => p.getByTestId('ticker-status');
export const line1 = (p: Page) => p.getByTestId('ticker-status-line1');
export const line2 = (p: Page) => p.getByTestId('ticker-status-line2');
/** Band über den Tor-Flächen ("<n> Tor wartet", "Eltern-Tickern … ist aus"). */
export const tickerBand = (p: Page) => p.getByTestId('ticker-band');

/** Marken der Torliste in Reihenfolge der Liste (neueste oben), als Wort ("wartet", "sichtbar", …). */
export async function marks(p: Page): Promise<string[]> {
  return p.locator('.goal-mark').evaluateAll((els) => els.map((e) => e.getAttribute('data-mark') ?? ''));
}

/** Zuschauer-Handy: Stand der Karte einer Mannschaft. */
export const cardScore = (z: Page, team = 'E2') =>
  // Spec 026: laufend auf der Tafel unter "Jetzt", beendet in der Zeile unter "Vorbei"
  z
    .locator(`[data-testid="tafel"][data-team="${team}"] [data-testid="tafel-stand"]`)
    .or(z.locator(`[data-testid="zeile"][data-team="${team}"] [data-testid="zeile-ergebnis"]`));

/** Tor für Feuerbach ohne Torschützen (mit Kader-Auswahl) bzw. ohne Auswahl, falls keine erscheint. */
export async function ownGoal(p: Page): Promise<void> {
  await p.getByTestId('btn-goal-own').click();
  const picker = p.getByTestId('scorer-picker');
  if (await picker.isVisible().catch(() => false)) await picker.getByRole('button', { name: /Ohne/ }).click();
}

/** Paul tickert das Planspiel E2: Name, "Los geht's", Anpfiff (ohne Tor). */
export async function paulKicksOff(p: Page): Promise<void> {
  await settle(p);
  await tickAs(p, 'Paul');
  await p.getByTestId('ticker-go').click();
  await p.getByTestId('btn-kickoff').click();
  await p.clock.runFor(MIN);
}

/** Schlusspfiff eines Spiels mit zwei Halbzeiten (laufend in Halbzeit 1). */
export async function finish(p: Page): Promise<void> {
  await p.getByTestId('btn-section-end').click();
  await p.getByTestId('confirm-yes').click();
  await p.getByTestId('btn-kickoff').click();
  await p.clock.runFor(MIN);
  await p.getByTestId('btn-section-end').click();
  await p.getByTestId('confirm-yes').click();
}

/** Setzt den Namen des Trainers in den Einstellungen und lädt neu (der Sender übernimmt ihn beim Start). */
export async function nameTrainer(p: Page, name: string): Promise<void> {
  await p.goto('./#/einstellungen');
  const input = p.getByTestId('settings-trainer-name');
  await input.fill(name);
  await input.blur();
  await p.reload();
  await expect(input).toHaveValue(name);
}
