# Implementation Plan: Trainer-Start, Zuschauen und Live für Eltern (Spec 028, Welle 3)

**Branch**: `028-trainer-start` (Arbeitszweige `claude/redesign-028-*`, siehe PR-Schnitt) | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md) | **Mockup**: https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3, Reiter "Trainer")

**Input**: `specs/028-trainer-start/spec.md`, `docs/redesign-spieltag/orchestrierung.md`, `docs/redesign-spieltag/r1-quer-review.md`; Entscheidungen und Messungen in [research.md](research.md) (R-S1 bis R-S8, R-Q1 bis R-Q3, R-B1), Ansichtsmodelle in [data-model.md](data-model.md), Prüfweg in [quickstart.md](quickstart.md). Grundlage aus 026: `specs/026-eltern-spieltag/plan.md` und `data-model.md` (Tafel-Schnittstelle).

## Summary

Der Start eines gekoppelten Trainer-Handys zeigt im **Kopfbereich** (heute Wappen und Vereinsname, 216 pt) bei laufenden Spielen anderer Handys die **Tafel** aus 026 in Kompaktform mit Knopf "Zuschauen", ab zwei Spielen eine **Sammeltafel** "<n> Spiele laufen" mit "Zum Spieltag". Ein Grid mit einer Zelle und unsichtbaren Platzhaltern hält die Höhe in jedem Zustand gleich, auch bei großer Schrift (R-S1). Ein gemeinsamer Empfänger mit Referenzzähler versorgt Kopfbereich, Karte "VON ELTERN GETICKERT" und die Unterzeile "· n läuft" (R-S2). "<Mannschaft> übernehmen" entfällt vom Start. "Zuschauen" öffnet eine Spielseite auf Basis von 026 mit dem Menü "…" ("Stand als Text teilen", "Spiel übernehmen" mit namentlicher Rückfrage nach 025 FR-F35). "Spiele verfolgen" zeigt den Spieltag aus 026 im Trainer-Modus. "Live für Eltern" bekommt die Karten "Eltern einladen" (Link und **QR-Code** mit `lean-qr`, nachgeladen) und "Eltern dürfen tickern" mit Kader-Status aus dem Echo des Dienstes. Die Begriffe "Dashboard" und "Zuschauer-Link" verschwinden aus Trainer-Texten und Hilfe. Kein Eingriff in `relay/` oder das Nachrichtenformat; keine Zeile im Hauptpaket außer einem kleinen Behälter in `start.tsx`.

## Technical Context

**Language/Version**: TypeScript ~6.0 (strict), Preact 11, Vite 8 (wie `specs/001-spiel-erfassen/plan.md`)

**Primary Dependencies**: **eine** neue Laufzeit-Abhängigkeit: `lean-qr` 2.7.4 (MIT, 3,6 KB gzip, nur im nachgeladenen Chunk, Begründung R-Q1); eine neue Entwicklungsabhängigkeit: `jsqr` 1.4.0 (nur E2E-Test zum Dekodieren)

**Storage**: IndexedDB und `localStorage` unverändert; keine neuen gespeicherten Daten, keine Migration (Tafel, Kader-Status und QR-Code sind abgeleitet)

**Testing**: Vitest (`unit` mit 100 % Branch-Coverage für `src/domain/**`, `component` mit jsdom), Playwright (Profile `iphone`, `iphone-se`, `android`; lokal im Container nur `android` mit `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`), axe-core, Kontrastmatrix, Bundle-Budget, Hilfe-Abdeckung, Netzwerk-Wächter

**Target Platform**: PWA, iOS 17+ Safari, aktuelles Android Chrome; Maßstab iPhone SE 375 × 667 pt, Hochformat

**Project Type**: Einzelprojekt (statische PWA plus unverändertes `relay/`)

**Performance Goals**: Tafel aktualisiert sich ohne Neuladen; Kader-Status mit Netz höchstens 10 s nach Einschalten oder Teilen (SC-028-06); QR-Code erscheint ohne Netz sofort (lokal erzeugt)

**Constraints**: Einstiegs-Skripte **59,84 von 60 KB gzip** (Spielraum 0,16 KB, R-B1): jede Aufgabe, die `start.tsx` oder `app.tsx` berührt, misst `npm run build && npm run budget`; das Budget wird nicht angehoben. Nur Tokens aus `design/`. Alle neuen Bedienelemente ≥ 64 pt, nichts verschachtelt.

**Scale/Scope**: bis 6 Mannschaften je Live-Spieltag; 6 User Stories; 3 PRs

## Constitution Check

*Vor Phase 0 und nach Phase 1 geprüft: bestanden, keine Abweichung, keine Änderung der Constitution.*

| Prinzip | Prüfung | Status |
|---|---|---|
| I. Spielfeldrand zuerst | "Zuschauen" 1 Tipp, Übernehmen bewusst in 4 Tipps (SC-028-02, Konzept); "Zuschauen", "Zum Spieltag", Menü-Einträge, Schalterzeilen, "QR-Code für die Halle", "Kader verteilen", "Schließen" je ≥ 64 pt, Menüknopf ≥ 64 × 64 pt; nichts verschachtelt; keine Geste als einziger Weg; Tafel selbst ist kein Knopf (026 F4) | erfüllt |
| II. Offline-first und lokal | Start baut nur auf gekoppelten Handys eine Verbindung auf, höchstens eine (Referenzzähler), nur solange der Start sichtbar ist (Spec 018 FR-006, Netzwerk-Wächter); Tafel zeigt offline den letzten Stand, ohne Netz beim Start das Wappen; QR lokal erzeugt, Chunk im Service-Worker-Cache, keine Anfrage an Dritte; "Stand als Text teilen" nur durch bewusste Aktion; Dienst unverändert | erfüllt |
| III. Datensparsamkeit | keine Kindernamen in "Getickert von"-Texten; Kader-Status zeigt nur Anzahl und Zeit, keine Namen; Zwischenstand-Text enthält nur, was die Torliste zeigt | erfüllt |
| IV. Test-first | je Szenario ein E2E-Test mit ID `028 USn-Sm` im Namen; Unit-Tests für `start-board`, `watch-share`, `kader-status`, `qr-path` (100 % Branches) und `shareStartWatch`; Tests vor der Umsetzung (Reihenfolge in tasks.md); jede FR-C hat einen Test (Abdeckung in tasks.md) | erfüllt |
| V. Zeit ist Berechnung | Minute und "Seit n Min keine Meldung" aus der Tafel-Datenquelle (`tafelOf`, Zeitstempel, Serverzeit); "vor n Min verteilt" aus `at`; `useNow` nur als Neuzeichnen-Takt | erfüllt |
| VI. Einfachheit | wiederverwendet: `Tafel`, `tafelOf`, `Spielmenü`, `TakeoverSheet`, `takeoverGame`, `buildShareText`, `viewerLinkUrl`, `takeoverOffers`, `viewerSquad`; Abhängigkeit `lean-qr` begründet (R-Q1, eigene Implementierung verworfen); Platzhalter-Grid statt Messen mit JavaScript | erfüllt, Begründung in research.md |
| VII. Vereinsdesign | nur Tokens (Stylelint ohne Farbwerte außerhalb `tokens.css`); QR in beiden Themes dunkel auf hell über Rollenwechsel von `ink` und `surface` (kein neuer Wert, R-Q3); Linien-Icons, keine Emojis; Kontrastpaare schon in der Matrix | erfüllt |
| VIII. Kostenfrei | keine neuen Dienste, keine zusätzlichen Zeilen im Dienst; `lean-qr` und `jsqr` frei lizenziert (MIT, Apache-2.0) | erfüllt |
| IX. Hilfe | je PR im selben PR: PR 1 `spiel-zuschauen` (neu), `spiel-uebernehmen`, `navigation`, `spiele-verfolgen`; PR 2 `eltern-qr` (neu), `eltern-zuschauen`, `eltern-tickern-aus`, `trainer-kader` und die Wortlaut-Einträge von US6; PR 3 `spiele-verfolgen` (Spieltag in der App), `andere-spiele`; Quellen "028 US<n>"; Hilfe-Abdeckung beachtet (R-S8) | erfüllt |
| Technische Rahmenbedingungen | iOS: keine Vibration-API (Tor-Hinweise im Trainer-Modus ohne Vibration und Ton, FR-C24), Wake Lock nicht betroffen, Hochformat, geprüft am iPhone SE; QR braucht keine iOS-Sonderfunktion | erfüllt |

