# Implementation Plan: Tickern einfach (Spec 027, Welle 2 "Redesign Spieltag")

**Branch**: `027-tickern-einfach` (Arbeitszweige je PR siehe "PR-Schnitt") | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md) | **Mockup**: https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3, Reiter "Papa tickert")

**Input**: `spec.md`, `docs/redesign-spieltag/konzept.md`, `orchestrierung.md` (Abschnitte 3, 4, 7), `r1-quer-review.md`, Specs 025 und 026 (nur Begriffe und Abhängigkeiten), Code am Stand `464c057`.

## Summary

Ein Elternteil tickert in drei Tipps: Ticker-Knopf auf dem Spieltag, Spielseite mit "Ich tickere dieses Spiel", ein Blatt mit Vorname und "Los geht’s". Auf dem Spielbildschirm der Eltern steht der Zurück-Pfeil "‹ Spieltag"; auf dem Spieltag steht "Dein Spiel" ganz oben. Der Torschütze und die Vorlage kommen in zwei Schritten aus einem Raster mit drei Spalten und 64-pt-Knöpfen, das mit 12 Namen auf 375 × 667 pt passt (Prototyp, R-T1).

Technisch bleibt es bei der Mechanik aus Spec 024 (Sender, Eltern-Paket, Kader-Kopie, Übernahme). **Keine Änderung an `relay/` oder am Nachrichtenformat, keine neue Laufzeit-Abhängigkeit.** Neu sind: zwei kleine Domain-Module (`free-game.ts`, `own-games.ts`), ein optionales Feld `Goal.assistText` (Vorlage als Freitext, weil Eltern-Tore ohne Kader-Kennungen gespeichert werden, R-T2), das Tickern-Blatt, das Eltern-Raster und die Rahmen des Eltern-Spielbildschirms (Kopf 64 pt, keine reservierte Navigationsleiste, flache Tor-Leiste bei offenem Feld).

**Reihenfolge im Programm**: 027 wird erst umgesetzt, wenn alle PRs von 025 und 026 gemerged sind (`orchestrierung.md` Abschnitt 3). Dieser Plan ist gegen die **Specs** 025 und 026 geschrieben; alles, was von deren Umsetzung abhängt, steht unter "Annahmen" und ist als **nach Merge von 025/026 prüfen** markiert. **Erste Aufgabe jedes 027-PRs ist der Abgleich mit dem dann aktuellen `main`** (T001, T101, T201).

## Technical Context

**Language/Version**: TypeScript 6, Preact 11 (wie `specs/001-spiel-erfassen/plan.md`)

**Primary Dependencies**: keine neuen (Constitution VI; `research.md` R-T8)

**Storage**: IndexedDB (`games`, `settings`); neu nur das optionale Feld `Goal.assistText` (additiv, keine Migration)

**Testing**: Vitest (`src/domain/**` 100 % Branch-Coverage), Playwright in den Profilen `iphone`, `iphone-se` (WebKit), `android` (Chromium); lokal Chromium mit `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`

**Target Platform**: iPhone ab iOS 17 (Maßstab iPhone SE, 375 × 667 pt, Home-Bildschirm-Fassung), aktuelle Android-Geräte

**Project Type**: PWA (statische Seite plus Vermittlungsdienst; der Dienst bleibt unberührt)

**Performance Goals**: Hauptbundle < 60 KB gzip. **Stand gemessen am 29.11.2026 (`npm run build && npm run budget`): 59,8 KB, also nur etwa 0,2 KB Luft** (`index` 52,6 KB, übrige Einstiegsteile 7,2 KB). Folge: alles Neue liegt in nachgeladenen Teilen (der Teil `spieltag/viewer-screen` für Blatt, freie Spielseite und "Dein Spiel"; der `goal-editor`-Teil für das Raster); in das Hauptbundle gehen nur wenige Zeilen (R-T7). 025 und 026 verbrauchen Luft vor uns; jeder PR misst neu.

**Constraints**: Erfassung nie vom Netz abhängig (nur der Start braucht Netz, FR-T41); keine Farbwerte außerhalb `tokens.css`; alle Bedienelemente der neuen und geänderten Bildschirme ≥ 64 pt (FR-T44); Test nie überspringen oder abschwächen

**Scale/Scope**: 6 User Stories in 3 PRs; etwa 5 neue und 14 geänderte Quelldateien, 5 neue E2E-Dateien, 3 neue Unit-Dateien

## Annahmen über die Umsetzung von 025 und 026 (nach Merge von 025/026 prüfen)

Der Plan nennt Namen, die erst nach den Plänen und Umsetzungen von 025/026 feststehen. Jede Zeile wird in T001 gegen `main` geprüft und hier nachgeführt.

| Nr | Annahme | Quelle in den Specs | Wenn anders |
|---|---|---|---|
| A1 | Die gemeinsame **Tafel** steht fest (026 `data-model.md`, abgeglichen am 29.11.2026): `src/domain/tafel.ts` (`tafelOf(snap, ctx)`, `TafelData`, `TafelMark`) und `src/ui/components/tafel.tsx` (`Tafel` mit `framed`, `mark={{ kind: 'custom', text }}`, `foot` als `primary`/`secondary`, `line` als `ticker` oder `note`, `compact`). 027 nutzt sie für "Dein Spiel" (`framed`, Marke "Du tickerst", Fuß "Weiter tickern") und für die Kennzeichnung der freien Spielseite | 026 FR-W06 bis W11, `data-model.md` | Namen und Props nach dem Merge von 026 PR 1/PR 2 prüfen und hier nachführen |
| A2 | Die **Spielseite "Alle Tore"** ist `src/ui/screens/spieltag/spielseite.tsx` (026 PR 2) mit Route `#/live/<Daten>/tore/<Mannschaft>/<Spiel-ID>` (`router.ts`, Route `liveView` mit `goals`), eingehängt in `spieltag/viewer-screen.tsx` im nachgeladenen Teil. **026 öffnet sie nur für Spiele mit Stand** (FR-W17, US2-S9: "Gleich"-Zeile eines nicht angelegten Planspiels ist kein Knopf). 027 braucht sie auch für ein **Planspiel ohne angelegtes Spiel** (FR-T06, US1-S3) | 026 `plan.md` PR 2, R-W5 | 027 PR 1 erweitert die Auflösung: Kennung zuerst als `BoardEntry`, sonst als `PlanEntry` derselben Mannschaft (`startPlanned` vergibt später `id: e.id`); Tafel dann mit `mark: begins` ohne Stand. Dem Orchestrator melden (Analyse A-04) |
| A3 | Der **Ticker-Knopf** ist `tick(row)` in `src/ui/screens/spieltag/use-ticker.tsx` (026 PR 2, Testkennung `tick-<plan-id>`), Platz `selbst-tickern`; beide rufen bei 026 den Ablauf aus Spec 024 (Namensblatt, Bestätigungsblatt). `use-ticker.tsx` bietet außerdem `resume(game)`, `menu(game)`, `missing` mit `GameRef` | 026 FR-W21, US3-S8, `plan.md` PR 2 | 027 stellt `tick(row)` auf "Spielseite öffnen" um (US1-S3); `live-dashboard.tsx` bleibt der Trainer-Bildschirm und wird von 027 **nicht** angefasst |
| A4 | `useTicker` und `TickerSheet` sind mit 026 PR 2 aus `live-dashboard.tsx` nach `spieltag/use-ticker.tsx` gezogen; was dort für den Start bleibt (`needName`, `once`, `isOwn`, `mineLost`, `startPlanned`, `busyWith`), bündelt 027 im neuen Hook `src/ui/screens/spieltag/use-ticker-start.ts` (R-T10) und entfernt aus `use-ticker.tsx` die Pfade zu `NameSheet`/`ConfirmSheet` | 026 `plan.md` PR 2 | Reste in den Hook ziehen; nichts doppeln; `useTicker`-Änderungen von 025 (Wortlaute) übernehmen |
| A5 | Die **Statuszeile** (025 FR-F19) ersetzt `parent-as` in `game.tsx`, ist höchstens 64 pt hoch (Statuszeile nach 025 FR-F19 jetzt ≤ 64 pt, vorher 56; die Höhenrechnung verliert bis zu 8 pt, auf dem SE ist die Statuszeile bei geringer Höhe einzeilig, 025 FR-F27) und steht unter der Kopfzeile; das **Meldeband** (025 FR-F22) bleibt 10 Sekunden stehen | 025 FR-F19, FR-F22 | Höhenrechnung (R-T1) mit der echten Höhe wiederholen |
| A6 | Das **Rückgängig-Fenster** des Meldebands zählt bei 025 ab dem Tor, nicht ab dem Schließen des Felds (heute `UNDO_MS` ab Tor, `game.tsx` Zeile 378) | 025 FR-F22, 027 FR-T18 | siehe R-T6 und Analyse A-05 |
| A7 | Das **Spielmenü "…"** mit "Spiel übernehmen" und seine Rückfrage (`TakeoverSheet`) stehen mit 026/025 fertig; 027 entfernt nur "Übernehmen" aus `BusySheet` | 026 FR-W34, 025 FR-F35 | `TakeoverSheet` nicht anfassen |
| A8 | Hilfe-Einträge `eltern-tickern`, `wer-tickert`, `eltern-dashboard` sind von 025 und 026 schon geändert; 027 **ergänzt** | 025/026 Abschnitt "Hilfe" | Text aus `main` übernehmen, nicht aus `spec.md` kopieren |
| A9 | E2E-Hilfen aus 024 (`trainer()`, `tick()`, `settle()`, `latestState()` in `tests/e2e/eltern-tickern.spec.ts`) sind von 025/026 evtl. in eine gemeinsame Datei gezogen; ein Hilfsprogramm für "große Schrift" gibt es heute nicht | 025/026 Teststrategie | T002 verwendet vorhandene Hilfen weiter, sonst `tests/e2e/tickern-helpers.ts` |

