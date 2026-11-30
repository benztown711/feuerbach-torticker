import type { ViewerSquad } from './viewer-squad';

/**
 * Spec 028 US5 (FR-C44, FR-C45, research.md R-S4): Status der Kader-Kopie für Eltern je Mannschaft auf "Live für
 * Eltern". "verteilt" steht nur, wenn die Kopie im Echo des Dienstes steht (SC-028-06).
 */

const MIN_MS = 60_000;

// Bewusst nicht aus `live-board.ts`: Die Seite "Live für Eltern" soll den Empfangs-Code nicht mitladen.
const dayMonth = (timeZone?: string) =>
  new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', timeZone });
const clock = (timeZone?: string) => new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone });
/** Kalendertag "JJJJ-MM-TT" in der Zeitzone. */
const dayKey = (ms: number, timeZone?: string): string =>
  new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone }).format(ms);

/** Zeitpunkt der Kopie vor dem Wort "verteilt": "gerade eben", "vor 2 Min", "heute 09:14 Uhr", "gestern", "am 21.11.". */
export function distributedAt(at: number, now: number, timeZone?: string): string {
  const ago = now - at;
  if (ago < MIN_MS) return 'gerade eben';
  if (ago < 60 * MIN_MS) return `vor ${Math.floor(ago / MIN_MS)} Min`;
  const day = dayKey(at, timeZone);
  const today = dayKey(now, timeZone);
  if (day === today) return `heute ${clock(timeZone).format(at)} Uhr`;
  // Kalendertag davor, unabhängig von Zeitumstellungen (der Schlüssel ist "JJJJ-MM-TT").
  if (day === new Date(Date.parse(today) - 24 * 60 * MIN_MS).toISOString().slice(0, 10)) return 'gestern';
  return `am ${dayMonth(timeZone).format(at)}`;
}

export interface KaderStatusInput {
  /** Kürzel der Mannschaft ("E1"). */
  team: string;
  /** Schalter "Eltern dürfen tickern". */
  on: boolean;
  /** Kopie beim Dienst (Echo des Empfängers) für diese Mannschaft, sonst null. */
  copy: ViewerSquad | null;
  /** Kopie, die der Dienst nach dem lokalen Stand haben müsste; null: keine (nicht geteilt, nicht erlaubt). */
  expected: ViewerSquad | null;
  /** Kader dieser Mannschaft auf diesem Handy: zugeordnet, geteilt, Anzahl Kinder. */
  local: { squad: boolean; shared: boolean; kids: number };
  relay: 'connecting' | 'live' | 'offline';
  now: number;
  timeZone?: string;
}

export interface KaderStatus {
  kind: 'off' | 'distributed' | 'pending' | 'unshared' | 'none' | 'noNet';
  /** Fertiger Wortlaut nach FR-C44. */
  text: string;
  /** "Kader verteilen" nur bei `unshared`. */
  action: 'share' | null;
}

const say = (kind: KaderStatus['kind'], text: string, action: KaderStatus['action'] = null): KaderStatus => ({
  kind,
  text,
  action,
});

const NO_LIST = 'Ticker wählen Torschützen ohne Liste.';

/** Kopie dieser Mannschaft mit Kindern, sonst null (ein geteilter Kader ohne Kinder gilt als "kein Kader", FR-C44). */
const usable = (v: ViewerSquad | null, team: string): ViewerSquad | null =>
  v && v.t.includes(team) && v.k.length > 0 ? v : null;

/**
 * Die Kopie beim Dienst, die zum Status einer Mannschaft gehört: die jüngste mit dieser Mannschaft. Kennt das Handy
 * die erwartete Kopie, zählt nur die Kopie desselben Kaders (`s`); die eines anderen Kaders darf nie "verteilt"
 * zeigen (SC-028-06).
 */
export function copyFor(copies: ViewerSquad[], team: string, expected: ViewerSquad | null): ViewerSquad | null {
  let best: ViewerSquad | null = null;
  for (const c of copies) {
    if (!c.t.includes(team) || (expected && c.s !== expected.s)) continue;
    if (!best || c.at > best.at) best = c;
  }
  return best;
}

/** Zustandsfolge aus R-S4, je Mannschaft in dieser Reihenfolge. */
export function kaderStatus(i: KaderStatusInput): KaderStatus {
  if (!i.on) return say('off', 'Aus. Ticker sehen den Kader nicht.');
  const offline = i.relay === 'offline';
  const copy = usable(i.copy, i.team);
  const expected = usable(i.expected, i.team);
  if (copy && copy.at >= (expected?.at ?? 0)) {
    const text = `Ticker sehen den Kader (${copy.k.length}) · ${distributedAt(copy.at, i.now, i.timeZone)} verteilt`;
    return say('distributed', offline ? `${text} · Stand unklar (kein Netz)` : text);
  }
  // Die erwartete Kopie fehlt noch (direkt nach dem Einschalten): ein geteilter Kader mit Kindern wird verteilt.
  const kids = expected ? expected.k.length : i.local.squad && i.local.shared ? i.local.kids : 0;
  if (kids > 0) {
    return offline
      ? say('noNet', 'Kein Netz. Geht raus, sobald Netz da ist.')
      : say('pending', `Kader (${kids}) wird verteilt …`);
  }
  if (i.local.squad && i.local.kids > 0 && !i.local.shared) {
    return say('unshared', `Kader (${i.local.kids}) ist nicht geteilt. ${NO_LIST}`, 'share');
  }
  return say('none', `Kein Kader angelegt. ${NO_LIST}`);
}