## Stopp-Gründe (orchestrierung.md Abschnitt 7)

- Änderung an `relay/` oder am Nachrichtenformat: **keine**. Kader-Status liest `board.squads` aus dem vorhandenen Empfang; QR kodiert den vorhandenen Link; Spielseite nutzt den vorhandenen Empfänger.
- Änderung der Constitution: **keine** (Prinzip II nennt Kader-Kopien für Eltern schon seit 3.2.0).
- Abweichung vom Konzept: **keine**. Zwei Punkte brauchen Entscheidung des Orchestrators, sind aber keine Konzeptabweichung: "Neues Spiel" ohne Scrollen bei 200 % (nicht erreichbar, siehe "Nötige Spec-Änderungen") und die Höhenreserve der Tafel, falls die echte Kompakt-Tafel von 026 nicht in 216 pt passt (T002).
- Neue Laufzeit-Abhängigkeit: **genau eine**, `lean-qr` nur für den QR-Erzeuger, Begründung in research.md R-Q1. Zusätzlich die Entwicklungsabhängigkeit `jsqr` (Test).
- Risiko für gespeicherte Daten (Migration, Löschen): **keines**. "Spiel übernehmen" ersetzt das lokale eigene Spiel gleicher Kennung wie bisher (Spec 018 Randfall); keine neue Löschlogik.

## Machbarkeit (Ergebnisse der Prüfungen)

| Frage | Ergebnis | Beleg |
|---|---|---|
| Tafel passt in den festen Kopfbereich (216 pt) | Prototyp der normalen Tafel 214 pt (2 pt Reserve), mit zweizeiliger Warnzeile 232 pt: zu hoch. **Kompaktform** (kleinerer Stand): 178 bis 196 pt. Entscheidung und Messung mit der echten Tafel in T002 | R-S1 |
| Lage der Knöpfe bleibt gleich | Grid-Zelle mit Platzhaltern wächst mit Schrift und Umbruch von selbst; Messung in E2E (Positionen) | R-S1 |
| Ein Empfänger für Kopf, Karte und Unterzeile | `shareStartWatch` mit Referenzzähler | R-S2 |
| Kader-Status aus Daten, die das Handy hat | ja, `board.squads[]` (`t`, `k`, `at`) des dauerhaften Empfängers in `src/platform/squad-sync.ts`; Zustandsfolge ehrlich ("verteilt" nur bei Echo) | R-S4 |
| QR-Code ohne Dritte, ohne Hauptbundle | `lean-qr` 2,2 bis 3,6 KB gzip im eigenen Chunk, Dekodierung mit jsQR bestätigt; Offline über Service-Worker-Cache | R-Q1, R-Q3 |
| Dichte bei 325 bis 450 Zeichen | Version 12 bis 14 (65 bis 73 Module, mit Ruhezone 73 bis 81), 3,2 bis 3,6 pt je Modul bei 260 pt; im Browser-Rendering lesbar (iPhone- und Android-Faktoren, hell und dunkel) | R-Q2 |
| Reichweite des Scans | Rechnung: etwa 25 bis 40 cm, **nicht 1 bis 2 m**; Gerätetest bestätigt | R-Q2, quickstart.md |
| Hauptbundle | 59,84 von 60 KB; 028 fügt nichts hinzu, Messung nach jeder Änderung an `start.tsx`/`app.tsx` | R-B1 |
| "200 %" im Test | nur als Seitenzoom 188 × 334 darstellbar (026 R-W4); "Neues Spiel" dort schon heute nicht ohne Scrollen sichtbar | R-S5 |

## Abhängigkeiten und PR-Schnitt

Grundlage ist der Plan 026 (PR 1 `claude/redesign-026-us1-tafel`: Baustein Tafel; PR 2 `claude/redesign-026-us1-us3-spieltag`: Spieltag, Spielseite, Spielmenü, `spieltag-helpers.ts`; PR 3 `claude/redesign-026-us4-us7`). Abweichung vom Annahmen-Abschnitt der Spec (zwei PRs, US3 bis US6 zusammen): **drei PRs**, weil US4 bis US6 dateifremd zu 026 sind (`live.tsx`, `new-game.tsx`, `settings.tsx`, `live-others.tsx`), nicht auf 026 warten müssen und US3 erst nach 026 PR 3 kommen darf; ein gemeinsamer PR für US3 bis US6 wäre groß und würde die risikoarmen Teile aufhalten. Bleibt der Orchestrator bei zwei PRs, werden PR 2 und PR 3 zusammengelegt (Reihenfolge der Aufgaben bleibt).

| # | Zweig | Inhalt | Entwicklung ab | Merge nach | Danach |
|---|---|---|---|---|---|
| PR 1 | `claude/redesign-028-us1-us2-start` | US1 Tafel auf dem Start, US2 Zuschauen und Übernehmen (ein PR, R1-11), Hilfe für beide | US1-Teil ab Merge von 026 PR 1 (Tafel); US2-Teil ab Merge von 026 PR 2 (Spielseite, Menü, `TakeoverSheet`-Wortlaut 025) | 026 PR 2 (also nach 026 US1 bis US3) und 025 (FR-F35) | PR 3 |
| PR 2 | `claude/redesign-028-us4-us6-eltern` | US4 Eltern einladen und QR, US5 Eltern dürfen tickern mit Kader-Status, US6 Begriffe in Trainer-Texten und Hilfe (ohne US6-S6) | **sofort**, unabhängig von 025 und 026 (Dateien disjunkt, bis auf `help-entries.ts`, `app.css`, `new-game.tsx`: Wortlaut der Rückfrage ändert 025, Schalter-Label ändert PR 2, andere Zeilen) | beliebig, nur `help-entries.ts` und Referenzbilder nacheinander | PR 3 (US6-S6) |
| PR 3 | `claude/redesign-028-us3-spieltag` | US3 Spieltag in der App (Trainer-Modus aus 026), US6-S6 Seitentitel, Migration der Trainer-Tests von `dash-*` | ab Merge von 026 PR 3 (US4 bis US7, vollständiger Spieltag) und PR 1 | PR 1 und 026 PR 3 | Abschluss 028 |