### Abgleich mit `main` (T001, 30.11.2026, Stand `dc7cca8` nach 025 PR 1/PR 2 und 026)

| Nr | Ergebnis |
|---|---|
| A1 | stimmt: `src/domain/tafel.ts` (`tafelOf`, `beginsText`), `src/ui/components/tafel.tsx` mit `framed`, `compact`, `mark` `{ kind: 'custom' }`, `foot`, `line` |
| A2 | **erfüllt durch 026**: `spielRef` (`src/domain/spieltag.ts`) löst `…/tore/<Mannschaft>/<id>` zuerst als Spiel, sonst als Planspiel auf (`kind: 'plan'`), `spielseite.tsx` zeigt dafür Tafel mit `begins` und "–:–". 027 PR 1 ergänzt nur Block und Hauptknopf; die Marke nach dem Anstoß lautet auf der freien Spielseite "Begann 12:30" (`freeMark`), die Gleich-Zeile bleibt bei "Anstoß vor <n> Min" (026 FR-W14) |
| A3 | stimmt: `tick(row)` in `spieltag/use-ticker.tsx`, Testkennung `tick-<plan-id>`; `tick(row, open)` öffnet jetzt die Spielseite über den Öffner des Spieltags (Bildschirmposition, Zurück-Geste). `missing` ist nur noch der Fehler der Trainer-Übernahme |
| A4 | Hook als `spieltag/use-ticker-start.tsx` (JSX für das Blatt, daher `.tsx`); `needName`, `NameSheet`, `ConfirmSheet`, `BusySheet` entfallen; `once` bleibt in `use-ticker.tsx` für das Übernehmen |
| A5, A6 | für PR 1 ohne Belang (Statuszeile `ticker-status-line1/2` vorhanden; PR 2/PR 3 prüfen) |
| A7 | stimmt; zusätzlich bekommt `TakeoverSheet` ein optionales Namensfeld (`askName`, 027 US6-S3, FR-T43: Rückfrage fragt den Vornamen mit ab). `BusySheet` entfällt ganz, den Fall "tickert bereits" zeigt das Tickern-Blatt |
| A8 | stimmt; `eltern-tickern`, `wer-tickert`, `spiel-aus-plan` ergänzt (Quellen 027 US1, US2, US5, US6) |
| A9 | `trainer()`, `tick()` lagen in `eltern-tickern.spec.ts`, `tickAs()` in `stille-tore-helpers.ts`; `latestState`, `settle` jetzt aus `tests/e2e/tickern-helpers.ts`; `zoom200`, `iphoneSe`, `inView` aus `spieltag-helpers.ts` (026) |

Budget zu Beginn: 59,8 KB (61 2xx Byte) von 60 KB; nach PR 1: 59,9 KB (61 296 Byte, 144 Byte Luft), nach Merge von PR #116 55,7 KB; alles Neue nachgeladen (R-T7).

### Abgleich PR 2 (T101, 30.11.2026, Zweig auf 028 PR 3 `claude/redesign-028-us3-spieltag`)

| Annahme | Ergebnis |
|---|---|
| A1 | stimmt; "Dein Spiel" nutzt `Tafel` mit `framed`, `mark` custom "Du tickerst", `foot` primary, `compact`, `line` note für FR-T33 |
| A5 | stimmt: Statuszeile `ticker-status` unter der Kopfzeile; der Kopf der Eltern ist jetzt 64 pt, die Navigationsleiste nicht reserviert (`body:has(.game--parent)`) |
| Spieltag | `eltern-spieltag.tsx` ist mit 028 PR 3 der gemeinsame Aufbau für Eltern (`viewer-screen`) und Trainer (`trainer-spieltag.tsx`, Props `kopf`, `retiredText`); "Dein Spiel" steht deshalb in beiden (028 Festlegung 12 sieht das vor). `spieltagView` bekommt `mine` (Kennungen aus "Dein Spiel"), die unter "Jetzt"/"Gleich" fehlen, auch als Planspiel derselben Kennung; mit ihnen ist der Spieltag nicht "leer". Der einmalige Hinweis bleibt an eine Tafel unter "Jetzt" gebunden (er nennt "Alle Tore") |
| Eigene Spiele | `ownGames(games, sends, board, ctx)`: `sends` liefert das Kürzel der Mannschaft (`sendingTeamFor` mit Trainer-Kopplung bzw. Eltern-Paket desselben Topics), `ctx` mit `me`, `now`, `serverNow`, `plannedAt`; Vortags-Spiele ohne Schlusspfiff zählen als beendet. Vor dem Anpfiff steht "Beginnt 12:30" an der Stelle der Phase, die Marke bleibt "Du tickerst" (US4-S5) |
| `parent-back`, `Zum Spieltag` | Testkennung `parent-back` bleibt für den Pfeil; "Zum Spieltag" nur noch `parent-back-end` und Bänder (025) |
| Wackler `ticker-start-saved` | Ursache: der Spieltag schrieb beim Öffnen den Link mit `getSettings`/`putSettings`; ein dazwischen gemerkter Vorname ging verloren. Jetzt `updateSettings` in einer Transaktion |

