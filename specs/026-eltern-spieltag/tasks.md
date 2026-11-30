---
description: "Aufgabenliste Spec 026 Eltern-Spieltag zum Lesen"
---

# Tasks: Eltern-Spieltag zum Lesen (Spec 026, Welle 1)

**Input**: `spec.md`, `plan.md`, `research.md` (R-W1 bis R-W11), `data-model.md`, `quickstart.md`; Mockup https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3, Reiter "Mama schaut zu")

**Tests**: Pflicht (Constitution IV). Je Story zuerst die Tests mit Szenario-ID im Namen (`026 US1-S3 …`), sie müssen fehlschlagen; dann Umsetzung; dann Hilfe im selben PR (Constitution IX).

## Format: `[ID] [P?] [Story] Beschreibung mit Dateien [Typ]`

- **[P]**: parallel möglich (andere Dateien, keine offene Abhängigkeit)
- **[USn]**: User Story aus spec.md
- **Typ** am Ende (Modell-Routing, orchestrierung.md Abschnitt 4): `[domain]` src/domain mit 100 % Coverage · `[status]` live-sender/receiver/board, Statusmodell · `[gross]` Umbau `live-dashboard.tsx` bzw. `game.tsx` · `[ui]` Komponenten/Bildschirme · `[e2e]` · `[hilfe]` help-entries, Begriffe, Testkennungen · `[visual]` Referenzbilder
- Testdaten nur mit Max, Ben, Tom, Leo, Maxi, Paul; Trainer "Jonas"; Gegner "TSV Musterstadt", "FV Zuffenhausen", "SKV Rutesheim"; Samstag 07.11.2026.

---

## PR 1 · `claude/redesign-026-us1-tafel` · US1 Baustein Tafel (ohne sichtbare Änderung)

**Ziel**: Gemeinsame Tafel (Datenquelle und Darstellung) auf `main`, damit 028 aufsetzen kann (F2, R-W10). Keine Änderung an Bildschirmen, Hilfe oder Referenzbildern.

### Tests zuerst

- [ ] T001 [P] [US1] Unit-Tests `tests/unit/tafel.test.ts` für `tafelOf`, `tafelTicker`, `tafelLineText`: Namen mit IDs `026 FR-W06`, `FR-W09`, `FR-W10`, `FR-W17` (keine Szenario-IDs in PR 1, R-W10). Fälle: Phase F7 ("2. Halbzeit · 14'", "1. Abschnitt · 6'" bei drei Abschnitten, "Halbzeit", "Pause", "Verlängerung", "Elfmeterschießen", "Uhr angehalten", Nachspielzeit-Minute); Marke "Live", "Ende", "Ende n. V.", "Ende i. E.", "Beginnt 12:30 · in 10 Min" (< 60 Min), "Beginnt 12:30" (≥ 60 Min), "Noch nicht angepfiffen" (ohne Planzeit); Stand "2:1" Heim:Gast bei Heim- und Auswärtsspiel, `null` vor Anpfiff; "Zuletzt": "Tor Max (12'), Vorlage Ben", ohne Vorlage, ohne Torschütze "Tor Feuerbach E2 (12')", Gegentor "Tor TSV Musterstadt (9')" ohne Gegner-Freitext (F18), "Tor Max (12', Elfmeter)", "Eigentor (12')", "Tor Max (vor Tickerbeginn)", Nachspielzeit, ohne Tore `null`; Ticker-Zeile "Paul tickert", "Trainer Jonas tickert", "Trainer tickert" (ohne Namen), "Du tickerst", "Getickert von Paul", "Getickert von Trainer Jonas", ohne Angabe `null`; Aktualität fresh/age/silent (Grenzen 60 s und 5 Min), keine in Halbzeit/Pause/nach dem Ende/vor Anpfiff; `tafelLineText` mit und ohne Ticker, mit und ohne Aktualität (F9) [domain]
- [ ] T002 [P] [US1] Komponententest `tests/component/tafel.test.tsx` mit IDs `026 FR-W06 FR-W08 FR-W10 FR-W11 FR-W13 SC-026-06`: (a) Spieltag normal mit Marke "Live", Phase, "Zuletzt", Zeile, Fuß "Alle Tore" (Zweitknopf); (b) kompakt ohne "Zuletzt" auch wenn `last` gesetzt; (c) `framed` + Marke "Du tickerst" + Hauptknopf "Weiter tickern"; (d) Fuß "Zuschauen" mit `ariaLabel`; (e) jede Option einzeln gesetzt/weggelassen, übrige Teile in Reihenfolge, Klassen und Text unverändert; (f) einziges Bedienelement ist der Fuß, Klick ruft `onClick`; (g) Bereich (`section` mit `aria-label`), Stand einmal als Text, große Ziffern `aria-hidden`, keine `aria-live`; (h) `line` als `note` mit `alert` und Funkloch-Symbol; (i) `score: null` zeigt "–:–" [ui]