- Jeder PR beginnt mit dem **Abgleich mit dem dann aktuellen `main`** (T001, T040, T070): Dateinamen und Schnittstellen aus 025 und 026 prüfen und Abweichungen hier und in tasks.md nachtragen.
- Gemeinsam genutzte Dateien (`src/domain/help-entries.ts`, `src/styles/*.css`, `tests/e2e/visual.spec.ts-snapshots/`) nacheinander mergen; nach jedem Merge zieht der Orchestrator die offenen 028-Zweige nach (merge, kein Force-Push).
- PR 1 darf intern gestapelt entwickelt werden (`…-us1-start` auf 026 PR 1, danach `…-us2-zuschauen` darauf), geht aber als **ein** PR auf `main`.

## Betroffene Dateien je PR und User Story (Brennpunkte genau)

### PR 1 · US1 Tafel auf dem Start, US2 Zuschauen und Übernehmen

| Datei | Änderung |
|---|---|
| `src/domain/start-board.ts` (neu) | `startBoard(board, localIds, serverNow, tz)` → `none \| single \| group` (Zeilen, Zählung); `followCount`; ruft das unveränderte `takeoverOffers` mit allen Mannschaftsschlüsseln auf (US1-S2, S7 bis S10, S18, FR-C01, C05, C06, C08, C11) |
| `src/domain/watch-share.ts` (neu) | `watchShareText(entry, ctx)`: In-Memory-Spiel per `takeoverGame({ textScorers: true })` und `buildShareText(…, now)` (US2-S5, FR-C16) |
| `src/platform/live-watch.ts` | **neu** `shareStartWatch(live)` (Referenzzähler, `acquire`/`release`) und `StartWatch.view(localIds)` mit "erst nach erstem Empfang", `offline`, `liveAt` (FR-C09, C10). **Entfernt**: `StartWatch.offers`, `StartWatch.takeover` (Festlegung 7). Bleibt: `parentGames`, `toHistory`, `watchGame`, `watchSpieltag` (025 ändert `watchGame` für das Echo; kein gemeinsamer Zeilenbereich) |
| `src/ui/components/start-head.tsx` (neu, nachgeladen) | `StartHead`: Tafel (`Tafel` mit `compact`, `foot` "Zuschauen" mit `ariaLabel` "Zuschauen: Feuerbach E2 gegen TSV Musterstadt", `label` "Läuft gerade", `line` Tickerzeile bzw. `note` "Keine Verbindung · Stand von 12:04 Uhr" mit `icon: 'no-signal'`), Sammeltafel (Marke "Live", Kopfzeile "<n> Spiele laufen", höchstens zwei Zeilen, "Zum Spieltag"), unsichtbare Platzhalter (R-S1), keine Live-Ansage (FR-C12) |
| `src/styles/start-head.css` (neu), `src/main.tsx` | Grid-Zelle `.start__head`, Platzhalter `visibility: hidden`, Sammeltafel mit eigener Container-Abfrage (Grenze wie die Tafel, Stand-Zeilen entfallen bei großer Schrift, Phasenzeile der Tafel entfällt im Start bei gestapelter Form, FR-C05, US1-S14); nur Tokens |
| `src/ui/screens/start.tsx` (**Hauptpaket**) | Wappen und "Sportvg Feuerbach" in `<div class="start__head">`; für gekoppelte Handys (`settings.live` ohne `retired`) `import('../components/start-head')` und `<head.StartHead …>` mit dem Wappen als Rückfall; sonst unverändert. Netto im Einstieg ≈ 0, Messung T015 |
| `src/ui/components/start-offers.tsx` | **Entfernt**: Knöpfe "<Mannschaft> übernehmen" samt Stand-Zeile und "letzte Meldung vor n Min", Zustand `ask`/`busy`/`localIds`-für-Angebote, `takeover`, die Rückfrage-Blatt-Markup. **Bleibt**: Karte "VON ELTERN GETICKERT" (`parentGames`, `answer`, `msg`). Holt den Empfänger über `shareStartWatch`. 025 ändert hier die Rückfrage (Namen) und merged zuerst: die Änderung geht beim Löschen in `TakeoverSheet` (Zeilen 1 und 3 der Tabelle FR-F35) auf; Konflikt beim Nachziehen wird zugunsten der Löschung gelöst |
| `src/ui/components/live-start.tsx` | `StartLive`: Unterzeile von "Spiele verfolgen" mit "· n läuft"/"· n laufen" (`followCount`, FR-C11), Empfänger über `shareStartWatch`; Reihenfolge der Knöpfe unverändert (Tabelle der Spec) |
| `src/ui/router.ts`, `src/ui/app.tsx` | Route `liveWatch` (`#/live-spieltag/tore/<Mannschaft>/<Spiel-ID>/<von>`, `von` = `start` \| `spieltag`), Einbindung per `Lazy`, ohne Navigationsleiste (R-S3) |
| `src/ui/screens/spieltag/trainer-watch.tsx` (neu, nachgeladen) | Spielseite "Zuschauen": Empfänger aus `Settings.live`, Spielseite aus 026 (`spielseite.tsx`), `spielmenue.tsx`-Einträge "Stand als Text teilen" (Unterzeile "Zwischenstand für WhatsApp") und "Spiel übernehmen" (nur nach FR-C17), Satz "Du schaust zu. Eingreifen nur über „…“." bzw. "Du schaust zu.", Pfeil "‹ Start" bzw. "‹ Spieltag", kein Menü bei beendeten Spielen, kein "Ich tickere dieses Spiel" (FR-C20a), Torliste nicht antippbar (FR-C22), Tor-Hinweise ohne Ton und Vibration (FR-C24), Übernehmen über `takeoverGame` und `putGame`, danach `navigate('/spiel/<id>', true)` |
| `src/ui/components/ticker-sheets.tsx` | nur Aufruf: `TakeoverSheet` mit den Texten der Zeilen 1 und 3 aus 025 FR-F35 (Fälle: Name, Trainer mit und ohne Name, "Ein anderes Handy", 5 Minuten Stille, beendet, Übergabezähler). Ist die Schnittstelle nach 025/026 nicht passend, wird ein dünner Aufruf in `trainer-watch.tsx` gebaut (T021, T022) |
| `src/domain/help-entries.ts` | `spiel-zuschauen` (neu), `spiel-uebernehmen`, `navigation`, `spiele-verfolgen` (nur Sätze zu US1: Unterzeile, Verweis) |
| `src/styles/app.css` | nicht mehr genutzte Regeln für die Übernehmen-Knöpfe (`.start__opt--take`, `.start__opt-warn`, `.start__opt-dot` falls nur dort genutzt) entfernen; sonst keine Änderung |
| `game.tsx`, `live-dashboard.tsx`, `live-sender.ts`, `live-receiver.ts`, `live-board.ts`, `live.tsx` | **unverändert** (`game.tsx`: Wegfall des "Live"-Tipps ist 025 F6; 028 prüft ihn erst in PR 3) |
| `tests/e2e/visual.spec.ts`, `visual.spec.ts-snapshots/` | neu `start-tafel-{hell,dunkel}` (6 Bilder), nach erstem CI-Lauf |

### PR 2 · US4 Eltern einladen und QR, US5 Eltern dürfen tickern, US6 Begriffe

