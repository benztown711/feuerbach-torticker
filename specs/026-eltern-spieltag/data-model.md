# Data Model: Eltern-Spieltag zum Lesen (Spec 026)

Keine neuen gespeicherten Spieldaten, kein neues Feld im Live-Stand, keine Änderung an `relay/` oder am Nachrichtenformat (FR-W31). Alles entsteht aus dem vorhandenen `Board` (`src/domain/live-board.ts`). Neu sind reine Ansichtsmodelle in `src/domain/` (100 % Branch-Coverage) und drei Schlüssel in `localStorage`.

## Schnittstelle Tafel (verbindlich für 027 und 028)

### Datenquelle `src/domain/tafel.ts` (PR 1, ab PR 2 ergänzt um `torliste`)

```ts
import type { Freshness, GoalLine } from './live-board';
import type { LiveGameSnapshot } from './live-snapshot';
import type { Ticker } from './live-parent';

export interface TafelTeam { name: string; color: string | null }

/** Wer tickert, als Zeile mit hervorgehobenem Namen (F8). */
export interface TafelTicker { before: string; tag: string; after: string }

export type TafelMark =
  | { kind: 'live' }                                   // "Live", mit Punkt
  | { kind: 'end'; text: 'Ende' | 'Ende n. V.' | 'Ende i. E.' }
  | { kind: 'begins'; text: string };                  // "Beginnt 12:30 · in 10 Min", "Beginnt 12:30", "Noch nicht angepfiffen" (FR-W17)

export interface TafelData {
  team: string;                 // Kürzel der Mannschaft ("E2")
  gameId: string;
  home: TafelTeam;              // Heim zuerst (Spec 006 FR-L12)
  away: TafelTeam;
  /** "2:1" (Heim:Gast); null vor dem Anpfiff → Anzeige "–:–" (FR-W17). */
  score: string | null;
  /** "2. Halbzeit · 14'", "1. Abschnitt · 6'", "Halbzeit", "Pause", "Verlängerung", "Elfmeterschießen", "Uhr angehalten"; null vor dem Anpfiff und nach dem Ende (F7). */
  phase: string | null;
  mark: TafelMark;
  /** Ohne "Zuletzt: " (setzt die Tafel davor): "Tor Max (12'), Vorlage Ben" (FR-W09); null ohne Tore. */
  last: string | null;
  /** "Paul tickert", "Trainer Jonas tickert", "Du tickerst", "Getickert von Paul"; null ohne Angabe (F8). */
  ticker: TafelTicker | null;
  /** Aktualität nach Spec 020 FR-E30 bis FR-E32; null vor dem Anpfiff, in Pausen, nach dem Ende (FR-E32). */
  freshness: Freshness | null;
  /** Für useGoalFlash und useGoalAlert (Pick<BoardCard, 'gameId' | 'goals' | 'updatedAt'>). */
  goals: GoalLine[];
  updatedAt: number;
  /** Laufendes Spiel (Minute, Pause, Verlängerung, Elfmeterschießen). */
  running: boolean;
  ended: boolean;
}

export interface TafelContext {
  /** Serverzeit der Meldung beim Empfang (`BoardEntry.at`); bei einem eigenen, lokalen Stand gleich `snap.sentAt`. */
  at: number;
  serverNow: number;
  /** Spiel gehört diesem Handy ("Du tickerst", F8). */
  own: boolean;
  /** Geplanter Anstoß in Serverzeit für "Beginnt 12:30" (aus dem Planspiel), sonst null. */
  plannedAt?: number | null;
  timeZone?: string;
}

export function tafelOf(snap: LiveGameSnapshot, ctx: TafelContext): TafelData;
export function tafelTicker(t: Ticker | null, at: { own: boolean; ended: boolean }): TafelTicker | null;
/** "gerade aktualisiert" usw. wie `freshnessText`, für die Zeile "<Name> tickert · …" (F9). */
export function tafelLineText(ticker: TafelTicker | null, fresh: Freshness | null): { before: string; tag: string; after: string } | null;

/* ab PR 2 (US2) */
export type TorZeile =
  | { kind: 'tor'; minute: string; who: string; assist: string | null; score: string; side: 'own' | 'opp'; pre: boolean }
  | { kind: 'trenner'; text: string };                 // "Halbzeit 1:0", "Abschnitt 2 3:1"
export function torliste(snap: LiveGameSnapshot): { rows: TorZeile[]; shootout: string | null };
```