### Umsetzung

- [ ] T003 [US1] `src/domain/live-board.ts`: nur `export` vor `scoreOf`, `endLabel`, `goalLines`, `freshnessOf` (keine Logik- oder Zeilenänderung sonst; Abgrenzung zu 025, R-W9) [domain]
- [ ] T004 [US1] `src/domain/tafel.ts` nach data-model.md (macht T001 grün, 100 % Branch-Coverage; Zeit aus `deriveClock` mit Serverzeit, Constitution V) [domain]
- [ ] T005 [US1] `src/ui/components/tafel.tsx` nach data-model.md "Darstellung" (Props, Varianten, Symbole inline als Linien-Icons; macht T002 grün) [ui]
- [ ] T006 [US1] `src/styles/tafel.css` (neu) und Einbindung in `src/main.tsx`: nur Tokens (`card`, `ink` 2 px, `radius-md`, `rot-tief`/`on-rot`, `rot-hell`, `rot-text`), Stand `t-ergebnis` mit `tabular-nums lining-nums`, Kompaktform, Rahmen `rot-tief` 3 px, Hervorhebung 5 s ohne Bewegung bei `prefers-reduced-motion` (FR-W12), Container-Abfrage für gestapelte Darstellung (R-W4), Fuß ≥ 64 pt, Umbruch nur zwischen Wörtern [ui]
- [ ] T007 [US1] `scripts/check-contrast.ts`: fehlende Paare der Tafel ergänzen (z. B. `rot-text` auf `card` für die Warnung), nur vorhandene Tokens; `npm run contrast` grün hell und dunkel [ui]
- [ ] T008 [US1] Budget prüfen: `npm run build && npm run budget`, Einstieg unverändert 59,8 KB (Tafel wird von keinem Einstiegsmodul importiert, R-W8) [ui]
- [ ] T009 Lokale Prüfung PR 1: `npm run check`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed` (erwartet: keine geänderten Specs); `/code-review`, `/security-review`; Design-Check entfällt (keine sichtbare Änderung) [e2e]

**Checkpoint**: Tafel auf `main`, 028 kann aufsetzen.

---

## PR 2 · `claude/redesign-026-us1-us3-spieltag` · US1 Spieltag, US2 Spielseite, US3 Ticker-Wege (gemeinsam, F2)

**Ziel**: Der Link für Eltern zeigt den Spieltag mit Tafeln, Spielseite "Alle Tore", Ticker-Knopf und festem Platz "Spiel nicht dabei? Selbst tickern". Trainer-Bildschirm unverändert (F1). Voraussetzung: PR 1 gemergt; Merge erst nach dem 025-PR mit FR-F35 Zeile 2 (Rückfrage-Wortlaut in US2-S12/S15, R-W9).

### Grundlagen (blockieren US1 bis US3)

- [x] T010 [P] [US1] Unit-Tests `tests/unit/spieltag.test.ts` (US1-Teil, Namen mit Szenario-IDs): `026 US1-S1` Kopf "Sa, 07.11." und "Sa, 07.11. · Hallenturnier", kein Titel bei "Unser Spieltag"; `US1-S2`/`US1-S6` Jetzt-Reihenfolge nach Mannschaften, zwei laufende Spiele derselben Mannschaft, `compact` ab zwei; `US1-S7` Gleich: Reihenfolge nach Anstoß, "–:–" am Ende, "gegen …"/"bei …", "· in 10 Min" bis 59 Min, darüber ohne Zeitangabe, "Anstoß vor 10 Min", angelegt "<Name> tickert", abgesagt; `US1-S8` Vorbei heute neueste zuerst, Ergebnis aus Sicht der Mannschaft, "Ende n. V.", "Ende i. E. 4:3"; `US1-S9` leere Abschnitte; `US1-S12` leerer Spieltag mit Satz "Sobald ein Trainer ein Spiel von E1 oder E2 anlegt, erscheint es hier."; `US1-S18` `retired`; Edge Cases Mitternacht (am Vortag angelegt = heute, am Vortag angepfiffen = Vorbei), Planspiel mit angelegtem Spiel eine Zeile; `alerts` enthält alle Spiele mit Stand [domain]
- [x] T011 [US3] Unit-Tests in `tests/unit/spieltag.test.ts` (US3-Teil): `026 US3-S2` 11:59 kein `tickable`, 12:00 `tickable`; `US3-S3` überfällig; `US3-S4` ohne Anstoß; `US3-S5` nur das früheste je Mannschaft; `US3-S6` angelegt oder abgesagt nie `tickable` [domain]
- [x] T012 [US2] Unit-Tests in `tests/unit/tafel.test.ts` für `torliste`: `026 US2-S2` neueste zuerst mit Trenner "Halbzeit 1:0", `US2-S3` "(Gegner)", "Eigentor", "(Elfmeter)", "–"/"vor Tickerbeginn", ohne Torschütze Mannschaftsname, Elfmeterschießen-Ergebnis, `US2-S4` kein Trenner in der 1. Halbzeit, "Abschnitt 2 3:1" bei mehr Abschnitten [domain]
- [x] T013 `src/domain/live-board.ts`: nur `export` vor `stateOf`, `startOf`, `dayOf`, `shortDay`, `dateParts`, `onDashboard`, `versus` [domain]
- [x] T014 `src/domain/spieltag.ts` (neu) nach data-model.md, ohne Filter/`next`/frühere Spiele (PR 3); `src/domain/tafel.ts` um `torliste` ergänzen (macht T010 bis T012 grün, 100 % Branch-Coverage) [domain]
- [x] T015 `src/ui/screens/live-dashboard.tsx` → Umbau nach plan.md PR 2: `ViewerScreen`/`sameView` nach `src/ui/screens/spieltag/viewer-screen.tsx` verschieben (vorerst gleiches Verhalten), `useTicker`/`TickerSheet` nach `src/ui/screens/spieltag/use-ticker.tsx` verschieben (API `GameRef` mit `team`, `gameId`, `planId`, `group`, `ticker`, `staleMinutes`, `score`, `phase`; Abbildung `BoardCard → GameRef` im `Dashboard`), `export` vor `GoalSound`, `savedGoalSound`, `DashRecent`, `DashPlan`; vorher `git log -p origin/main -- src/ui/screens/live-dashboard.tsx` seit Abzweig prüfen und 025-Änderungen mitnehmen (R-W9). Trainer-Verhalten, Texte und Kennungen unverändert [gross]
- [x] T016 `src/ui/router.ts`, `src/ui/app.tsx`: Route `/live/<Daten>/tore/<Mannschaft>/<id>` als Teil von `liveView` (`goals`), `loadViewer` aus `./screens/spieltag/viewer-screen` [ui]
- [x] T017 Prüfen, dass die Trainer-Tests ohne Änderung grün sind: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test tests/e2e/live-us4.spec.ts tests/e2e/spieltag-sicher-us1.spec.ts tests/e2e/trainer-paket-us4.spec.ts` sowie die App-Teile von `startbildschirm.spec.ts` und `live-einfach-us5.spec.ts` (`--grep` auf die Trainer-Tests; deren Zuschauer-Teile erst nach T039/T042) (FR-W32) [e2e]
- [x] T018 [P] `tests/e2e/spieltag-helpers.ts` (neu): `openSpieltag`, `tafel(page, team)`, `zeile(page, team)`, `abschnitt(page, 'jetzt'|'gleich'|'vorbei')`, `schmal(page)` (320 × 640), `zoom200(page)` (188 × 333, iPhone SE bei 200 %), `iphoneSe(page)`, Bedienelemente zählen/messen; Testdaten der Spec (E2 2:1 14' Max/Ben, Paul tickert; E1 12:30 gegen FV Zuffenhausen; E1 gegen TSV Weilimdorf 1:0) [e2e]
- [x] T019 `tests/e2e/live-helpers.ts`: `openViewer` wartet auf `spieltag`; `sampleDashboard` ohne Aufklappen (Tafeln sichtbar), Variante mit geöffneter Spielseite für Bild und axe [e2e]

### User Story 1 · Spieltag auf einen Blick (P1)

**Independent Test**: siehe spec.md US1.

- [x] T020 [US1] E2E `tests/e2e/eltern-spieltag-us1.spec.ts`: `026 US1-S1` bis `026 US1-S19` je ein Test (S4 auf `iphone-se`-Maßen, S5 mit `schmal` und `zoom200`, S10 offline über die Dienst-Attrappe, S14 mit Tab-Titel, Ansage und Vibration-Aufzeichnung, S15 Teilen/Kopieren/Fehlschlag, S16 Hilfe mit "‹ Spieltag" und gleicher Bildschirmposition, S19 Überschriften und kein "Dashboard"/"Zuschauer-Link"/"Spiele verfolgen" im sichtbaren Text = `SC-026-09`); zusätzlich `026 US1-S20 SC-026-03` Höhe der Kompaktform und "Gleich" auf dem iPhone SE ohne Scrollen [e2e]
- [x] T021 [P] [US1] `src/ui/screens/spieltag/spieltag-kopf.tsx` (neu): Wappen, `h1` "Spieltag", Untertitel, Knöpfe Teilen und Hilfe ≥ 64 × 64 pt mit Linien-Icon und Wort, zweizeilig erlaubt (US1-S1, US1-S5, FR-W03) [ui]
- [x] T022 [P] [US1] `src/ui/screens/spieltag/spiel-zeile.tsx` (neu): Zeile "Gleich" (Uhrzeit, Mannschaft als Titel, Unterzeile) und "Vorbei" (Anpfiffzeit, Mannschaft, "gegen … · Ende", Ergebnis rechts) mit Trikotmarke; "Vorbei"-Zeile und "Gleich"-Zeile mit angelegtem Spiel als Knopf (US2-S9), Planspiel-Zeile ohne Knopf [ui]
- [x] T023 [US1] `src/ui/screens/spieltag/eltern-spieltag.tsx` (neu): Aufbau FR-W01 mit `spieltagView`; Tafeln (`Tafel` aus PR 1) mit Fuß "Alle Tore" bzw. für eigenes Spiel "Du tickerst" und Hauptknopf "Weiter tickern" (US1-S11); Statuszeile nur bei "Verbinde …"/"Keine Verbindung · Stand von … Uhr. Aktualisiert sich von selbst." mit Funkloch-Symbol, offline ohne Alter (US1-S10); Fußzeile "Aktualisiert sich von selbst."; "neu ausgestellt" (US1-S18); leerer Spieltag (US1-S12); Übergang F3: `GoalSound` unter dem Kopf, `DashPlan` ohne "Vergangene Spiele", `DashRecent` unter "Vorbei"; Tor-Hervorhebung über `useGoalFlash` je Spiel [ui]
- [x] T024 [US1] `src/ui/screens/spieltag/viewer-screen.tsx`: Empfänger, Spieltag eingehängt und verborgen bei Hilfe/Spielseite, Bildschirmposition merken (R-W5), Teilen im Kopf mit Toast `viewer-msg`, Ansage außerhalb `main` (`useGoalAlert` mit `alerts`, Ton nach `GoalSound`), ungültiger Link "Dieser Link für Eltern ist nicht gültig. Bitte den ganzen Link aus der Elterngruppe öffnen." (US1-S18), keine Leiste [ui]
- [x] T025 [P] [US1] `src/ui/screens/help.tsx`: Zurück-Knopf bei gesetztem `back` als "‹ <Label>" mit ≥ 64 pt; Eltern-Hilfe mit `back={{ label: 'Spieltag', path }}` (US1-S16) [ui]
- [x] T026 [US1] `src/ui/components/viewer-nav.tsx` löschen, `.viewer-nav*` aus `src/styles/app.css` entfernen, unteren `body`-Abstand für die Eltern-Ansicht ohne Leiste setzen; `src/styles/spieltag.css` (neu, in `src/main.tsx` eingebunden): Kopf, Abschnitte (`h2` in `label`/`rot-text`), Zeilen, Statuszeile, Fußzeile, nur Tokens, ≥ 64 pt, kein waagrechtes Scrollen ab 320 pt (FR-W29) [ui]
- [x] T027 [US1] Komponententest `tests/component/tafel.test.tsx`: Testnamen um `026 US1-S20` ergänzen (jetzt mit Hilfe-Eintrag, R-W10) [hilfe]
- [x] T028 [US1] Hilfe `src/domain/help-entries.ts`: `eltern-dashboard` (Jetzt/Gleich/Vorbei, Tafel mit Stand, "Zuletzt", "Paul tickert · gerade aktualisiert", "Alle Tore", "Spiel nicht dabei? Selbst tickern", "Spielplan"; kein "Dashboard", keine Karten, keine Leiste; Quelle `026 US1`; Verweise `eltern-tickern`, `alle-tore`), `keine-meldung` und `keine-verbindung` (Wortlaute in der Tafel-Zeile bzw. Zeile unter dem Kopf; Quelle `026 US1`), `eltern-teilen` ("Teilen" oben im Kopf, "Link für Eltern"; `026 US1`), `eltern-home` ("Link für Eltern"; `026 US1`), `letzte-spiele` nur "Dashboard" → "Spieltag" (`026 US1`, voller Umbau in PR 3); Unit-Test `tests/unit/help-entries.test.ts` `026 SC-026-09` (Eltern-Einträge ohne "Dashboard", "Zuschauer-Link", "Spiele verfolgen") [hilfe]

### User Story 2 · "Alle Tore": die Spielseite (P1)

- [x] T029 [US2] E2E `tests/e2e/eltern-spieltag-us2.spec.ts`: `026 US2-S1` bis `026 US2-S16` (S12/S15 mit zweitem Handy und Rückfrage-Wortlaut aus 025 FR-F35 Zeile 2 inkl. "Ein anderes Handy" und "Von Paul kommt seit 7 Min nichts."; S10 Zurück-Geste und Neuladen; S11 "Nicht live senden" und neu ausgestellt; S13 `schmal`/`zoom200` und iPhone SE mit drei Toren; S16 Trainer-Handy, Tickern aus, eigenes, beendetes, nicht angepfiffenes Spiel ohne "…") [e2e]
- [x] T030 [P] [US2] `src/ui/components/spielmenue.tsx` (neu): Knopf "…" ≥ 64 × 64 pt, Name "Spielmenü", Blatt mit `items: { label, detail?, onSelect, disabled? }[]` und "Schließen" (028 ergänzt Einträge ohne Änderung), Einträge ≥ 64 pt [ui]
- [x] T031 [US2] `src/ui/screens/spieltag/spielseite.tsx` (neu): "‹ Spieltag" ≥ 64 pt (zurück per `history.back()` bzw. `navigate`), Tafel ohne "Zuletzt" und ohne Fuß, Zeile "<Name> tickert · <Alter>" bzw. "Getickert von <Name>", Torliste mit festen Spalten und Trennern, "Noch keine Tore." / "Tore kommen von selbst.", nicht angepfiffen nach FR-W17, "Dieses Spiel wird nicht mehr angezeigt." mit "‹ Spieltag", Statuszeile wie US1-S10, keine Leiste, kein Ausgang in die Trainer-App; Spielmenü nur nach FR-W34; eigenes Spiel: Hauptknopf "Weiter tickern" (US2-S16) [ui]
- [x] T032 [US2] `src/ui/screens/spieltag/use-ticker.tsx`: `menu(game)` (Eintrag "Spiel übernehmen" auch ab 5 Min, F16; Rückfrage über `TakeoverSheet` mit Stand und Stille; danach Ablauf Spec 024 US2-S4/S5); `viewer-screen.tsx` rendert die Spielseite für die Route `goals`; Hinweis US7 noch nicht [ui]
- [x] T033 [US2] Hilfe `src/domain/help-entries.ts`: neu `alle-tore` (Thema Live-Spieltag, für Eltern, Quelle `026 US2`), `wer-tickert` ("Paul tickert · gerade aktualisiert", "Trainer Jonas tickert", "Du tickerst", "Getickert von Paul", "Spiel übernehmen" im Menü "…" auf der Spielseite, auch nach 5 Minuten; Quelle `026 US2`), `vorlage` ("im Spieltag für Eltern"; `026 US2`) [hilfe]

### User Story 3 · Ticker-Knopf und "Spiel nicht dabei? Selbst tickern" (P1)

- [x] T034 [US3] E2E `tests/e2e/eltern-spieltag-us3.spec.ts`: `026 US3-S1` bis `026 US3-S12` (S1 Knopf ≥ 64 pt, volle Breite, nicht verschachtelt, gemeinsame Karte, "in 10 Min · niemand tickert"; S2 Uhr 11:59/12:00; S6 Trainer-Handy, Tickern aus, offline, angelegt, abgesagt; S8/S10 Ablauf Spec 024 unverändert; S12 `schmal`/`zoom200`, iPhone SE) [e2e]
- [x] T035 [US3] `src/ui/screens/spieltag/spiel-zeile.tsx`, `eltern-spieltag.tsx`, `use-ticker.tsx`: Ticker-Knopf "Ich tickere dieses Spiel" mit Unterzeile "bin in der Halle" unter der Gleich-Zeile (eigene Karte, zwei Bedienelemente nebeneinander nicht verschachtelt), nur bei `tickable` und `canTick`, kein Trainer-Handy, `relay === 'live'`; Zeile "… · niemand tickert"; fester Platz "Spiel nicht dabei? Selbst tickern" mit Unterzeile "z. B. Turnierspiel, das nicht im Spielplan steht" (gestrichelter Rand, ≥ 64 pt) nach Jetzt/Gleich und vor Vorbei, Fehlermeldung darunter; keine Ticker-Knöpfe an Tafeln und Vorbei-Zeilen (US3-S7) [ui]
- [x] T036 [US3] Hilfe `src/domain/help-entries.ts`: `eltern-tickern` ("Ich tickere dieses Spiel" unter der Zeile bis 30 Minuten vor Anstoß, "Spiel nicht dabei? Selbst tickern" nach "Jetzt" und "Gleich", "Weiter tickern" auf der Tafel des eigenen Spiels; Quelle `026 US3`) [hilfe]

### Bestehende Tests anpassen (nie abschwächen; ersetzte Prüfungen durch das ersetzende 026-Szenario, beide IDs im Namen)

- [x] T037 [P] `tests/e2e/eltern-tickern.spec.ts`: Einstiege auf Ticker-Knopf, Tafel-Fuß "Weiter tickern", Spielmenü "…", "Spiel nicht dabei? Selbst tickern", Zeile "… tickert"; jeder Test bleibt (SC-026-07) [e2e]
- [x] T038 [P] `tests/e2e/live-us3.spec.ts` (Karten, Aufklappen, "Heute außerdem", Mannschaften ohne Spiel, 320 pt) und `tests/e2e/live-us5.spec.ts`, `tests/e2e/live-us6.spec.ts` [e2e]
- [x] T039 [P] `tests/e2e/live-einfach-us1.spec.ts`, `live-einfach-us3.spec.ts` (ohne Ton-Teil), `live-einfach-us4.spec.ts`, `live-einfach-us5.spec.ts` (Zuschauer-Teil) [e2e]
- [x] T040 [P] `tests/e2e/dienst-us1.spec.ts`, `dienst-us2.spec.ts`, `dienst-us3.spec.ts` (ohne "Letzte Spiele"-Teil), `live-us2.spec.ts` [e2e]
- [x] T041 [P] `tests/e2e/spielplan-us3.spec.ts` ("Danach"/"Nächstes Spiel"/"ZULETZT" → Gleich-Zeilen und F14), `spielplan-us6.spec.ts`, `spielplan-us7.spec.ts` (ohne "Vergangene Spiele", F3), `spieltag-sicher-us5.spec.ts` [e2e]
- [x] T042 [P] `tests/e2e/hilfe-eltern.spec.ts` (Kopf statt Leiste, "‹ Spieltag"), `erster-start-us1.spec.ts`, `startbildschirm.spec.ts` (Zuschauer-Teil), `trainer-paket-us3.spec.ts`, `vorlagen.spec.ts` (Vorlage auf der Spielseite) [e2e]
- [x] T043 `tests/e2e/a11y.spec.ts`: Spieltag und Spielseite hell/dunkel ohne Verstöße (Kennungen umstellen; Ton-Teil bleibt bis PR 3 auf `dash-sound`) [e2e]
- [ ] T044 [visual] `tests/e2e/visual.spec.ts`: `dashboard-${name}` → `spieltag-${name}` und neu `spielseite-${name}`; `tests/e2e/visual.spec.ts-snapshots/dashboard-*.png` (6) löschen, neue 12 Referenzbilder aus dem CI-Artefakt `playwright-report-<profil>` (Playwright-Image) übernehmen und prüfen [visual]
- [x] T045 Budget `npm run build && npm run budget`: Einstieg unverändert (R-W8) [ui]
- [ ] T046 Lokale Prüfung PR 2: `npm run check`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`; gezielt `npx playwright test tests/e2e/eltern-spieltag-us1.spec.ts tests/e2e/eltern-spieltag-us2.spec.ts tests/e2e/eltern-spieltag-us3.spec.ts tests/e2e/eltern-tickern.spec.ts`; einmal volle Suite `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e` (Navigation, gemeinsame Helfer); `/code-review`, `/security-review`, Design-Check (`anthropic-skills:attila-design-check`, Spieltag und Spielseite iPhone hell/dunkel), Screenshots [e2e]

**Checkpoint**: Eltern lesen den Spieltag, sehen Torschützen und tickern wie bisher; 028 US1+US2 dürfen mergen.

---

## PR 3 · `claude/redesign-026-us4-us7` · US4 Filter, US5 unter der Woche, US6 Ton, US7 Hinweis

Voraussetzung: PR 2 gemergt. Die vier Stories sind unabhängig voneinander umsetzbar (F2); gemeinsame Dateien `spieltag.ts`, `eltern-spieltag.tsx`, `spieltag.css` nacheinander.

### User Story 4 · Filter je Mannschaft (P2)

- [x] T047 [P] [US4] Unit-Tests `tests/unit/spieltag.test.ts` (US4-Teil): `026 US4-S2` alle Abschnitte gefiltert, `US4-S4` unbekanntes Kürzel → "all", `US4-S5` eine Mannschaft → kein Filter, `US4-S6` `compact` und `alerts` nach Filter (F11, F12) [domain]
- [x] T048 [P] [US4] E2E `tests/e2e/eltern-spieltag-us4.spec.ts`: `026 US4-S1` bis `026 US4-S7` (S3 Neuladen und privates Surfen bzw. gesperrter Speicher, S6 Tor in E1 bei Filter E2 ohne Tab-Titel/Ansage/Vibration/Ton, S7 `zoom200`) [e2e]
- [x] T049 [US4] `src/domain/spieltag.ts` Filter (macht T047 grün, 100 %) [domain]
- [x] T050 [US4] `src/ui/screens/spieltag/filter-leiste.tsx` (neu, Gruppe "Mannschaft", `aria-pressed`, ≥ 64 × 64 pt, umbrechend), Speicher `torticker-spieltag-filter` mit `try/catch`; Einbau in `eltern-spieltag.tsx` unter Kopf/Hinweis; Tor-Hinweise in `viewer-screen.tsx` nach Filter; `spieltag.css` [ui]
- [x] T051 [US4] Hilfe: neu `eltern-filter` (für Eltern, Quelle `026 US4`) [hilfe]

### User Story 5 · Unter der Woche, "Nächstes Spiel", frühere Spiele (P2)

- [x] T052 [P] [US5] Unit-Tests `tests/unit/spieltag.test.ts` (US5-Teil): `026 US5-S1` bis `US5-S4` Block und `next` (Heim-/Auswärtsspiel, ohne Anstoß, "Kein weiteres Spiel im Spielplan.", "Heute kein weiteres Spiel [für E2]"), `US5-S5`/`US5-S6` Vorbei mit Datum, Titel je Filter, 10 Zeilen mit allen heutigen, `pastTitle` "Vorbei · E2 · letzte 10", `US5-S7` Spielplan ab morgen gefiltert ohne Vergangene, `US5-S9` alle sieben Wochentage deutsch [domain]
- [x] T053 [P] [US5] E2E `tests/e2e/eltern-spieltag-us5.spec.ts`: `026 US5-S1` bis `026 US5-S9` (Mittwoch 11.11.2026, Uhr per `page.clock`) [e2e]
- [x] T054 [US5] `src/domain/spieltag.ts` FR-W26, F13, Spielplan-Zeilen (macht T052 grün, 100 %) [domain]
- [x] T055 [US5] `src/ui/screens/spieltag/spielplan-abschnitt.tsx` (neu, zugeklappt, "abgesagt" wie Spec 015 FR-P29), Block "Heute kein Spiel …" mit "Nächstes Spiel" in `eltern-spieltag.tsx`; `DashRecent` und `DashPlan` aus der Eltern-Ansicht entfernen (F3 endet); keine Zeilen "<Mannschaft> · heute noch kein Spiel", kein "ZULETZT" (US5-S8); `spieltag.css` [ui]
- [x] T056 [US5] Bestehende Tests anpassen: `tests/e2e/dienst-us3.spec.ts` ("Letzte Spiele" → "Vorbei · <Mannschaft> · letzte 10"), `tests/e2e/spielplan-us7.spec.ts` (Abschnitt "Spielplan" gefiltert, ohne "Vergangene Spiele") [e2e]
- [x] T057 [US5] Hilfe: `letzte-spiele` (kein Block "Letzte Spiele" mehr, "Vorbei" bis 10 Zeilen, Filter, Tippen öffnet "Alle Tore"; Quellen `007 US3`, `026 US5`), `eltern-dashboard` ergänzt "Nächstes Spiel" (Quelle `026 US5`) [hilfe]

### User Story 6 · "Ton" statt Schalter (P2)

- [x] T058 [P] [US6] E2E `tests/e2e/eltern-spieltag-us6.spec.ts`: `026 US6-S1` bis `026 US6-S9` (Probeton über die vorhandene Ton-Aufzeichnung der Tests, S5 alter Schlüssel `torticker-goal-sound = '1'` startet mit "Ton an", S6 gesperrter Ton nach Neuladen: Berührung irgendwo vs. Tipp auf den Knopf, S7 Rolle Schalter und Name "Ton", S8 `zoom200`, S9 App-Ansicht ohne Ton) [e2e]
- [x] T059 [US6] `src/ui/screens/spieltag/ton-knopf.tsx` (neu) nach R-W6; Einbau in `spieltag-kopf.tsx`; `GoalSound` aus der Eltern-Ansicht entfernen; Freischalten bei Berührung in `eltern-spieltag.tsx`/`viewer-screen.tsx`; `spieltag.css` [ui]
- [x] T060 [US6] Bestehende Tests anpassen: `tests/e2e/erster-start-us4.spec.ts` (Schalter → Knopf "Ton"), `tests/e2e/live-einfach-us3.spec.ts` (Ton-Teil, "Ton aus · tippen" → US6-S6), `tests/e2e/a11y.spec.ts` (Ton-Teil) [e2e]
- [x] T061 [US6] Hilfe: `tor-hinweis` ("Ton aus"/"Ton an" oben im Kopf, Probeton, Berührung schaltet gesperrten Ton frei, Hinweise für die gewählte Mannschaft; Quellen `020 US3`, `026 US4`, `026 US6`) [hilfe]

### User Story 7 · Einmaliger Hinweis (P3)

- [x] T062 [P] [US7] E2E `tests/e2e/eltern-spieltag-us7.spec.ts`: `026 US7-S1` bis `026 US7-S4` (S2 "OK" und "Alle Tore", gesperrter Speicher; S3 ohne Tafel; S4 Lesereihenfolge vor Filter, keine Ansage, `zoom200`) [e2e]
- [x] T063 [US7] `src/ui/screens/spieltag/erster-hinweis.tsx` (neu), Speicher `torticker-spieltag-hinweis`, Einbau zwischen Kopf und Filter nur mit mindestens einer Tafel; Tipp auf "Alle Tore" bestätigt mit; `spieltag.css` [ui]
- [x] T064 [US7] Hilfe: `eltern-dashboard` ergänzt den Hinweis mit "OK" (Quelle `026 US7`) [hilfe]

### Abschluss PR 3

- [x] T065 [P] E2E `tests/e2e/eltern-spieltag-sc.spec.ts`: `026 SC-026-02` (genau 10 Bedienelemente mit Testdaten US1, 6 bei einer Mannschaft ohne Ticker-Regel), `SC-026-04`, `SC-026-05` hell und dunkel [e2e]
- [ ] T066 [visual] Referenzbilder `spieltag-{hell,dunkel}` je Profil neu aus dem CI-Artefakt (Kopf mit "Ton", Filter, Hinweis) [visual]
- [x] T067 Hilfe gegenprüfen: alle Einträge aus spec.md Abschnitt "Hilfe" vorhanden, Bezeichnungen wörtlich wie in der App, kein Eintrag entfallen; `tests/unit/help-coverage.test.ts` grün [hilfe]
- [x] T068 Budget `npm run build && npm run budget`: Einstieg unverändert [ui]
- [ ] T069 Lokale Prüfung PR 3: `npm run check`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`; gezielt `npx playwright test tests/e2e/eltern-spieltag-us4.spec.ts tests/e2e/eltern-spieltag-us5.spec.ts tests/e2e/eltern-spieltag-us6.spec.ts tests/e2e/eltern-spieltag-us7.spec.ts tests/e2e/eltern-spieltag-sc.spec.ts`; `/code-review`, `/security-review`, Design-Check (Spieltag mit Filter, Ton, Hinweis, Zustand unter der Woche; iPhone hell/dunkel), Screenshots [e2e]

---

## Dependencies & Execution Order

- **PR 1** → **PR 2** → **PR 3** (jeweils nach Merge). 028 startet nach PR 1, merged US1+US2 nach PR 2, US3 nach PR 3. 027 nach PR 3 (U026b) und 025.
- **PR 2 intern**: T010 bis T016 (Grundlagen) vor allen Story-Aufgaben; T018/T019 vor allen E2E-Anpassungen; Tests jeder Story vor ihrer Umsetzung; T037 bis T044 nach T023/T024/T031/T035; Hilfe je Story vor T046.
- **PR 3 intern**: Stories in beliebiger Reihenfolge; Aufgaben an `spieltag.ts`, `eltern-spieltag.tsx`, `spieltag.css` nacheinander.
- **025**: Ändert 025 `useTicker` in `live-dashboard.tsx`, vor T015 mergen oder danach in `spieltag/use-ticker.tsx` nachziehen (R-W9).

### Parallel möglich

- PR 1: T001 ∥ T002; danach T004 ∥ T005/T006.
- PR 2: T010/T012 ∥ T018; T021 ∥ T022 ∥ T025; T030 ∥ T021; T037 bis T042 untereinander (verschiedene Dateien).
- PR 3: Testaufgaben T047, T048, T052, T053, T058, T062, T065 parallel.

## Implementation Strategy

1. PR 1 klein und schnell (Baustein, kein sichtbarer Effekt) → 028 kann beginnen.
2. PR 2 ist das MVP für Eltern (F2: US1 bis US3 nur gemeinsam live). Reihenfolge: Grundlagen, US1, US2, US3, dann Anpassung bestehender Tests, Bilder, volle Suite.
3. PR 3 ergänzt Komfort (Filter, Woche, Ton, Hinweis) und endet den Übergang F3.

## Abdeckung (Anforderung → Aufgaben)

| Anforderung | Aufgaben |
|---|---|
| FR-W01, FR-W02, FR-W03 | T020, T021, T023, T024, T025, T026 |
| FR-W04, FR-W05 | T010, T014, T020, T023 |
| FR-W06, FR-W07, FR-W08 | T001, T002, T004, T005, T006, T020 |
| FR-W09, FR-W10 | T001, T004, T020 |
| FR-W11 | T002, T005, T027 |
| FR-W12, FR-W13 | T002, T006, T007, T020, T043 |
| FR-W14, FR-W15 | T010, T014, T020, T022 |
| FR-W16 | T052, T054, T053 |
| FR-W17 | T001, T004, T029, T031 |
| FR-W18 | T012, T014, T029, T031 |
| FR-W19, FR-W20 | T029, T031 |
| FR-W21, FR-W22, FR-W23 | T011, T014, T020, T034, T035, T037 |
| FR-W24 | T047, T048, T049, T050 |
| FR-W25 | T020, T024, T029, T048, T050 |
| FR-W26 | T010, T052, T053, T054, T055 |
| FR-W27 | T058, T059 |
| FR-W28 | T062, T063 |
| FR-W29 | T020, T026, T034, T065 |
| FR-W30 | T020, T024, T028 |
| FR-W31 | T046 (Netzwerk-Wächter in der vollen Suite), T069 |
| FR-W32 | T015, T017 |
| FR-W33 | T008, T020, T045, T068 |
| FR-W34 | T029, T030, T031, T032 |
| SC-026-01 | T020, T029 |
| SC-026-02 | T065 |
| SC-026-03 | T020, T034 |
| SC-026-04, SC-026-05 | T020, T029, T034, T065 |
| SC-026-06 | T002, T027 |
| SC-026-07 | T037 |
| SC-026-08 | T008, T045, T046, T068 |
| SC-026-09 | T020, T028 |
| Hilfe (Spec-Abschnitt) | T028, T033, T036, T051, T057, T061, T064, T067 |