| Datei | Änderung |
|---|---|
| `package.json`, `package-lock.json` | `lean-qr` 2.7.4 exakt (dependencies), `jsqr` 1.4.0 exakt (devDependencies) |
| `src/domain/qr-path.ts` (neu) | `qrPathData(size, dark, quiet)` (SVG-Pfad aus Matrix, Ruhezone 4), `integerModuleWidth(availablePt, modules, dpr)` (ganze Gerätepixel je Modul, mindestens 260 pt) (FR-C39) |
| `src/domain/kader-status.ts` (neu) | `kaderStatus(input)` Zustandsfolge R-S4, `distributedAt(at, now, tz)` (FR-C44, C45) |
| `src/platform/squad-sync.ts` | **neu** `copyView()` und `onCopies(cb)` (Empfänger `receiver` in `syncTrainer`: `r.onChange` benachrichtigt); sonst unverändert |
| `src/ui/components/qr-sheet.tsx` (neu, eigener Chunk mit `lean-qr`) | Blatt "Eltern scannen und sind dabei" (R-Q3); Adresse aus `viewerLinkUrl(live)` |
| `src/ui/components/invite-card.tsx`, `parent-switch-card.tsx` (neu) | Karte "Eltern einladen" (Satz, Hauptknopf "Link für Eltern teilen", Zweitknopf "QR-Code für die Halle" mit `import('./qr-sheet')`); Karte "Eltern dürfen tickern" mit Zeilen (ganze Zeile als Schalter, Status je Mannschaft, Knopf "Kader verteilen" unter der Zeile, Sätze unter der Karte) |
| `src/ui/screens/live.tsx` (**Brennpunkt**, 981 Zeilen) | `Overview`: Reihenfolge Hinweis "Neue Links ausgestellt", Titel, Karte "Eltern einladen", Karte "Eltern dürfen tickern", eingeklappt "Für Trainer"; `DashboardButton` für Organisator **entfällt**; `ELTERN DÜRFEN TICKERN` aus `TrainerSection` heraus (FR-C34, C43); `LeadInfo`: Karte "Eltern einladen" ohne "Eltern dürfen tickern", Knopf "Spieltag ansehen" (FR-C41); `SquadShareSheet`: Hinweis nach FR-C51 und Vorauswahl des Kaders einer Mannschaft für "Kader verteilen", ohne den Trainer-Link zu teilen (FR-C47); Wortlaut-Änderungen von US6 (Meldung nach "Titel ändern", Rückfrage "Mannschaft entfernen", Lead-Hinweis, Titel-Blatt, `DashboardButton`-Beschriftung) |
| `src/ui/screens/new-game.tsx` | nur Beschriftung des Schalters "Live aufs Dashboard" → "Live im Spieltag" (025 ändert die Rückfrage "Das andere Handy", andere Zeilen) |
| `src/ui/screens/settings.tsx`, `src/ui/components/live-others.tsx` | Hilfetext zum Namen ("im Spieltag"), Screenreader-Text "Andere Spiele, Spieltag öffnen: " (FR-C53) |
| `src/styles/invite.css` (neu), `src/main.tsx` | Karten, Kader-Status, QR (`--qr-dark`, `--qr-light` je Theme aus `ink`/`surface`, R-Q3); nur Tokens |
| `src/domain/help-entries.ts` | `eltern-qr` (neu), `eltern-zuschauen`, `eltern-tickern-aus`, `trainer-kader` (Status, "Kader verteilen", Blatt-Hinweis), `andere-spiele`, `spiele-verfolgen` (nur das Wort "Dashboard"), `spiel-laeuft-schon`, `tor-nachtragen`, `uhr-korrigieren`, `naechstes-spiel`, `vorlage-teilen`, `spiel-korrigieren`, `kopplung-beenden`, `spiel-vorabend` (Wortlaut); Suchbegriffe behalten "dashboard", "zuschauer-link" (FR-C55). Eltern-Einträge (`eltern-home`, `letzte-spiele`) ändert 026 |
| `scripts/check-contrast.ts` | keine neue Paarung nötig (`surface` auf `ink` ist vorhanden); nur prüfen |
| `tests/e2e/visual.spec.ts-snapshots/` | `live-eltern-{hell,dunkel}`, `qr-blatt-{hell,dunkel}` (12 Bilder) |
| `start.tsx`, `app.tsx`, `live-dashboard.tsx`, `game.tsx` | **unverändert** (Hauptbundle bleibt unberührt) |

### PR 3 · US3 Spieltag in der App, US6-S6

| Datei | Änderung |
|---|---|
| `src/ui/screens/spieltag/trainer-spieltag.tsx` (neu) oder Trainer-Modus in `eltern-spieltag.tsx`/`viewer-screen.tsx` (nach T070) | Spieltag aus 026 mit Kopf "‹ Start", Titel "Spieltag", Unterzeile (Datum und Anlass), ohne "Ton", "Teilen", Hilfe, ohne "Ich tickere dieses Spiel", ohne Zweitknopf "Spiel übernehmen", "Spiel nicht dabei? Selbst tickern" öffnet `/neu`, eigenes laufendes Spiel als Tafel "Du tickerst" mit "Weiter tickern" (Variante aus 027 sobald vorhanden), "Alle Tore" öffnet `liveWatch` mit `von=spieltag` (FR-C28 bis C33) |
| `src/ui/app.tsx` | `loadAppDashboard` zeigt den neuen Trainer-Spieltag (`Lazy`, Hauptbundle ± 0, Messung) |
| `src/ui/components/nav-bar.tsx` | `TAB_OF.liveDash`: `'game'` statt `'more'` (US3-S2, R-S6) |
| `src/ui/screens/live-dashboard.tsx` (**Brennpunkt**, 1009 Zeilen) | `AppDashboardScreen`, `Dashboard`, `Card` und alle nur dort genutzten Teile entfallen; Datei entfällt ganz, wenn nach 026 PR 3 keine Exporte (`GoalSound`, `DashRecent`, `DashPlan`) mehr genutzt werden; sonst nur diese Exporte behalten (T074 entscheidet per `grep`) |
| `src/domain/help-entries.ts` | `spiele-verfolgen` (Titel "Wie verfolge ich die Spiele eines Spieltags?", Spieltag in der App, Leiste, Verweis), `andere-spiele` falls noch nicht in PR 2 |
| `src/ui/screens/game.tsx`, `live-pill.tsx` | unverändert in 028; geprüft wird nur, dass 025 F6 den Tipp auf "Live" entfernt hat (US3-S13) |
| Tests | Migration der Trainer-Tests, die den App-Dashboard über `dash-*` prüfen (siehe Teststrategie) |

## Nach Merge prüfen (Annahmen über 025 und 026)