Budget PR 2: vorher 55,8 KB, nachher 56,0 KB; nach dem Merge von `main` (#118, #119) 56,2 KB.

### Abgleich PR 3 (T201, 30.11.2026, Zweig auf 027 PR 2 `claude/redesign-027-us4-dein-spiel`)

| Annahme | Befund |
|---|---|
| A5 | stimmt: Statuszeile `ticker-status` unter dem 64-pt-Kopf, auf dem SE einzeilig (33 pt); Navigationsleiste nicht reserviert |
| A6 | stimmt: Fenster ab dem Tor (`UNDO_MS`, jetzt in `goal-steps.ts`); Eltern-Ausnahme `undoAfterClose` umgesetzt |
| `game.tsx` | Zeilen verschoben: `adjust` (Vorlage für Eltern an), `flat` neben `docked`, Effekt nach `pickerExpired`, `goal-zone--flat`, Prop `parent` an `GoalEditor` |
| Testdaten | "Nr. 1" usw. aus dem Independent Test liest "Liste einfügen" als Rückennummer; die Tests nehmen fiktive Vornamen mit Kürzel ("Max K.") |
| Hilfe | eigener Eltern-Eintrag `torschuetze-eltern` ("Wie trage ich als Elternteil den Torschützen ein?", Quelle `027 US3`) statt Ergänzung von `torschuetze`/`vorlage`: beide wären über 600 Zeichen gekommen, und die Eltern-Hilfe zeigt nur Einträge mit `parents` |

Budget PR 3: vorher 56,2 KB (Luft 3,8 KB, kein Rückfall T202), nachher 56,5 KB.

**G1 (30.11.2026)**: 12 Namen bestätigt im Profil `iphone-se` (WebKit, CI `61c7a6b`), ohne Sparmaßnahmen; FR-T25, US3-S2 und SC-027-04 bleiben bei 12. Messwerte in `research.md` R-T1.

## Constitution Check

| Prinzip | Prüfung | Status |
|---|---|---|
| I. Spielfeldrand zuerst | Tor bleibt ein Tipp, Torschütze und Vorlage optional und nachträglich (Countdown 8 s und 5 s, "Weiß nicht" gleichwertig). Tor-Knöpfe bleiben bei offenem Feld tippbar (flache 64-pt-Leiste, FR-T24, Spec 021 FR-W11). Alle neuen Bedienelemente ≥ 64 pt, "Rückgängig" 64 × 64 pt, keine Gesten als einziger Weg. Start in 3 Tipps (SC-027-01) | erfüllt |
| II. Offline-first und lokal | Erfassung lokal; nur der **Start** braucht Netz (Spec 024, Randfall), das Blatt sperrt "Los geht’s" ohne Netz und lässt eine laufende Erfassung nie los (FR-T41). Kein neuer Datenfluss, kein neuer Dienstkontakt; Spielseite und Blatt nutzen den Empfänger, den die Eltern-Ansicht ohnehin hat. "Dein Spiel" liest nur die lokale Datenbank | erfüllt |
| III. Datensparsamkeit | Kadernamen nur im Raster und als gewählte Torschützen bzw. Vorlagen in der Torliste (FR-T29); Blatt, freie Spielseite und "Dein Spiel" zeigen nur die Anzahl. `Goal.assistText` ist ein Vorname bzw. Kürzel aus der Kader-Kopie (wie der Torschütze schon heute, Spec 024 R-E5), höchstens 30 Zeichen; Kader-Kopien bleiben nur im Speicher. Keine Echtnamen in Tests (Max, Ben, Tom, Leo, Maxi, Paul) | erfüllt |
| IV. Spec-/Test-first | Je User Story zuerst E2E mit Szenario-ID (`027 US<n>-S<m>`), Unit-Tests für alle Domain-Änderungen (100 % Branch-Coverage), dann Umsetzung. Abdeckungstabelle in `tasks.md`. Bestehende 024-Tests werden **angepasst, nie abgeschwächt**; entfallene Szenarien (Namensblatt, "Name ändern") sind durch Spec 027 FR-T07 entfallen und durch 027-Szenarien ersetzt | erfüllt |
| V. Zeit ist Berechnung | unverändert; Countdown und Rückgängig-Fenster rechnen aus Zeitstempeln (`until`), kein Zähler | erfüllt |
| VI. Einfachheit | Wiederverwendung von Sheet-Mustern, `ScorerPicker`-Testkennungen, `startPlanned`, `watchGame`, `buildSnapshot` für "Dein Spiel"; keine neue Abhängigkeit; Raster als eigene kleine Komponente statt weiterer Zweige in `ScorerPicker` (R-T3) | erfüllt |
| VII. Vereinsdesign | nur Tokens aus `design/` (`rot-tief`/`on-rot` Hauptknopf, `rot-hell`, `ink`, `surface`, `surface-alt`, `card`, `line`). Keine neuen Farbpaare, die Kontrastmatrix bleibt unverändert (sonst `scripts/check-contrast.ts` ergänzen). Zurück-Pfeil als einfarbiges Linien-Icon. Abweichung "Tor-Knöpfe bei offenem Feld als flache Leiste" ist in der Spec begründet; Eintrag in `design/README.md` (Zeile "Torschützen-Auswahl") in PR3 | erfüllt, mit Eintrag in `design/README.md` |
| VIII. Kostenfrei | keine neuen Zeilen, kein Dienstkontakt | erfüllt |
| IX. Hilfe | je User Story ein Hilfe-Eintrag **im selben PR** (siehe Abschnitt "Hilfe je PR" in `tasks.md`); Quellen `027 US1` bis `027 US6` | erfüllt |
| Technische Rahmenbedingungen | iPhone SE als Maßstab: Prototyp belegt 12 Namen nur mit freier Navigationsleiste (R-T1). iOS-Grenzen: keine Vibration, Wake Lock wie bisher, "große Schrift" auf iOS wirkt nicht über px-Schriften, die Prüfung nutzt ein Test-Hilfsprogramm (R-T9) | erfüllt |

## Stopp-Gründe (`orchestrierung.md` Abschnitt 7)

| Grund | Prüfung | Ergebnis |
|---|---|---|
| Änderung an `relay/` oder am Nachrichtenformat, die einen Worker-Deploy braucht | Vorlage geht über das bestehende optionale Feld `assist` (Name) des Live-Stands; Eltern-Spiele senden schon Torschützen als Namen. Doppelstart-Erkennung (R-T5) nutzt nur vorhandene Felder (`by`, `tr`, `at`). Kein neues Feld, kein Worker-Deploy | **keine** |
| Änderung der Constitution | nein (Prinzipien I bis IX erfüllt, Eintrag nur in `design/README.md`) | **keine** |
| Abweichung von einer Entscheidung in `konzept.md` | nein. Die drei Abweichungen vom Mockup (Tor-Knöpfe sichtbar, "Eigentor Gegner" bleibt, Vorlage immer an) stehen als Festlegungen 6, 7, 9 in der Spec, mit Begründung aus Spec 021 | **keine** |
| Neue Laufzeit-Abhängigkeit | nein | **keine** |
| Risiko für gespeicherte Daten (Migration, Löschen) | `Goal.assistText` ist additiv und optional; ältere Sicherungen bleiben gültig, `export.ts` prüft das Feld nur, wenn vorhanden. Doppelstart-Verlierer löscht nur das **eigene, eben angelegte Spiel ohne Tore**, ohne Grabstein an den Dienst (R-T5). Kein Löschen fremder Daten | **keine** (Hinweis: R-T5 beachten) |
| Aufgabe scheitert auch nach Eskalation | offen bis zur Umsetzung | offen |

Rückfallwege, falls sich bei der Umsetzung eine Machbarkeitsannahme als falsch erweist (kein Stopp, aber Spec-Änderung durch den Orchestrator): 12 statt 9 Namen (R-T1), Doppelstart nur als Vorabprüfung (R-T5).

## Brennpunkt `src/ui/screens/game.tsx` (1633 Zeilen)

Der Spielbildschirm ist die Datei mit dem größten Konfliktrisiko (025: Statuszeile, Band, Kopfzeile; 027: Kopfzeile, Tor-Zone, Feld). Zeilenangaben beziehen sich auf `main` vor 025 und verschieben sich; T201 und T101 führen sie nach.

### Was sich in `game.tsx` ändert

| Stelle (Zeile heute) | Änderung | Story | Umfang |
|---|---|---|---|
| 188 bis 190 `adjust` | Für Eltern `assists: true` statt `false` (Vorlage immer an, FR-T22); `subs: false` bleibt | US3 | 1 Zeile |
| 211 `save` mit `kaderAsText` | keine Änderung im Code; `kaderAsText` (in `live-parent.ts`) wandelt künftig auch die Vorlage-Kennung in `assistText` | US3 | Domain |
| 366 bis 387 `onGoal` | **keine Logikänderung**: Feld öffnet wie heute nur nach Feuerbach-Tor mit Kader (FR-T13, FR-T23); ein Tor-Tipp bei offenem Feld ersetzt `edit` (FR-T24, US3-S8) | US3 | nur Tests |
| 474 bis 480 `pickerOpen`/`docked` | neues Flag `flat = docked && !!parentPath` (steuert die flache Tor-Leiste); Effekt: schließt das Feld, beginnt das Rückgängig-Fenster neu (FR-T18, R-T6), nur für Eltern | US3 | etwa 10 Zeilen, Hilfsfunktion `undoAfterClose` in `goal-steps.ts` |
| 484 bis 499 `editorFor` | Prop `parent={!!parentPath}` an `GoalEditor` | US3 | 1 Zeile |
| 683 bis 686 `<main class=…>` | zusätzlich `game--parent` bei `parentPath` (gibt die Navigationsleisten-Höhe frei, Kopf 64 pt) | US4 | 1 Zeile |
| 695 bis 735 Kopfzeile | Eltern: `BackToDay` (Zurück-Pfeil "‹ Spieltag", 64 × 64 pt, links) statt `parent-back` rechts; Menü-Knopf "Weitere Aktionen" für Eltern 64 × 64 pt; `LivePill` bleibt Trainer-Sache | US4 | etwa 15 Zeilen minus 12 |
| 737 bis 755 `parent-as` | **025 ersetzt sie**; 027 fasst sie nicht an (A5) | , | , |
| 928 bis 940 `goal-zone` | Klasse `goal-zone--flat`, wenn `flat`; `GoalButton` bleibt unverändert (flache Gestalt rein per CSS, "TOR" und Name in einer Zeile) | US3 | 1 Zeile |
| 934 bis 940 `parent-back-end` | bleibt: "Zum Spieltag" als Hauptknopf nach dem Schlusspfiff (Festlegung 12, US4-S7) | US4 | , |
| 333 bis 334 Fehlerseite | bleibt ("Zum Spieltag") | , | , |

Gesamt: etwa 45 geänderte Zeilen in `game.tsx`, netto fast neutral für das Hauptbundle.

### Auslagerung neuer Teile

| Neuer Teil | Ort | Begründung |
|---|---|---|
| Raster mit den zwei Schritten (Torschütze, Vorlage), Countdown-Beschriftungen, "und <n> weitere", Blatt-Variante für die Torliste | `src/ui/components/parent-picker.tsx` (neu), **importiert von `goal-editor.tsx`**, also im nachgeladenen `goal-editor`-Teil | `game.tsx` bekommt nur das Prop `parent`; kein Byte im Hauptbundle; getrennt von `ScorerPicker`, damit die Trainer-Auswahl (fünf Spalten, "Andere …", 56 pt) unberührt bleibt (R-T3) |
| Zurück-Pfeil "‹ Spieltag" | `src/ui/components/back-to-day.tsx` (neu, etwa 25 Zeilen, Hauptbundle) | `game.tsx` und `parent-new.tsx` brauchen ihn; die Spielseite aus 026 hat ihren eigenen "‹ Spieltag" (A2), gleiche Maße, bei Gelegenheit dieselbe Komponente |
| Kopfzeile des Eltern-Spielbildschirms | bleibt in `game.tsx` | nur wenige Zeilen, braucht `parentPath` und `navigate` |
| Eltern-Hülle (`parentOff`, Kader-Kopie, Ticker-Sender, `kaderAsText`) | **nur falls T201 weniger als 1 KB Luft misst:** `src/ui/screens/game-parent.tsx` (neu, nachgeladen), `game.tsx` lädt ihn bei `parent` | Rückfall für das Bundle-Budget (R-T7); sonst bleibt alles in `game.tsx` |

Was **nicht** ausgelagert wird: `onGoal`, Tor-Zone, `docked`-Logik, Torliste, Kopfzeilen-Gerüst. Sie gehören zum Spielbildschirm und sind für Trainer und Eltern gleich.

## Betroffene Dateien je User Story

Pfade ohne Ordner sind unter `src/`. "(neu)" = neue Datei.

### US1 Freie Spielseite (PR 1)

| Datei | Änderung |
|---|---|
| `domain/free-game.ts` (neu) | `freeGameState(...)` liefert `free` / `off` / `offline` / `none` (FR-T03: heute, nicht beendet, niemand tickert, Eltern-Tickern an, Netz, Eltern-Handy); reine Funktion, 100 % Branch-Coverage |
| `ui/screens/spieltag/free-game.tsx` (neu) | Block "Noch niemand tickert" mit Text, Hauptknopf "Ich tickere dieses Spiel" (`rot-tief`, ≥ 64 pt, unten fest, Block scrollt, US1-S9) bzw. Hinweise "Eltern-Tickern für E1 ist aus. …" / "Kein Netz. …" |
| `ui/screens/spieltag/spielseite.tsx` (026, A2) | bindet den Block unter die Tafel (Darstellung nicht angepfiffen nach 026 FR-W17 gilt dort), löst Plan-Kennungen auf (A2), tauscht Block gegen Tickerzeile, sobald ein Stand ankommt (FR-T05), öffnet das Blatt |
| `ui/screens/spieltag/use-ticker.tsx` (026) | `tick(row)` öffnet die Spielseite statt `needName`/Bestätigung (FR-T06); Pfade zu `NameSheet`/`ConfirmSheet` entfallen (A4). `ui/router.ts`/`spieltag/viewer-screen.tsx`: Route `…/tore/<Mannschaft>/<id>` löst auch Plan-Kennungen auf (A2) |
| `styles/app.css` | `.free-game` (Block, Hauptknopf unten, Umbruch nur zwischen Wörtern) |
| `domain/help-entries.ts` | `eltern-tickern`, `wer-tickert` (siehe `tasks.md` "Hilfe je PR") |

### US2 Tickern-Blatt (PR 1)

| Datei | Änderung |
|---|---|
| `ui/components/ticker-start-sheet.tsx` (neu) | Dialog (`role="dialog"`, Titel als Name, Fokus, Escape, Fokus zurück, FR-T16): Titel, Feld "Dein Vorname (sehen alle, nicht den deines Kindes)" mit Marke "gemerkt", Kader-Kasten (nur Anzahl), "Los geht’s", "Abbrechen"; Fälle `form`, `starting` ("Wird gestartet …"), `off`, `busy`, `gone`, `offline`; Tastatur-tauglich auf 375 × 407 pt |
| `ui/components/ticker-sheets.tsx` | `NameSheet` und `ConfirmSheet` entfallen; `BusySheet`: **ohne** `onTake` ("Übernehmen" nur im Spielmenü, 026 FR-W34), Knöpfe "Zuschauen", "Abbrechen", bei "Selbst tickern" "Trotzdem neues Spiel"; `TakeoverSheet` und `TickerText` bleiben (A7) |
| `ui/screens/spieltag/use-ticker-start.ts` (neu) | Hook: Name (gemerkt), Zustand des Blatts aus Board und Netz, Start über `startPlanned`/`startGame`, `once`-Sperre, Navigation per Ersetzen des Verlaufs (`navigate(path, true)`, damit die Zurück-Geste zum Spieltag führt, US4-S1) |
| `ui/screens/parent-new.tsx` (bleibt außerhalb von `spieltag/`, 026 fasst sie nicht an) | "Weiter zum Anpfiff" öffnet das Blatt (Titel aus Formular), `NameSheet` und `name === ''`-Pfad entfallen, "Trotzdem neues Spiel" im Blatt, `late`-Schalter bleibt (`/einstieg`) |
| `platform/parent-ticker.ts` | `saveTickerName` erst bei "Los geht’s" aufrufen (FR-T09); neu `discardStarted(id)` für den Doppelstart-Verlierer (R-T5) |
| `domain/free-game.ts` | zusätzlich `startSheetCase(...)` (welcher Fall) und `foreignStart(...)` (Doppelstart, R-T5), 100 % Coverage |
| `styles/app.css` | `.ticker-start` (Blatt, Kasten, Marke "gemerkt") |

### US5 Schutz vor Doppelstart (PR 1)

| Datei | Änderung |
|---|---|
| `ui/components/ticker-start-sheet.tsx`, `ui/screens/use-ticker-start.ts` | "Wird gestartet …" und Sperre nach dem ersten Tipp (FR-T38); nach dem Anlegen höchstens 3 Sekunden auf den ersten Dienst-Eintrag warten und Konflikt erkennen (R-T5); sonst Spielbildschirm |
| `platform/parent-ticker.ts` | `discardStarted` (nur lokal, ohne Grabstein) |
| `ui/screens/game.tsx` | **keine Änderung**: "Anpfiff" und "Spiel läuft schon" nebeneinander (FR-T40) und der Hinweis "Anna tickert jetzt E2. Hier wird nur noch lokal erfasst." (FR-E12) bestehen und werden nur getestet |

### US6 Trainer-Wege (PR 1)

Nur Tests und die Absicherung `parent = !!parentPath && !trainer` im Hook (Trainer sehen weder Blatt noch Namensfrage, FR-T42); Rückfrage und Menü kommen aus 026/025 (A7). Keine neue Datei.

### US4 "Dein Spiel" und Zurück-Pfeil (PR 2)

| Datei | Änderung |
|---|---|
| `domain/own-games.ts` (neu) | `ownGames(games, sends, board, me)`: nicht beendete Spiele, die dieses Handy sendet (Eltern: `live === true`, nicht übergeben; Trainer über `sends`), neuestes zuerst; plus Fall "lokal verloren" aus dem Board (Name gemerkt, laufend, FR-T34); `ownTafel(game, players, me, now)` baut `TafelData` **aus dem lokalen Spiel**: `buildSnapshot` und `tafelOf(snap, { at: snap.sentAt, serverNow, own: true })` (026 `data-model.md`, "bei einem eigenen, lokalen Stand gleich `snap.sentAt`"), Stand und Phase vom Handy (FR-T32) |
| `ui/screens/spieltag/dein-spiel.tsx` (neu) | Abschnitt "Dein Spiel" mit `<Tafel framed mark={{ kind: 'custom', text: 'Du tickerst' }} foot={{ kind: 'primary', label: 'Weiter tickern' }}>`; mehrere Spiele mit `compact`, neuestes zuerst (FR-T35) |
| `ui/screens/spieltag/eltern-spieltag.tsx` (026) | erster Abschnitt über "Jetzt", unter einem einmaligen Hinweis und dem Filter; Filter blendet ihn nie aus; das eigene Spiel steht nicht zusätzlich unter "Jetzt"/"Gleich" (FR-T31); "Weiter tickern" öffnet `${parentPath}/spiel/<id>` ohne Rückfrage (bei verlorenem lokalen Spiel über `takeOver` ohne Rückfrage, FR-E14) |
| `ui/components/back-to-day.tsx` (neu) | Zurück-Pfeil "‹ Spieltag" (Symbol, Wort, 64 × 64 pt, Name "Zurück zum Spieltag") |
| `ui/screens/game.tsx` | Kopfzeile, `game--parent` (siehe Tabelle oben) |
| `ui/screens/parent-new.tsx` (bleibt außerhalb von `spieltag/`, 026 fasst sie nicht an) | `BackToDay` statt `icon-btn` (FR-T37) |
| `styles/app.css` | `.back-day`, `.game--parent` (Kopf 64 pt; `body:has(.game--parent) { --nav-h: 0px }` gibt die 56 pt der nicht vorhandenen Navigationsleiste frei, R-T1), `.own-game` |
| `domain/help-entries.ts` | neu `dein-spiel`; `eltern-dashboard`, `eltern-tickern` ergänzt |

### US3 Torschütze und Vorlage in zwei Schritten (PR 3)

| Datei | Änderung |
|---|---|
| `domain/types.ts` | `Goal.assistText?: string \| null` |
| `domain/goals.ts` | `canHaveAssist` zusätzlich für eigene Tore mit Freitext-Torschützen (nur über `kaderAsText` bzw. Übernahme möglich, `setScorer` lässt Freitext weiter nur bei Gegentoren zu); `setAssist` und `withValidAssist` kennen `assistText`; `assistLabel` liefert den Text; Vorlage = Torschütze (gleicher Text) ungültig |
| `domain/live-parent.ts` | `kaderAsText` wandelt eine Kader-Kennung in `assist` zu `assistText` (heute: auf `null`), Torschütze bleibt Freitext |
| `domain/live-snapshot.ts` | `assistOf` nimmt `assistText` direkt (Feld `assist` im Stand bleibt wie heute ein Name, kein neues Feld) |
| `domain/live-takeover.ts` | bei `textScorers` das `assist` aus dem Stand als `assistText` übernehmen (heute geht die Vorlage bei der Übernahme verloren) |
| `domain/export.ts` | `isGoal` prüft `assistText` (1 bis 30 Zeichen), wenn vorhanden |
| `ui/components/parent-picker.tsx` (neu) | siehe Tabelle "Auslagerung"; Testkennungen wie bei `ScorerPicker` (`scorer-picker`, `assist-picker`, `scorer-option-<id>`, `assist-option-<id>`, `scorer-skip`, `assist-skip`, `scorer-own-goal`, `btn-undo`) plus `pick-grid`, `pick-more` |
| `ui/components/goal-editor.tsx` | Schritt `scorer`/`assist`: bei `parent` das Raster statt `ScorerPicker` (angedockt mit Countdown bzw. als Blatt mit Abdunkler und "Abbrechen" aus der Torliste, FR-T28); Vorlage-Folgeschritt wie heute über `settings.features.assists` (für Eltern jetzt immer an); Prop `parent` |
| `ui/components/goal-steps.ts` | `undoAfterClose` (rein, R-T6) |
| `ui/screens/game.tsx` | siehe Tabelle oben |
| `styles/app.css` | `.pp` (Raster, Kopfzeile, Fußzeile), `.goal-zone--flat` (Tor-Leiste 64 pt, "TOR" und Name einer Zeile), Raster scrollt allein, Spaltenfall 3, 2, 1 bei großer Schrift |
| `design/README.md` | Zeile "Torschützen-Auswahl" ergänzt um die flache Tor-Leiste bei offenem Feld auf Eltern-Handys |
| `domain/help-entries.ts` | `torschuetze`, `vorlage` (und `vorlage-aendern`, falls es dort Eltern-Wege nennt) |

## PR-Schnitt

Alle drei PRs beginnen erst, wenn **alle** PRs von 025 und 026 gemerged sind. Gemeinsame Dateien (`help-entries.ts`, `app.css`, `tests/e2e/eltern-tickern.spec.ts`, `tests/e2e/visual.spec.ts-snapshots/`, `spieltag/*`, `use-ticker.tsx`) sind der Grund, die PRs **nacheinander zu mergen**; Worktrees sind nur für die Vorbereitung (Tests, Domain) sinnvoll.

| Reihenfolge | Zweig | User Stories | Inhalt | Abhängig von |
|---|---|---|---|---|
| 1 | `claude/redesign-027-us1-us2-blatt` | **US1 + US2** (R1-11), dazu **US5 und US6** | freie Spielseite, ein Tickern-Blatt, Schutz vor Doppelstart, Trainer-Wege und Übernehmen nur im Menü. Gehören zusammen: Der Hauptknopf der Spielseite öffnet ohne Blatt nichts; US5 und US6 prüfen Verhalten dieses Blatts. Berührt `game.tsx` nicht | 025 (FR-F35, Wortlaute), 026 PR 1 und PR 2 (Tafel, Spieltag, Spielseite, Ticker-Wege) |
| 2 | `claude/redesign-027-us4-dein-spiel` | **US4** | Zurück-Pfeil, Rahmen des Eltern-Spielbildschirms (Kopf 64 pt, keine reservierte Navigationsleiste), "Dein Spiel" auf dem Spieltag. Klein; **vor PR 3**, weil dessen Höhenrechnung den 64-pt-Kopf und die freie Navigationsleiste voraussetzt | 026 PR 1 und PR 2 (Tafel, Abschnitte des Spieltags), 025 (Zeile bei "Kein Netz"/"verworfen") |
| 3 | `claude/redesign-027-us3-torschuetze` | **US3** | Eltern-Raster, flache Tor-Leiste, Vorlage als Text (Domain), Rückgängig-Fenster. Der größte und riskanteste PR (Höhenbudget, Bundle, `game.tsx`); mit Entscheidungstor "12 oder 9 Namen" (G1) | PR 2, 025 (Statuszeile, Band) |

Falls der Orchestrator mit **zwei** PRs planen will (`orchestrierung.md` Abschnitt 2 nennt "1 bis 2"): PR 2 und PR 3 zu einem PR "Spielbildschirm der Eltern" zusammenlegen, US4 vor US3 im Zweig; die Hilfe-Einträge beider Stories gehen dann gemeinsam hinein. PR 1 bleibt eigen (R1-11).

## Teststrategie

### Neue E2E-Dateien (Szenario-ID im Testnamen, z. B. `027 US1-S1 …`)

| Datei | Szenarien | PR |
|---|---|---|
| `tests/e2e/tickern-helpers.ts` | ergänzt die Hilfen aus 026 (`tests/e2e/spieltag-helpers.ts`: `openSpieltag`, `tafel`, `zoom200`, `schmal`, `iphoneSe`) und aus `eltern-tickern.spec.ts` (Trainer-Handy mit Plan und Kader, zwei Eltern-Handys, `settle`): Eltern-Start in 3 Tipps, `noMidWordBreak(locator)`, `expectTouchTarget(locator)` (≥ 64 × 64 pt); "große Schrift" über `zoom200` aus 026 (R-T9) | 1 |
| `tests/e2e/tickern-einfach-us1.spec.ts` | 027 US1-S1 bis S9, FR-T01 bis FR-T06 | 1 |
| `tests/e2e/tickern-einfach-us2.spec.ts` | 027 US2-S1 bis S13, FR-T07 bis FR-T16; `iphone-se` mit 375 × 667 und mit 375 × 407 (Tastatur) | 1 |
| `tests/e2e/tickern-einfach-us5.spec.ts` | 027 US5-S1 bis S6, SC-027-07; zwei Eltern-Handys mit Dienst-Attrappe | 1 |
| `tests/e2e/tickern-einfach-us6.spec.ts` | 027 US6-S1 bis S4 | 1 |
| `tests/e2e/tickern-einfach-us4.spec.ts` | 027 US4-S1 bis S11, SC-027-08 | 2 |
| `tests/e2e/tickern-einfach-us3.spec.ts` | 027 US3-S1 bis S14, SC-027-03 bis SC-027-06; Höhenmessung `iphone-se` (SC-027-04) | 3 |

### Bestehende Tests, die durch die Änderung brechen und **angepasst** werden (nie abgeschwächt)

Ermittelt per `grep` über `tests/` am 29.11.2026; nach 025/026 neu greppen (T001/T101/T201).

| Datei | Betroffene Tests | Anpassung | PR |
|---|---|---|---|
| `tests/e2e/eltern-tickern.spec.ts` | **nach 026 PR 2** (der alle Einstiege schon auf `tick-<plan-id>`, `selbst-tickern`, Tafel-Fuß und Spielmenü umgestellt hat, SC-026-07) bleibt 027 der Teil "Namensblatt, Bestätigung": Hilfe `tick()` (heute Zeilen 55 bis 63): Ticker-Knopf → `ticker-name-sheet` → `ticker-go`; Tests `024 US1-S1…S6`, `024 US1-S3` ("Name ändern"), `024 US2-S1…S5` (Zeile 163: `ticker-go`, `scorer-picker` mit `/Ohne/`), `024 US2-S6`, `024 US3-S1…S4`, `024 US3-S3` (Namensblatt, `ticker-busy`) | Einstieg über Spielseite und Blatt (`ticker-start`, Name im selben Blatt, `ticker-go`); `024 US1-S3` ("Name ändern" und `ticker-rename`) **ersetzt** durch 027 US2-S4, weil das Szenario laut FR-T07 entfällt; `/Ohne/` → `scorer-skip` (PR 3) | 1, 3 |
| `tests/e2e/eltern-tickern.spec.ts` | Zeile 127: `parent-back` hat den Text "Zum Spieltag"; Zeile 369: `parent-back-end` bleibt | Text "Spieltag" bzw. Name "Zurück zum Spieltag" (PR 2) | 2 |
| `tests/e2e/eltern-tickern.spec.ts` | `024 US5-S1…S3`, `024 US4-*` | laufen mit angepasstem `tick()`; Wortlaut-Asserts prüfen | 1 |
| `tests/e2e/live-us3.spec.ts` und weitere Tests mit `dash-*` | gehören 026 PR 2 (Karten entfallen, Liste in `specs/026-eltern-spieltag/plan.md`, Abschnitt Teststrategie) | nach dem Merge von 026 per `grep` prüfen, nichts doppelt anpassen | , |
| `tests/e2e/a11y.spec.ts` | Trainer-Auswahl (`scorer-picker`, `assist-skip`) | **unverändert** (Trainer behalten die Auswahl); neue Eltern-Prüfungen kommen dazu | 1, 2, 3 |
| `tests/unit/live-parent.test.ts` | Zeile 249: "Vorlagen aus der Kopie entfallen" | wird zu "Vorlage aus der Kopie wird Freitext" (Spec-Änderung durch FR-T22, kein Abschwächen) | 3 |
| `tests/unit/help-entries.test.ts` | Liste der Eltern-Einträge (Zeilen 62 bis 77) | `dein-spiel` ergänzen (Reihenfolge mit 026 abstimmen, A8) | 2 |
| `tests/e2e/vorlagen.spec.ts`, `spielablauf-us2.spec.ts`, `us3-torschuetze.spec.ts`, `kader-sortierung.spec.ts`, `spiel-korrigieren.spec.ts`, weitere Trainer-Tests mit `scorer-*`/`assist-*` | Trainer-Handys | **bleiben unverändert grün**; sie sind der Beleg, dass die Trainer-Auswahl unberührt ist | , |

### Unit-Tests (`src/domain/**`, 100 % Branch-Coverage)

| Datei | Inhalt | PR |
|---|---|---|
| `tests/unit/free-game.test.ts` (neu) | `freeGameState` (heute/nicht heute, beendet, jemand tickert, Eltern aus, kein Netz, Trainer-Handy, kein Planspiel), `startSheetCase` (alle Fälle, Rangfolge), `foreignStart` (fremder früherer Stand, gleicher Name, Trainer, älter als Fenster) | 1 |
| `tests/unit/own-games.test.ts` (neu) | `ownGames` (beendet, übergeben, nicht sendend, zwei Spiele, Reihenfolge), verlorenes lokales Spiel, `ownTafel` (Phase, Stand, vor Anpfiff nach 026 FR-W17) | 2 |
| `tests/unit/goals.test.ts`, `assists.test.ts` | `canHaveAssist` mit Freitext-Torschützen, `setAssist`, `withValidAssist`, `assistLabel` mit `assistText`, Gleichheit mit Torschützen | 3 |
| `tests/unit/live-parent.test.ts` | `kaderAsText` mit Vorlage | 3 |
| `tests/unit/live-snapshot.test.ts`, `live-takeover.test.ts`, `export.test.ts`, `share-text.test.ts` | `assistText` im Stand, bei der Übernahme (`textScorers`), in der Sicherung, im Teilen-Text | 3 |
| `tests/unit/goal-steps.test.ts` (neu, falls `undoAfterClose` in Domain-nahem Modul liegt; sonst E2E) | Rückgängig-Fenster ab Schließen | 3 |

### Visueller Vergleich, axe, Kontrast, Netzwerk, Budget

- **Referenzbilder** (`tests/e2e/visual.spec.ts-snapshots/`, in der CI-Umgebung erzeugt, R-22): neu `tickern-blatt-hell/dunkel` (PR 1), `tickern-frei-hell/dunkel` (PR 1), `dein-spiel-hell/dunkel` (PR 2), `tickern-feld-hell/dunkel` mit 12 Namen auf `iphone-se` (PR 3), je in allen drei Profilen. **Bestehende Bilder:** `spiel-*` (Trainer-Spielbildschirm) bleiben unverändert; `dashboard-*` gehören 026 (dort neu aufgenommen). Ändert 027 sichtbar Teile, die 026 schon abgebildet hat (Abschnitt "Dein Spiel" im Spieltag-Bild), nimmt der PR sie neu auf; Reihenfolge der Bildänderungen beachten (gemeinsame Datei, nacheinander mergen).
- **axe** (`tests/e2e/a11y.spec.ts`, hell und dunkel): Blatt (Formular und alle Fälle), freie Spielseite, Raster beider Schritte, "Dein Spiel", Spielbildschirm der Eltern mit Zurück-Pfeil (SC-027-10).
- **Kontrast**: keine neuen Farbpaare (Tokens wie oben); `npm run contrast` im `check`.
- **Netzwerk-Wächter**: läuft in jedem E2E-Test automatisch (`tests/e2e/fixtures.ts`); SC-027-09 prüft zusätzlich, dass das Blatt keinen Kadernamen enthält.
- **Bundle-Budget**: `npm run build && npm run budget` zu Beginn (T001, T101, T201) und am Ende jedes PRs; Entscheidung siehe R-T7.
- **Hilfe-Abdeckung**: jedes Szenario-Präfix `027 US<n>` im Testnamen verlangt eine Quelle `027 US<n>` in einem Hilfe-Eintrag **im selben PR** (`scripts/check-help.ts`); deshalb kommen die Szenarien einer Story nie ohne ihre Hilfe in einen PR.

## Risiken

| Nr | Risiko | Gegenmaßnahme |
|---|---|---|
| RK1 | **Höhenbudget**: 12 Namen passen nur mit frei gegebener Navigationsleiste (Reserve etwa 3 pt, Chromium); in WebKit (`iphone-se`) und mit Band scrollt das Raster | R-T1, Messtest SC-027-04 in der CI, Sparmaßnahmen in fester Reihenfolge, Entscheidungstor G1 |
| RK2 | **Hauptbundle 59,8 von 60 KB** (Einstiegs-Skripte; Budget wird nicht angehoben) | R-T7: alles Neue nachgeladen (`spieltag/*` über `viewer-screen`, Raster über `goal-editor`), Messung und Chunk-Prüfung je PR (Tasks T001/T027, T101/T116, T201/T219), Rückfall Eltern-Hülle `game-parent.tsx` |
| RK3 | **Vorlage als Text** berührt gemeinsame Domain (`goals.ts`, Stand, Übernahme, Sicherung) | additives Feld, volle Unit-Tests, Trainer-Tests unverändert grün |
| RK4 | **Doppelstart** nach dem Anlegen ist in Spec 024 nur als Vorabprüfung umgesetzt (`busyWith` vor dem Anlegen) | R-T5: Wartefenster 3 s mit Erkennung über vorhandene Felder; Rückfall Vorabprüfung mit frischem Stand und Spec-Änderung an FR-T39 |
| RK5 | **Spielseite für Planspiel** (A2) | in T001 klären; sonst 027 erweitert die Auflösung |
| RK6 | **Konflikte in `game.tsx`, `help-entries.ts`, `app.css`, Snapshots** mit 025/026/028 | Reihenfolge der Merges, T001/T101/T201 als erste Aufgabe, `git merge main` vor jedem Push |
| RK7 | **iOS "große Schrift"** wirkt nicht über px-Schriften; Tests emulieren sie | R-T9; Ausdrucksform der Prüfung dokumentiert, Gerätetest in `quickstart.md` |

## Project Structure

### Documentation (this feature)

```text
specs/027-tickern-einfach/
├── plan.md          # diese Datei
├── research.md      # R-T1 bis R-T9 (Prototyp Höhenbudget, Vorlage als Text, Doppelstart, Bundle)
├── data-model.md    # Goal.assistText, Zustände von Blatt, freier Lage und "Dein Spiel"
├── quickstart.md    # lokale Prüfung, Szenarien, Gerätetest
├── tasks.md         # Aufgaben je PR (Test-first)
└── spec.md
```

### Source Code (Repository root)

```text
src/
├── domain/
│   ├── free-game.ts        (neu: freeGameState, startSheetCase, foreignStart)
│   ├── own-games.ts        (neu: ownGames, ownTafel)
│   ├── goals.ts, live-parent.ts, live-snapshot.ts, live-takeover.ts, export.ts, types.ts, help-entries.ts
├── platform/
│   └── parent-ticker.ts    (discardStarted, Name erst bei "Los geht’s")
├── ui/
│   ├── components/
│   │   ├── ticker-start-sheet.tsx (neu), ticker-sheets.tsx
│   │   ├── back-to-day.tsx (neu)
│   │   ├── parent-picker.tsx (neu), goal-editor.tsx, goal-steps.ts
│   └── screens/
│       ├── spieltag/  use-ticker-start.ts, free-game.tsx, dein-spiel.tsx (neu); use-ticker.tsx, spielseite.tsx, eltern-spieltag.tsx (026, geändert)
│       ├── parent-new.tsx, game.tsx
│       └── (Tafel und Spielseite aus 026, A1, A2; live-dashboard.tsx unberührt)
└── styles/app.css
tests/
├── unit/  free-game.test.ts, own-games.test.ts (neu); goals, assists, live-parent, live-snapshot, live-takeover, export, share-text, help-entries
└── e2e/   tickern-helpers.ts, tickern-einfach-us1..us6.spec.ts (neu); eltern-tickern.spec.ts, a11y.spec.ts, visual.spec.ts (+ Referenzbilder)
design/README.md   (Zeile Torschützen-Auswahl)
```

**Structure Decision**: bestehende Struktur (Domain rein, Plattform, UI). Neue UI-Teile liegen in den bereits nachgeladenen Teilen (Dashboard, `goal-editor`), damit das Hauptbundle nicht wächst.

## Complexity Tracking

Keine Verstöße gegen die Constitution; keine Einträge.

## Analyse (`/speckit-analyze`, 29.11.2026)

Konsistenz von `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md` und Constitution geprüft. **Kritische Befunde: 0.** Jede der 46 Anforderungen FR-T01 bis FR-T46, alle 57 Szenarien (US1 bis US6) und SC-027-01 bis SC-027-10 haben mindestens eine Aufgabe und einen Test (Abdeckungstabelle in `tasks.md`). Die Constitution wird in keinem Punkt verletzt. Stopp-Gründe: keine.

| Nr | Schwere | Befund | Behandlung |
|---|---|---|---|
| A-01 | hoch | Die Höhenrechnung der Spec (rund 634 von 667 pt) stimmt nur, wenn die 56 pt der nicht vorhandenen Navigationsleiste frei werden; heute reserviert der Eltern-Spielbildschirm sie (`.game` und `body`). Ohne das passen nur 9 Namen | im Plan gelöst (`game--parent`, R-T1); Spec-Hinweis in "Assumptions" wünschenswert, keine Änderung nötig. Statuszeile nach 025 FR-F19 jetzt ≤ 64 pt (+8 pt, rund 642 von 667 pt) |
| A-02 | hoch | FR-T22 (Vorlage immer an) setzt eine Domain-Änderung voraus: `Goal.assist` kennt nur Kader-Kennungen und `canHaveAssist` verlangt einen Spieler als Torschützen; auf Eltern-Handys ist der Torschütze Freitext. Die Spec nimmt "Mechanik … unverändert" an | im Plan gelöst (`Goal.assistText`, R-T2, ohne Format- oder Dienständerung); Spec-Satz in "Assumptions" ("Mechanik, Dienst und Nachrichtenformat bleiben unverändert") sollte "Domain-Feld `assistText`" nennen |
| A-03 | mittel | FR-T39/US5-S2 (zweites Handy zeigt nach höchstens 3 s "tickert bereits" **im Blatt**) ist in Spec 024 nur als Vorabprüfung umgesetzt | R-T5 mit Wartefenster; **Rückfall** bei fehlender Zuverlässigkeit: FR-T39 auf "vor dem Start" ändern (dann Spec-Änderung durch den Orchestrator) |
| A-04 | mittel | 026 öffnet die Spielseite nur für Spiele mit Stand (FR-W17, US2-S9); FR-T06/US1-S3 braucht sie für ein **Planspiel ohne angelegtes Spiel** | in 027 PR 1 gelöst (A2); **Hinweis an 026**: Route und `spielseite.tsx` könnten die Plan-Kennung schon vorsehen, dann entfällt der Anteil in 027 |
| A-05 | mittel | FR-T18: "Rückgängig zählt ab Schließen" vs. 025 FR-F22 "10 Sekunden" (Beginn offen) und heutiges `UNDO_MS` ab Tor | R-T6, Eltern-Ausnahme, nach Merge von 025 abgleichen |
| A-06 | mittel | Hauptbundle 59,8 von 60 KB: schon wenige Zeilen in `game.tsx`, `goals.ts`, `live-parent.ts`, `live-snapshot.ts` kippen das Tor | R-T7, Messaufgaben T001/T027, T101/T116, T201/T219, Rückfall T202 |
| A-07 | niedrig | US3-S4 "Vorlage Ben" vs. App-Format "(Vorlage: Ben)" (Spec 009 FR-V06) | Tests prüfen das bestehende Format; Spec-Wortlaut ist umgangssprachlich |
| A-08 | niedrig | FR-T44 nennt den Menü-Knopf "…" des Spielbildschirms nicht (heute 44 pt) | Plan: für Eltern 64 × 64 pt (T107); keine Spec-Änderung nötig |
| A-09 | niedrig | "Los geht’s" mit typografischem Apostroph; Hilfe und Tests bisher mit geradem | Hilfe und App-Texte einheitlich mit ’; Tests nutzen Kennungen (`ticker-go`) |
| A-10 | niedrig | Spec 024 US1-S3 ("Name ändern") entfällt durch FR-T07 | Test wird ersetzt, nicht abgeschwächt (T008, im Commit begründen) |

**Spec-Änderungen, die der Orchestrator entscheiden muss** (keine selbst vorgenommen): (1) nur falls G1 oder R-T5 scheitert: FR-T25/US3-S2/SC-027-04 auf 9 Namen bzw. FR-T39 auf "vor dem Start"; (2) optional: Sätze in "Assumptions" zu A-01 und A-02; (3) optional: Sparmaßnahme "Frage in der Kopfzeile" ändert den Wortlaut "darunter" in US3-S1.