### Darstellung `src/ui/components/tafel.tsx` (PR 1)

```ts
import type { Freshness } from '../../domain/live-board';
import type { TafelMark, TafelTeam, TafelTicker } from '../../domain/tafel';

export type TafelLine =
  | { kind: 'ticker'; ticker: TafelTicker | null; fresh: Freshness | null }   // "<Name> tickert · gerade aktualisiert", Warnung ab 5 Min (F9)
  | { kind: 'note'; text: string; alert?: boolean; icon?: 'no-signal' };      // freie Zeile, z. B. 028 "Keine Verbindung · Stand von 12:04 Uhr", 027 "Kein Netz. …"

export interface TafelFoot {
  kind: 'primary' | 'secondary';  // primary: `rot-tief`/`on-rot` (Hauptknopf), secondary: `surface` mit `ink`-Rahmen (Zweitknopf-Zeile)
  label: string;                  // "Alle Tore", "Weiter tickern", "Zuschauen"
  onClick: () => void;
  ariaLabel?: string;             // 028: "Zuschauen: Feuerbach E2 gegen TSV Musterstadt"
  testId?: string;
}

export interface TafelProps {
  home: TafelTeam;
  away: TafelTeam;
  score: string | null;           // null → "–:–"
  mark?: TafelMark | { kind: 'custom'; text: string } | null;   // custom: 027 "Du tickerst"
  phase?: string | null;
  last?: string | null;           // wird in der Kompaktform nie gezeigt
  line?: TafelLine | null;
  foot?: TafelFoot | null;
  framed?: boolean;               // Rahmen `rot-tief` 3 px (027 "Dein Spiel")
  compact?: boolean;              // kleinerer Stand, ohne "Zuletzt" (FR-W08)
  flash?: boolean;                // Stand 5 s hervorgehoben (FR-W12), ohne Bewegung bei prefers-reduced-motion
  label?: string;                 // Name des Bereichs für Screenreader; Vorgabe "<Heim> gegen <Gast>"
  team?: string;                  // data-team
  gameId?: string;                // data-game
}

export function Tafel(props: TafelProps): JSX.Element;
```

Regeln der Darstellung (FR-W06 bis FR-W13, US1-S19, US1-S20):

- Aufbau von oben: Kopfzeile (Marke links, Phase rechts), Mannschaft · Stand · Mannschaft, "Zuletzt: …", Wer-tickert-Zeile, Fuß. Jeder optionale Teil fehlt ganz (kein leerer Platz), die übrigen behalten Größe und Abstände.
- Wurzel `<section aria-label>` (Bereich); Reihenfolge für Screenreader: Mannschaften, Stand als Text ("2 zu 1"), Phase; die großen Ziffern `aria-hidden`, der Stand einmal als `visually-hidden` (US1-S19). Keine `aria-live`-Region in der Tafel (028 US1-S16: keine Ansage auf dem Start; die Ansage des Spieltags bleibt in `viewer-screen.tsx`).
- Fuß ist das einzige Bedienelement der Tafel, mindestens 64 pt hoch, volle Breite; die Tafel selbst ist kein Knopf (F4, FR-W05).
- Gestapelt (Mannschaft, Stand, Mannschaft untereinander, zentriert) per Container-Abfrage auf die Tafelbreite (research.md R-W4); Namen brechen nur zwischen Wörtern (`overflow-wrap: normal; hyphens: manual`).
- Farben nur aus Tokens: Fläche `card`, Rand `ink` 2 px, `radius-md`; Marke "Live" `rot-tief`/`on-rot`; Name in der Wer-tickert-Zeile wie `.ticker-tag` (`rot-hell`, Schrift `ink`, fett); Warnung "Seit <n> Min keine Meldung vom Spielfeld" in `rot-text` mit Funkloch-Symbol; Rahmenvariante `rot-tief` 3 px; Stand in `t-ergebnis` mit `tabular-nums lining-nums`, kompakt kleiner (Stil `zwischentitel`-Größe oder kleiner, aus Tokens).
- Kompaktform ohne optionale Teile bei einzeiligen Namen: Höhe = Kopfzeile + Mannschafts-Stand-Zeile (+ Innenabstände) (US1-S20).