| # | Annahme | Prüfen in |
|---|---|---|
| A1 | 026 PR 1: `Tafel` hat `compact`, `foot`, `line` (`kind: 'note'` mit `icon`), `label`, `phase`; `tafelOf(snap, ctx)`; Phase entfällt bei Stapelung per CSS, in 028 nur im Start per Selektor ergänzt, falls 026 es nicht schon tut | T001 |
| A2 | 026 PR 2: `spielseite.tsx` ist eine Komponente, die Eltern- und Trainer-Daten nimmt (Props für Menü-Einträge, Satz, Pfeil, Daten); sonst zieht T021 sie in `src/ui/screens/spieltag/` heraus | T001, T021 |
| A3 | 026 PR 2: `spielmenue.tsx` nimmt `items` (Beschriftung, Unterzeile, Handler, `disabled` mit Hinweis) und ist ein Dialog mit Fokusrückgabe | T001 |
| A4 | 026 PR 2: `TakeoverSheet` aus `ticker-sheets.tsx` (025) ist mit Texten nach FR-F35 parametrierbar; Zeile 3 (Trainer) bringt 025 oder 028 | T001, T022 |
| A5 | 026 PR 2: `tests/e2e/spieltag-helpers.ts` mit `zoom200(page)` (188 × 334) und `schmal(page)` | T001 |
| A6 | 025: Kennzeichen "Live" in der Kopfzeile führt nicht mehr zum Spieltag (F6), `start-offers.tsx` mit namentlicher Rückfrage gemergt | T001, T070 |
| A7 | 026 PR 3: `viewer-screen.tsx` und Spieltag-Komponenten lassen einen Trainer-Modus zu (Props `mode`/`inApp`) | T070 |
| A8 | 027 (falls gemergt): Variante "Dein Spiel" für die eigene Tafel; sonst normale Tafel mit "Du tickerst" und "Weiter tickern" (Festlegung 12) | T070 |

