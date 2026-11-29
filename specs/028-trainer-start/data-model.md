# Data Model: Trainer-Start, Zuschauen und Live für Eltern (Spec 028)

Keine neuen gespeicherten Daten, kein neues Feld im Live-Stand, keine Änderung an `relay/` oder am Nachrichtenformat (FR-C58). Alles entsteht aus dem vorhandenen `Board` (`src/domain/live-board.ts`), den Einstellungen und dem vorhandenen Link. Neu sind reine Ansichtsmodelle in `src/domain/` (100 % Branch-Coverage). Die Tafel-Schnittstelle (`TafelData`, `TafelProps`) steht in `specs/026-eltern-spieltag/data-model.md`.

## Start: `src/domain/start-board.ts`

```ts
import type { BoardEntry, Board } from './live-board';
import type { TafelData } from './tafel';

export interface StartGame { entry: BoardEntry; tafel: TafelData }

export type StartBoard =
  | { kind: 'none' }
  | { kind: 'single'; game: StartGame }                              // normale (kompakte) Tafel mit "Zuschauen"
  | { kind: 'group'; count: number; rows: string[]; games: StartGame[] };
  // count: alle laufenden Spiele anderer Handys; rows: höchstens zwei Zeilen
  // "Feuerbach E1 0:0 FV Zuffenhausen · 6'" in der Reihenfolge des Spieltags (Spec 006 FR-L14)

/** localIds: Spiele dieses Handys ohne `liveHandedOver`; alle Mannschaften des Spieltags zählen (Festlegung 3). */
export function startBoard(board: Board, localIds: string[], serverNow: number, timeZone?: string): StartBoard;

/** "· 1 läuft" / "· 2 laufen" / "" (FR-C11, US1-S18). */
export function followCount(sb: StartBoard): string;
```

Plattform (`src/platform/live-watch.ts`):

```ts
export interface StartWatch {
  /** null bis zum ersten geladenen Stand mit Verbindung (FR-C09); danach auch offline mit liveAt. */
  view(localIds: string[]): { board: StartBoard; offline: boolean; liveAt: number | null } | null;
  parentGames(localIds: string[], done: string[]): BoardEntry[];   // unverändert (Spec 024 US5)
  toHistory(...): Game;                                              // unverändert
  onChange(cb: () => void): () => void;
  stop(): void;
}
/** Ein Empfänger für Kopfbereich, Karte "VON ELTERN GETICKERT" und Unterzeile; Referenzzähler. */
export function shareStartWatch(live: LiveSpieltag, deps?: Partial<ReceiverDeps>): { acquire(): StartWatch; release(): void };
```

## Zuschauen: `src/domain/watch-share.ts`

```ts
/** "Stand als Text teilen": Zwischenstand-Text eines fremden Spiels, nur Inhalt der Torliste. */
export function watchShareText(entry: BoardEntry, ctx: { ownTeam: string; skew: number; now: number; timeZone?: string }): string;
```

Route `liveWatch`: `#/live-spieltag/tore/<Mannschaft>/<Spiel-ID>/<von>`, `von` ∈ `start` | `spieltag`.

## Live für Eltern: `src/domain/kader-status.ts`, `src/domain/qr-path.ts`

```ts
import type { ViewerSquad } from './viewer-squad';

export interface KaderStatusInput {
  team: string;                       // Kürzel der Mannschaft ("E1")
  on: boolean;                        // Schalter "Eltern dürfen tickern"
  copy: ViewerSquad | null;           // Kopie beim Dienst (Echo), `t` enthält team
  expected: ViewerSquad | null;       // Kopie, die der Dienst nach lokalem Stand haben müsste (null: keine)
  local: { squad: boolean; shared: boolean; kids: number };   // Kader dieser Mannschaft auf diesem Handy
  relay: 'connecting' | 'live' | 'offline';
  now: number; timeZone?: string;
}

export interface KaderStatus {
  kind: 'off' | 'distributed' | 'pending' | 'unshared' | 'none' | 'noNet';
  text: string;                       // fertiger Wortlaut nach FR-C44, mit " · Stand unklar (kein Netz)" wo nötig
  action: 'share' | null;             // "Kader verteilen" nur bei `unshared`
}
export function kaderStatus(i: KaderStatusInput): KaderStatus;
export function distributedAt(at: number, now: number, timeZone?: string): string;
```

```ts
/** SVG-Pfad der dunklen Module mit Ruhezone; `dark(x, y)` liefert die Matrix von lean-qr. */
export function qrPathData(size: number, dark: (x: number, y: number) => boolean, quiet?: number): { d: string; view: number };
/** Breite in pt, so dass jedes Modul eine ganze Zahl Gerätepixel breit ist; mindestens `min` (260). */
export function integerModuleWidth(availablePt: number, modules: number, dpr: number, min?: number): number;
```

## Ableitung auf dem Gerät

| Anzeige | Quelle |
|---|---|
| Tafel, Sammeltafel, "· n läuft" | `Board.games` (laufende Spiele, `BoardEntry.snap`, `at`), nicht die eigenen |
| "Keine Verbindung · Stand von 12:04 Uhr" | `ReceiverState.relay`, `ReceiverState.liveAt` |
| Kader-Status | `Board.squads[]` des dauerhaften Empfängers (`copyView()`), Einstellungen und Kinder des Handys |
| QR-Code | `viewerLinkUrl(live)` (gleiche Adresse wie "Link für Eltern teilen") |