## Spieltag-Modell `src/domain/spieltag.ts` (PR 2, ergänzt in PR 3)

```ts
export interface SoonRow {
  team: string; teamName: string; color: string | null;
  planId: string | null; gameId: string | null;      // angelegtes Spiel: gameId gesetzt
  time: string;                                       // "12:30", ohne Anstoß "–:–"
  detail: string;                                     // "gegen FV Zuffenhausen · in 10 Min", "bei SKV Rutesheim", "… · Anstoß vor 10 Min", "… · abgesagt"
  ticker: TafelTicker | null;                         // angelegt: "<Name> tickert"
  tickable: boolean;                                  // Regel F15 (ohne Bedingungen des Handys)
  cancelled: boolean;
}
export interface PastRow {
  team: string; teamName: string; gameId: string;
  lead: string;                                       // heute Anpfiffzeit "10:45", früher "07.11." (ab PR 3)
  title: string; detail: string;                      // "Feuerbach E1" / "gegen TSV Weilimdorf · Ende" bzw. bei Filter "gegen …" (US5-S5)
  result: string;                                     // aus Sicht der Mannschaft "1:0", ggf. "4:3 i. E." nach FR-L12
  today: boolean;
}
export interface SpieltagView {
  head: { date: string; title: string | null };       // "Sa, 07.11.", Titel nur, wenn geändert (F6)
  teams: { key: string; name: string }[];             // Reihenfolge des Spieltags (Filter, PR 3)
  filter: string;                                     // 'all' oder Kürzel (PR 3; in PR 2 immer 'all')
  now: { entry: BoardEntry; tafel: TafelData }[];     // laufend, Reihenfolge der Mannschaften (FR-W04)
  compact: boolean;                                   // now.length >= 2 (F11: nach Filter)
  soon: SoonRow[];
  past: PastRow[];                                    // PR 2: heute beendete; PR 3: bis 10 Zeilen (F13)
  pastTitle: string;                                  // "Vorbei" bzw. "Vorbei · E2 · letzte 10" (FR-W16, PR 3)
  empty: null | { title: string; text: string | null; next: string | null; nextMatch: string | null };
                                                      // PR 2: "Heute kein Spiel" + Satz (US1-S12); PR 3: FR-W26
  alerts: { gameId: string; goals: GoalLine[]; updatedAt: number }[];   // Spiele für Tor-Hinweise, nach Filter (F12)
  retired: boolean;
}
export function spieltagView(board: Board, serverNow: number, opts: { filter?: string; own: string[]; timeZone?: string }): SpieltagView;
export function formatShortDay(ms: number, timeZone?: string): string;  // "Sa, 07.11." immer deutsch (US5-S9)
```

Übergänge:

- Laufend → beendet: Tafel verschwindet aus "Jetzt", Zeile erscheint in "Vorbei" (gleiche Meldung).
- Angelegt (nicht angepfiffen) → angepfiffen: Zeile in "Gleich" wird Tafel in "Jetzt".
- Planspiel → angelegt: eine Zeile, Ticker-Knopf weg, "<Name> tickert" (Spec 015 FR-P15, Spec 024: Spiel trägt die Kennung des Planspiels).

## Auf dem Gerät gemerkt (`localStorage`, jeder Zugriff in `try/catch`)

| Schlüssel | Werte | Story | Ohne Speicher |
|---|---|---|---|
| `torticker-goal-sound` (vorhanden) | `'1'` an, `'0'` aus | US6 (F21: bisheriges "Ton bei Toren" gilt weiter) | "Ton aus" nach Neuladen |
| `torticker-spieltag-filter:<Thema des Links>` (neu, je Link getrennt) | `'all'` oder Kürzel | US4 | Wahl bis zum Neuladen; unbekanntes Kürzel → `'all'` |
| `torticker-spieltag-hinweis` (neu) | `'1'` bestätigt | US7 | Hinweis erscheint nach Neuladen wieder |