**Abgleich T070 (30.11.2026, `main` bei #115):**

- A6 erfüllt: Der Spielbildschirm hat kein Kennzeichen "Live" mehr (025 F6); einziger Weg zum Spieltag ist die Zeile "andere Spiele" (`live-others.tsx`, `#/live-spieltag/dashboard`).
- A7 teilweise: `viewer-screen.tsx` hat keine Props `mode`/`inApp`; `ElternSpieltag` nimmt den Spieltag schon als fertige Ansicht (`spieltagView`). PR 3 gibt `ElternSpieltag` deshalb nur zwei Props (`kopf`, `retiredText`; `ticker` als Ausschnitt `resume`, `tick`, `selfTick`) und legt den Trainer-Modus in die neue Datei `spieltag/trainer-spieltag.tsx` (Empfänger aus `Settings.live` über `receiverFor` bzw. aus `Settings.liveView`, eigene Ticker-Wege). `viewer-screen.tsx` exportiert ihn weiter aus demselben Modul (eine Ladeliste, R-W8). `use-ticker.tsx` bleibt unberührt (027 PR 1 ändert es parallel); seine Teile für den alten Bildschirm (`line`, `action`, `takeover`, `missing`) sind danach ungenutzt und können mit 027 entfallen.
- A8: 027 ist noch nicht gemergt; die eigene Tafel ist die normale Tafel mit "Du tickerst" (Zeile) und "Weiter tickern" (Fuß).
- `live-dashboard.tsx`: außer `AppDashboardScreen` nutzte nur `ton-knopf.tsx` die Exporte (`savedGoalSound`, `saveGoalSound`); sie wandern dorthin, die Datei entfällt ganz (`GoalSound`, `DashRecent`, `DashPlan` ohne Nutzer). Mit ihr entfallen die `dash-*`-Regeln in `app.css` bis auf `dash-tick` und `dash-takeover` (noch in `use-ticker.tsx`).
- Handy mit nur gemerktem Link (US3-S8): "Alle Tore" öffnet `#/live-spieltag/tore/…/spieltag`; `trainer-watch.tsx` zeigt dafür ohne `Settings.live` die Eltern-Spielseite (ohne "…").
- Basismessung Einstieg: 55,8 KB gzip (nach #116).

## Teststrategie

### Neue Tests

| Datei | Inhalt | PR |
|---|---|---|
| `tests/unit/start-board.test.ts` | `028 US1-S2 S7 S8 S9 S10 S18`, FR-C01, C05, C06, C08, C11: keine/ein/zwei/drei Spiele, Reihenfolge, eigene und abgegebene Spiele, nicht angepfiffen/beendet/Vortag, Zeilenformat, Zählung; 100 % Branches | 1 |
| `tests/unit/live-watch.test.ts` (erweitert) | `shareStartWatch`: Referenzzähler (ein Empfänger für drei Nutzer, Stopp beim letzten), "erst nach erstem Empfang", Offline-Zustand mit `liveAt`, keine Verbindung ohne Kopplung (FR-C10) | 1 |
| `tests/unit/watch-share.test.ts` | `028 US2-S5` FR-C16: Zwischenstand-Text gleich dem eines gleichen lokalen Spiels, Torschützen wie Torliste, nichts darüber hinaus | 1 |
| `tests/component/start-head.test.tsx` | FR-C02, C12: Platzhalter ohne `id`/`data-testid`, `aria-hidden`, `inert`; Bereich "Läuft gerade"; kein Bedienelement im Bedienelement; Sammeltafel ohne Stand-Zeilen bei Container-Abfrage | 1 |
| `tests/unit/router.test.ts` | Route `liveWatch` (gültig, ungültig, `von`) | 1 |
| `tests/e2e/start-layout.ts` | Hilfen: Lage und Größe der Start-Knöpfe messen, Zustände Wappen/Tafel/Sammeltafel herstellen (Spiele per `sendAs`/`liveSnap` einspielen und beenden) | 1 |
| `tests/e2e/trainer-start.spec.ts` | `028 US1-S1` bis `US1-S18`; Kernprüfung **Positionstest** (S3, S14, SC-028-01): `getBoundingClientRect` von `btn-new-game`, `start-follow`, `start-live-quick` und die Höhe von `.start__head` in den drei Zuständen und beim Wechsel ohne Neuladen, bei Standardschrift und mit `zoom200`, Abweichung 0 pt; "ohne Scrollen sichtbar" (S15, SC-028-03) nur bei Standardschrift, bei 200 % Erreichbarkeit; Netzwerk-Wächter und keine Verbindung ohne Kopplung (S13: kein `websocket`-Ereignis); axe hell/dunkel | 1 |
| `tests/e2e/trainer-zuschauen.spec.ts` | `028 US2-S1` bis `US2-S18`, SC-028-02 (Tipp-Zählung) | 1 |
| `tests/unit/qr-path.test.ts` | FR-C39: Pfad aus Matrix (Ruhezone, Randfälle), `integerModuleWidth` (mindestens 260 pt, ganze Pixel, Faktoren 1, 2, 2,625, 3, Versionen 12 bis 14) | 2 |
| `tests/unit/kader-status.test.ts` | `028 US5-S2` bis `S8`, FR-C44, C45, C48: alle Zustände, Zeit-Texte (unter 1 Min, 59 Min, heute, gestern, früher), Offline-Zusatz, offene Änderung, unbekannte Mannschaft | 2 |
| `tests/unit/help-begriffe.test.ts` | SC-028-05, FR-C53, C55: weder `title`, `answer` noch `steps` der Trainer-Einträge aus der Liste der Spec enthalten "Dashboard" oder "Zuschauer-Link"; `keywords` behalten sie; Ausweitung auf alle Einträge erst nach dem Merge von 026 (Eltern-Einträge), damit PR 2 unabhängig mergen kann | 2 |
| `tests/e2e/qr-helpers.ts` | `decodeQr(page, locator)`: Screenshot, `jsQR` per `addScriptTag`, Dekodierung im Browser (R-Q3) | 2 |
| `tests/e2e/live-fuer-eltern.spec.ts` | `028 US4-S1` bis `US4-S14`, `028 US5-S1` bis `US5-S14`, SC-028-04, SC-028-06 (10 Sekunden), Kader-Status mit Dienst-Attrappe (Kopien über `relay`), offline mit `relay.fail`, Dekodierung gegen die geteilte Adresse | 2 |
| `tests/e2e/begriffe.spec.ts` | `028 US6-S1` bis `US6-S5`: gerenderte Trainer-Bildschirme (Live für Eltern, Neues Spiel, Einstellungen, Blätter) ohne "Dashboard" und "Zuschauer-Link" im sichtbaren Text und für Screenreader; Hilfe-Suche nach "Dashboard" | 2 |
| `tests/e2e/trainer-spieltag.spec.ts` | `028 US3-S1` bis `US3-S13`, `028 US6-S6` | 3 |

### Bestehende Tests, die brechen oder angepasst werden (nichts wird abgeschwächt oder gestrichen)

| Datei und Stelle | Grund | Ersatz | PR |
|---|---|---|---|
| `tests/e2e/startbildschirm.spec.ts` `018 US2-S1 S2 S3 S5` (Zeilen 91 bis 148), `018 US2-S4 S6 S7 S8` (151 bis 206), `018 US2-S9 US1-S3` (208 bis 233), `018 FR-001 … Übernehmen und Rückfrage … axe` (235 bis 251), `018 US1-S4 …` (Zeile 86 `start-take-` count) | "E2 übernehmen" und seine Rückfrage entfallen vom Start (FR-C07) | Die Fälle wandern auf Tafel und Menü: Reihenfolge der Knöpfe, mehrere Spiele, verstummtes Handy (kein Knopf, Warnzeile), nicht angepfiffen/beendet, ohne Netz (Wappen), Übernehmen über "Zuschauen", "…", Rückfragen, axe; Namen tragen `018 US2-Sx` **und** `028 US1-Sy`/`028 US2-Sz` | 1 |
| `tests/e2e/startbildschirm.spec.ts` Zeile 41, 47 (`start-follow-line` Text, Reihenfolge `start-take-E2`) | Unterzeile "· n läuft", Reihenfolge ohne `start-take-*` | angepasst | 1 |
| `tests/component/live-start.test.tsx` | prüft `StartLive` nur im Teilen-Teil; mit dem geteilten Empfänger neu mocken, falls nötig | angepasst | 1 |
| `tests/unit/live-board.test.ts` `018 US2` | `takeoverOffers` bleibt unverändert, Tests bleiben | keine | – |
| `tests/e2e/live-einfach-us2.spec.ts` Zeilen 104, 113 (`btn-live-dashboard` Text "Dashboard ansehen" und in der `ids`-Reihenfolge), 282 (`btn-live-dashboard` bei Lead-Handy) | Organisator ohne "Dashboard ansehen", neue Karten; Lead-Handy "Spieltag ansehen" (FR-C34, C41) | Reihenfolge `live-title`, `invite-card`, `live-parent-card`, `live-trainer-toggle`; Lead: `btn-live-dashboard` "Spieltag ansehen"; Zählung `main.page .btn--primary` bleibt 1 | 2 |
| `tests/e2e/live-us3.spec.ts` Zeilen 48 (`btn-live-dashboard` Text, nur gemerkter Link, bleibt mit "Spieltag „<Titel>“ ansehen"), 422 bis 437 (Lead-Handy "Dashboard ansehen", `nav-more` `aria-current`) | Wortlaut; ab PR 3 Reiter "Spiel" markiert | Wortlaut in PR 2, `aria-current` auf `nav-game` in PR 3 | 2, 3 |
| `tests/e2e/startbildschirm.spec.ts` Zeile 57 (`btn-live-dashboard`) | bleibt für gemerkten Link ("Spieltag ansehen") | Wortlaut | 2 |
| `tests/e2e/eltern-tickern.spec.ts` Zeilen 322 bis 351 (`openTrainerSection` vor `parent-allow-*`) | Schalter steht nicht mehr unter "Für Trainer", sondern auf der Karte (FR-C43) | ohne Aufklappen; Prüfung, dass `live-trainer` den Schalter nicht mehr enthält (US5-S14) | 2 |
| `tests/e2e/a11y.spec.ts` Zeilen 150 bis 165 (Live-Seite) | neue Karten | axe auf der Seite mit Karten, mit QR-Blatt | 2 |
| `tests/e2e/erster-start-us4.spec.ts` Zeile 222 (`live-trainer-toggle`) | Aufbau der Seite | prüfen, ggf. anpassen | 2 |
| `tests/e2e/live-einfach-us2.spec.ts` Zeilen 193, 207, 247, 284 (`not.toMatch(/Kopplung\|Zuschauer-Link/)`) | bleiben gültig | keine | – |
| `tests/unit/help-entries.test.ts` und `tests/e2e/hilfe.spec.ts`, `hilfe-eltern.spec.ts` | Einträge ändern Titel, Text, Verweise | angepasst; "Dashboard" bleibt in den Suchbegriffen (US6-S5) | 1, 2, 3 |
| `tests/e2e/spieltag-sicher-us1.spec.ts:43`, `live-einfach-us3.spec.ts:320`, `erster-start-us1.spec.ts:179`, `live-us3.spec.ts:429`, `eltern-tickern.spec.ts:401`, `live-einfach-us5.spec.ts:136,159,166,190` | prüfen den App-Dashboard der Trainer über `dash-*` und `dashboard` | auf die Kennungen des Trainer-Spieltags (`spieltag`, `tafel`, `zeile`) umgestellt; Verhalten bleibt, jede Zusicherung wandert | 3 |

### Weitere Tore

- **Netzwerk-Wächter**: gilt in jedem E2E-Test automatisch (`guardRequests`); eigene Prüfungen: Start ohne Kopplung baut keine Verbindung auf (US1-S13), QR-Blatt offline ohne Anfrage (US4-S6), `lean-qr` im Service-Worker-Cache (Test mit aktivem Service Worker und `context.setOffline(true)` nach dem ersten Laden, Muster `offline.spec.ts`).
- **axe**: Start mit Tafel (hell, dunkel), Sammeltafel, Spielseite mit Menü und Rückfrage, "Live für Eltern" mit Karten, QR-Blatt, Spieltag der App.
- **Kontrast**: keine neue Paarung; QR-Paar (`surface` auf `ink`) steht in `scripts/check-contrast.ts`.
- **Bundle-Budget**: Messung `npm run build && npm run budget` am Anfang (T001/T040/T070) und am Ende jedes PR; erwartete Veränderung der Einstiegssumme 0 KB.
- **Visuelle Referenzbilder**: nur neue (R-S7), aus dem CI-Artefakt übernommen; kein vorhandenes Bild ändert sich durch 028.
- **Sprache der Tests**: fiktive Namen Max, Ben, Tom, Leo, Maxi, Paul, Trainer "Jonas" (Kai für den Tickernden Trainer), keine echten Kindernamen.

## Überschneidungen mit anderen Specs (Brennpunkte)

| Datei | 025 | 026 | 027 | 028 |
|---|---|---|---|---|
| `src/ui/components/start-offers.tsx` | Rückfrage mit Namen (Wortlaut, FR-F35 Zeile 1) | nichts | nichts | PR 1 entfernt "<Mannschaft> übernehmen" samt Rückfrage; Karte "VON ELTERN GETICKERT" bleibt |
| `src/platform/live-watch.ts` | `watchGame` (Echo) | nichts | nichts | PR 1 `shareStartWatch`, `StartWatch.view`; entfernt `offers`/`takeover` |
| `src/domain/live-board.ts` | `applySnapshot`, Status | nur `export` | – | **unverändert** (`startBoard` liegt in eigener Datei) |
| `src/ui/screens/live-dashboard.tsx` | höchstens Props an `TakeoverSheet` | PR 2 zieht `ViewerScreen` und `useTicker` heraus | nichts | PR 3 ersetzt `AppDashboardScreen` |
| `src/ui/components/ticker-sheets.tsx` | Wortlaute FR-F35 | nichts | ersetzt Namens- und Bestätigungsblatt | nur Aufruf von `TakeoverSheet` |
| `src/ui/screens/spieltag/*` | – | neu | ändert Spielseite (freies Spiel) | PR 1 `trainer-watch.tsx`; PR 3 Trainer-Modus |
| `src/ui/screens/new-game.tsx` | Rückfrage "Das andere Handy" | – | – | PR 2: nur Schalter-Beschriftung |
| `src/ui/screens/live.tsx` | – | – | – | PR 2 allein (Umbau `Overview`, `LeadInfo`) |
| `src/ui/router.ts`, `app.tsx` | – | PR 2 Route `liveView` mit `goals` | – | PR 1 Route `liveWatch`; PR 3 Austausch von `loadAppDashboard` |
| `src/domain/help-entries.ts`, `src/styles/*.css`, `visual.spec.ts-snapshots/` | gemeinsam | gemeinsam | gemeinsam | gemeinsam, nacheinander mergen |

## Risiken

- **Hauptbundle am Limit** (59,84 von 60 KB): schon eine Konstante im Einstieg kann das Tor reißen. Gegenmaßnahme: Messung nach jeder Änderung an `start.tsx`/`app.tsx`, Auslagerung eines Einstiegsmoduls im selben PR, falls nötig (R-B1, Abstimmung mit dem Orchestrator, weil auch 025 bis 027 betroffen sind).
- **Tafel zu hoch für 216 pt**: Messung mit der echten Tafel (T002). Passt sie nicht, wächst der Kopfbereich auf gekoppelten Handys auf die Höhe des Platzhalters; Lage bleibt zwischen Zuständen gleich (Spec 018 E3), weicht aber von der heutigen ab (Festlegung 5). Meldung an den Orchestrator.
- **Reichweite des QR-Codes** deutlich unter der Annahme der Spec (25 bis 40 cm statt 1 bis 2 m): kein Fehler der Umsetzung; Gerätetest in der Halle, Hinweis an Atti.
- **Kader-Status auf Handys, die die Mannschaft nicht kennen**: sagt "Kein Kader angelegt …", obwohl ein anderes Trainer-Handy ihn teilt. Das Echo (Kopie vorhanden) hat Vorrang, daher falsch nur, solange die Kopie fehlt. Als Szenario getestet.
- **Zwei offene Rückfragen-Wortlaute** (028 US2-S6 gegen 025 Zeile 1): Umsetzung folgt 025 (siehe unten).
- **Gemeinsame Dateien**: `help-entries.ts` und Referenzbilder erzwingen Reihenfolge der Merges; Hilfe-Einträge, die mehrere PRs berühren, ändert jeder PR nur in "seinen" Sätzen.
- **Test-Dekodierer** `jsqr` ist seit 2019 unverändert: nur Testcode, bei Ausfall ersetzbar (`zxing-wasm`); kein Einfluss auf die App.

## Nötige Spec-Änderungen (nur gemeldet, `spec.md` bleibt unverändert)

1. **Rückfragen-Wortlaut** (US2-S4, S6, Festlegung 8): 028 nennt für die Rückfrage "Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr."; 025 FR-F35 schreibt für Zeile 3 die Rückfrage "wie Zeile 1" vor ("… Paul erfasst nur noch für sich."). Spec sagt "bei Abweichung gilt 025". Vorschlag: US2-S6 und Festlegung 8 auf den Wortlaut von 025 Zeile 1 ändern oder 025 Zeile 3 anpassen.
2. **"Neues Spiel" ohne Scrollen bei 200 %** (US1-S14 letzter Teil, SC-028-03 zweiter Satz): bei der einzig möglichen Nachstellung (Zoom 188 × 334) schon heute nicht erfüllt (Unterkante 370 pt bei 334 pt Höhe), mit der gestapelten Tafel erst recht nicht. Vorschlag: "bei 200 % ist die Lage der Knöpfe in allen Zuständen gleich und 'Neues Spiel' ist durch Scrollen erreichbar; ohne Scrollen sichtbar bei Standardschrift".
3. **Reichweite des QR-Codes** (Annahmen, "1 bis 2 m"): auf "etwa 30 bis 50 cm, Gerätetest bestätigt" ändern.
4. **PR-Schnitt** (Annahmen): drei statt zwei PRs (siehe oben), falls der Orchestrator dem Vorschlag folgt.
5. **Länge des Links** (Ausgangslage, "350 bis 450 Zeichen"): gemessen 325 bis 413; rein informativ.
6. Hinweis ohne Änderungsbedarf: Der Start-Knopf "Neues Spiel" ist heute 56 pt hoch (unter dem Konzeptwert 64 pt); er gehört zu Spec 018 und bleibt (FR-C56 betrifft nur neue Bedienelemente).

## Stand PR 2 (US4, US5, US6 ohne US6-S6)

Umsetzung der Aufgaben T040 bis T060 auf dem Stand `main` mit den Specs 025 bis 028 aus dem Planungszweig. Abgleich und Abweichungen:

- **Einstieg**: Einstiegssumme 61 272 Byte vorher, 61 271 Byte nachher (Budget 61 440). Neue nachgeladene Module importieren nichts aus dem Einstieg, das neue Exporte erzwänge (`useMemo`, `useLayoutEffect`, `squadOfTeam`, `live-board` bleiben draußen; `kader-status.ts` formatiert Tag und Uhrzeit selbst). Chunk `qr-sheet` (mit `lean-qr`): 8,9 KB roh, 4,6 KB gzip.
- **`squad-sync.ts`**: nur lesend ergänzt (`copyView`, `onCopies`, `kaderLocal`); `syncTrainer` meldet Änderungen des Empfängers über `onCopies`. Das Senden bleibt unverändert, `relay/` unverändert.
- **"Kader verteilen"**: öffnet das Blatt "Kader mit den Trainern teilen?" mit dem Kader der Mannschaft vorangekreuzt. Der Bestätigungsknopf heißt dort "Kader verteilen" (statt "Teilen"), "Ohne Kader teilen" entfällt; der Trainer-Link wird nicht geteilt. Die Spec nennt den Wortlaut nicht.
- **Reihenfolge**: Der Hinweis "Neue Links ausgestellt" steht jetzt über dem Titel (FR-C34); bisher stand er darunter.
- **Hilfe**: `eltern-tickern-aus` nennt weiter "Spiel übernehmen" als Weg, ein Spiel zurückzuholen; der neue Weg über "Zuschauen" kommt mit PR 1 (`spiel-uebernehmen`, `spiel-zuschauen`) und PR 3 (`spiele-verfolgen`, Titel).
- **QR-Darstellung**: `integerModuleWidth` rundet nie über den Platz hinaus, außer um 260 pt zu erreichen; bei schmalem Fenster (200 %) hat der Code weniger als 260 pt, bleibt aber quadratisch und unbeschnitten.

## Stand PR 1 (US1, US2)

Umsetzung der Aufgaben T001 bis T026 auf dem Stand `main` nach 026 PR 1 und 2 (#107, #110), 025 PR 1 (#108) und 028 PR 2 (#109).

### Abgleich mit `main` (T001, Tabelle "Nach Merge prüfen")

| # | Annahme | Ergebnis |
|---|---|---|
| A1 | `Tafel` mit `compact`, `foot`, `line`, `label`, `phase`; `tafelOf` | stimmt. Neu ergänzt (klein): Eigenschaft `ghost` (Platzhalter ohne Kennungen, Name und Fokus) und `export` von `NoSignal`. Die Phasenzeile entfällt bei Stapelung nur im Start (`start-head.css`, Container-Abfrage); 026 tut es nicht |
| A2 | `spielseite.tsx` als Komponente mit Props | teilweise: Daten und Empfänger kommen per Props, aber Pfeil "‹ Spieltag", Menütitel "Spiel" und der Satz "Tore kommen von selbst." waren fest. Erweitert um `watch?: WatchMode` (Pfeil, Menütitel, Satz) und den Typ `SpielTicker` statt `ReturnType<typeof useTicker>`; die Eltern-Fassung bleibt unverändert |
| A3 | `spielmenue.tsx` mit `items`, Dialog mit Fokusrückgabe | `items` stimmt. Der Fokus fehlte (kein Fokus ins Blatt, keine Rückgabe), der Titel war fest "Spiel", `detail` nur Text. Neu: `title`, `detail` als `ComponentChildren`, Fokus ins Blatt und zurück zum Knopf "Spielmenü" (`dialog-focus.ts`, `Sheet` mit `dialogRef` und `tall`), "Schließen" im Menü 64 pt hoch |
| A4 | `TakeoverSheet` mit Wortlaut nach FR-F35 Zeile 1 und 3 | nein: `TakeoverSheet` trägt Zeile 2 (Eltern). Die Rückfrage der Trainer ist `TakeoverAsk` in `trainer-watch.tsx` (Wortlaut der bisherigen Start-Rückfrage, Zeile 1); die Beschreibung im Menü (Zeile 3) ist `watchDescription` in `takeover-text.ts` |
| A5 | `spieltag-helpers.ts` mit `zoom200` und `schmal` | stimmt (`zoom200` ist 188 × 333) |
| A6 | 025 F6 (Kennzeichen "Live") und namentliche Rückfrage am Start | Rückfrage gemergt und in `trainer-watch.tsx` aufgegangen; F6 prüft PR 3 |

Weitere Befunde: Auch `tests/e2e/stille-tore-us6.spec.ts` (vier Tests) nutzte `start-take-*` und ist auf Tafel, Menü und Rückfrage umgestellt (die Tabelle "Bestehende Tests" nannte nur `startbildschirm.spec.ts`). Der Start ist bei 200 % schon heute zu breit (Kopfzeile "TORTICKER" 196 pt bei 188 pt Breite); `base.css` setzt die Mindestgröße der Schrift der Kopfzeile von 40 px auf 28 px (nur unter etwa 200 pt Breite wirksam), sonst gilt FR-C57 nicht.

### Höhe des Kopfbereichs (T002, research.md R-S1)

Gemessen mit der echten Tafel, Chromium, 375 pt Breite: normale Kompakt-Tafel 182 pt, Platzhalter-Fall (Name "FV Zuffenhausen II" zweizeilig, Stand "10:9", zweizeilige Warnzeile) zunächst 236 pt, nach dichterem Aufbau im Start (`start-head.css`: Innenabstand 4/8/8, Warnzeile 14/20, Mannschaftsnamen 15/20, Marke ohne Innenabstand) **208 pt**, Sammeltafel mit zwei zweizeiligen Zeilen 188 pt. Der Knopf bleibt 64 pt hoch. Der Kopfbereich ist damit 208 pt hoch (16 pt Abstand oben und unten, zusammen 240 pt von der Kopfzeile bis "Neues Spiel"). **Abweichung von Festlegung 5:** Auf **gekoppelten** Handys ist der Bereich in jedem Zustand 24 pt höher als heute (240 statt 216 pt), weil der Platzhalter die höchste mögliche Tafel hält; Handys ohne Kopplung behalten 216 pt. Eine höchste Tafel von höchstens 184 pt (216 pt abzüglich der Abstände) ist mit dem 64 pt hohen Knopf und zwei Textzeilen nicht erreichbar. Auf dem iPhone SE steht die Unterkante von "Eltern live zuschauen lassen" bei etwa 540 pt (Seite 667 pt): alles ohne Scrollen sichtbar. Bei 200 % wird der Bereich 340 pt hoch (nur durch Scrollen erreichbar, wie schon heute "Neues Spiel").

### Weitere Abweichungen und Entscheidungen

- **"Spiele verfolgen" bei 200 %** (SC-028-01): Der Zusatz "· n läuft" ließ die Unterzeile bei 188 pt Breite umbrechen und schob die Knöpfe darunter. Der Platz des breitesten Zusatzes (" · 6 laufen") ist deshalb auf gekoppelten Handys immer reserviert (`.start__run`, `data-reserve`), der sichtbare Zusatz liegt darüber.
- **Rückfragen-Wortlaut** (Nötige Spec-Änderung 1): Umgesetzt ist 025 Zeile 1 ("… Paul erfasst nur noch für sich."), wie Festlegung 8 bei Abweichung vorschreibt; die Beschreibung im Menü folgt 028 US2-S4.
- **US1-S5, Zeile ohne Namen:** Ohne Namen und ohne Trainer-Kennzeichen steht nur der Teil nach "·" ("gerade aktualisiert"), wie in Spec 026 US1-S13 und FR-C04; US1-S5 ("Zeile entfällt") ist insoweit überholt.
- **Pfeil der Spielseite:** "‹ Start" bzw. "‹ Spieltag" ersetzt die Seite im Verlauf durch das Ziel (`navigate(…, true)`), statt `history.back()` zu nutzen; die Zurück-Taste führt an dieselbe Stelle wie der Pfeil.
- **Teilen-Text:** Die Kopfzeile trägt den Namen der Mannschaft aus "Meine Mannschaften" ("Sportvg Feuerbach E2"), wie bei einem eigenen Spiel.
- **Einstieg:** Einstiegssumme 59 771 Byte vorher, 60 375 Byte nachher (Budget 61 440). `hooks` liegt seitdem in einem eigenen Einstiegs-Chunk (1,2 KB), weil die neuen nachgeladenen Module ihn mit dem Einstieg teilen. Der Dialog-Fokus (`dialog-focus.ts`) ist nachgeladen; `Sheet` hat nur zwei optionale Eigenschaften.
- **Referenzbilder:** `visual.spec.ts` hat `start-tafel-{hell,dunkel}`; die Bilder (6) kommen nach dem ersten CI-Lauf aus dem Artefakt.
