# Tasks: Tickern einfach (Spec 027)

**Input**: `spec.md`, `plan.md`, `research.md` (R-T1 bis R-T11), `data-model.md`, `quickstart.md`; Mockup https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3, Reiter "Papa tickert")

**Voraussetzung für alles**: Alle PRs von 025 und 026 sind gemerged. **Erste Aufgabe jedes PRs ist der Abgleich mit dem dann aktuellen `main`** (T001, T101, T201): Annahmen A1 bis A9 aus `plan.md` prüfen, Namen und Zeilen nachführen, `npm run build && npm run budget` messen.

**Konventionen**: Tests zuerst, sie müssen fehlschlagen (Constitution IV). Je Aufgabe nennt der Text die Dateien; am Ende steht in eckigen Klammern der **Typ** für das Modell-Routing: `[domain]`, `[status]`, `[gross]`, `[ui]`, `[e2e]`, `[hilfe]`, `[visual]`. `[P]` = parallelisierbar (andere Dateien, keine Abhängigkeit), `[US<n>]` = User Story. Szenario-ID im Testnamen: `027 US1-S1 …`. Fiktive Namen: Max, Ben, Tom, Leo, Maxi, Paul (Eltern: Paul, Anna; Trainer: Jonas). Keine Farbwerte außerhalb `tokens.css`.

**Hilfe (Constitution IX, Pflicht je Story im selben PR)**: Jedes Szenario-Präfix `027 US<n>` in einem Testnamen verlangt eine Quelle `027 US<n>` in einem Hilfe-Eintrag, sonst schlägt `scripts/check-help.ts` fehl. Antworten höchstens 600 Zeichen, höchstens drei "Siehe auch", Bezeichnungen wörtlich wie in der App (typografisches ’ in "Los geht’s"), nur fiktive Namen. Einträge, die 025/026 schon geändert haben, werden **ergänzt**, nicht aus `spec.md` kopiert (A8).

## Übersicht der PRs

| PR | Zweig | Stories | Aufgaben |
|---|---|---|---|
| 1 | `claude/redesign-027-us1-us2-blatt` | US1, US2, US5, US6 | T001 bis T031 |
| 2 | `claude/redesign-027-us4-dein-spiel` | US4 | T101 bis T117 |
| 3 | `claude/redesign-027-us3-torschuetze` | US3 | T201 bis T221 (mit Tor G1) |

Reihenfolge der Merges: PR 1, PR 2, PR 3 (gemeinsame Dateien: `help-entries.ts`, `app.css`, `eltern-tickern.spec.ts`, Referenzbilder, `spieltag/use-ticker.tsx`, `spieltag/eltern-spieltag.tsx`). Nach jedem Merge `git merge main` in die offenen Zweige (kein Force-Push).

---

## PR 1: `claude/redesign-027-us1-us2-blatt` (US1, US2, US5, US6)

### Abgleich und Grundlagen

- [x] T001 Abgleich mit `main`: Annahmen A1 bis A9 aus `plan.md` gegen den Stand nach 025/026 prüfen (Namen und Pfade von `tafel.ts`/`tafel.tsx`, `spieltag/spielseite.tsx`, `spieltag/use-ticker.tsx` (`tick`, `resume`, `menu`), Hilfe-Einträge, `tests/e2e/spieltag-helpers.ts`; **A2: kann die Spielseite ein Planspiel ohne Spiel öffnen?**), Änderungen in `plan.md` Abschnitt "Annahmen" und in den Pfaden dieser Aufgaben nachführen; `grep` über `tests/` nach `ticker-go`, `ticker-name`, `ticker-confirm`, `dash-tick`, `dash-missing`, `parent-back` neu ausführen; `npm run build && npm run budget` messen und in `research.md` R-T7 eintragen. Dateien: `specs/027-tickern-einfach/plan.md`, `research.md`. [ui]
- [x] T002 Gemeinsame E2E-Hilfen: Helfer aus `tests/e2e/eltern-tickern.spec.ts` (`trainer()`, `settle`, `latestState`, Eltern-Start) nach `tests/e2e/tickern-helpers.ts` lösen und auf `tests/e2e/spieltag-helpers.ts` aus 026 (`openSpieltag`, `tafel`, `zoom200`, `schmal`, `iphoneSe`) aufsetzen, nichts davon doppeln; neu `noMidWordBreak(locator)`, `expectTouchTarget(locator)` (≥ 64 × 64 pt), `startAsParent(page, name)` (Ticker-Knopf `tick-<plan-id>`, Spielseite, Blatt, "Los geht’s"). `eltern-tickern.spec.ts` importiert sie. Dateien: `tests/e2e/tickern-helpers.ts`, `tests/e2e/eltern-tickern.spec.ts`. [e2e]

### Tests zuerst (müssen fehlschlagen)

- [x] T003 [P] [US1] E2E `tests/e2e/tickern-einfach-us1.spec.ts`: `027 US1-S1` bis `US1-S9` (Block und Hauptknopf `rot-tief`/`on-rot`; Spielseite eines Planspiels ohne angelegtes Spiel; "Begann 12:30"; Ticker-Knopf öffnet die Spielseite und die Zurück-Geste führt zum Spieltag; Blatt öffnet über der Spielseite; Tickerzeile ersetzt den Block nach Meldung; "aus"; kein Netz; nicht heute/beendet; 200 % mit `zoom200` und `noMidWordBreak`). FR-T01 bis FR-T06. [e2e]
- [x] T004 [P] [US2] E2E `tests/e2e/tickern-einfach-us2.spec.ts`: `027 US2-S1` bis `US2-S13` (gemerkter Name mit "gemerkt", ohne Fokus und ohne Kadernamen; leerer Name mit Fokus und gesperrtem "Los geht’s" bei 1 und 21 Zeichen; Speichern erst mit "Los geht’s"; kein "Name ändern"; "Abbrechen" auch per Abdunkler und Escape; ohne Kader; "aus" mit "OK"; "tickert bereits" mit "Zuschauen" und "Abbrechen" ohne "Übernehmen"; kein Netz; "nicht mehr frei"; Selbst tickern mit "Neues Spiel" dann Blatt und "Trotzdem neues Spiel"; **Profil `iphone-se` 375 × 667 ohne Scrollen bis "Abbrechen" und 375 × 407 bis "Los geht’s"**; Dialog-Semantik mit Fokus). FR-T07 bis FR-T16, SC-027-09. [e2e]
- [x] T005 [P] [US5] E2E `tests/e2e/tickern-einfach-us5.spec.ts`: `027 US5-S1` bis `US5-S6` (Doppeltipp: ein Spiel, "Wird gestartet …"; zwei Handys innerhalb 2 s: eine Tafel, das zweite Blatt zeigt spätestens nach 3 s "Paul tickert bereits." mit "Zuschauen" und "Abbrechen"; Meldung vor dem Anpfiff; Netz weg nach dem Start: lokal weiter, Nachsenden in Reihenfolge; "Anpfiff" und "Spiel läuft schon" nebeneinander, je ≥ 64 pt, ohne Scrollen auf `iphone-se`; abgelöstes Handy zeigt "Anna tickert jetzt E1. Hier wird nur noch lokal erfasst."). FR-T38 bis FR-T41, SC-027-07. [e2e]
- [x] T006 [P] [US6] E2E `tests/e2e/tickern-einfach-us6.spec.ts`: `027 US6-S1` bis `US6-S4` (Trainer-Handy: "Selbst tickern" öffnet "Neues Spiel" ohne Blatt und Namensfrage; Trainer-Auswahl unverändert mit "Ohne Torschütze (8 s)", fünf Spalten, "Andere …"; Eltern-Handy: kein Zweitknopf, "Spiel übernehmen" nur im Menü "…" mit Rückfrage nach 025 FR-F35 Zeile "Spielmenü Eltern" und Namensfeld; ohne Netz oder bei "aus" kein Menü). FR-T42, FR-T43. [e2e]
- [x] T007 [P] [US1] Unit-Tests `tests/unit/free-game.test.ts`: `freeGameState` (alle Zeilen der Tabelle in `data-model.md`), `startSheetCase` (alle Fälle und Rangfolge), `foreignStart` (fremder früherer Stand, gleicher Name, Trainer, zu alter Stand, anderes Spiel). 100 % Branch-Coverage. [domain]
- [x] T008 [US2] Bestehende Tests anpassen, nicht abschwächen: `tests/e2e/eltern-tickern.spec.ts` Hilfe `tick()` und Tests `024 US1-S1…S6`, `024 US2-S1…S5`, `024 US2-S6`, `024 US3-S1…S4`, `024 US3-S3` auf den neuen Einstieg (Ticker-Knopf, Spielseite, Blatt `ticker-start`, Name im selben Blatt, `ticker-go`); Test `024 US1-S3` ("Name ändern", `ticker-rename`, `ticker-confirm`) **ersetzt** durch den Verweis auf `027 US2-S4`, weil das Szenario laut FR-T07 entfällt (im Commit begründen); Asserts "Wie heißt du?" und "Du tickerst … als …" entfallen aus denselben Gründen. `scorer-picker`-Zugriffe (`/Ohne/`) bleiben bis PR 3. [e2e]

### US1 Freie Spielseite

- [x] T009 [US1] `src/domain/free-game.ts` (neu): `freeGameState` (macht T007 grün für diesen Teil). Rein, ohne Zugriff auf Datenbank oder Uhr (Zeit als Parameter). [domain]
- [x] T010 [US1] `src/ui/screens/spieltag/free-game.tsx` (neu): Block "Noch niemand tickert" mit Text aus FR-T01, Hinweise für `off` und `offline` (FR-T03), Hauptknopf "Ich tickere dieses Spiel" (`rot-tief`, `on-rot`, volle Breite, ≥ 64 pt, unten fest, Block scrollt); Testkennungen `free-game`, `free-game-tick`; liegt im nachgeladenen Teil `spieltag/` (Import nur aus `spielseite.tsx`). Stil in `src/styles/spieltag.css` (026) bzw. `src/styles/app.css` `.free-game`. [ui]
- [x] T011 [US1] `src/ui/screens/spieltag/spielseite.tsx`, `src/ui/router.ts`, `spieltag/viewer-screen.tsx` (026): Block und Hauptknopf unter der Tafel einbinden, Plan-Kennung auflösen (A2: Route `…/tore/<Mannschaft>/<id>` auch für ein Planspiel ohne Spiel, Tafel mit `begins` und "–:–" nach 026 FR-W17), Block gegen Tickerzeile tauschen, sobald ein Stand ankommt (FR-T05, höchstens 10 s), Hauptknopf öffnet das Blatt über der Spielseite (US1-S4). [ui]
- [x] T012 [US1] `src/ui/screens/spieltag/use-ticker.tsx` (026): `tick(row)` und `missing` öffnen die Spielseite bzw. "Neues Spiel" statt `needName`/Bestätigungsblatt (FR-T06; Nachträge zu 026 FR-W21, US3-S8, US3-S10 in `specs/026-eltern-spieltag/spec.md` als Hinweis vermerken). Reste (`needName`, `once`, `startPlanned`, `busyWith`) in den Hook aus T016 überführen (A4); `live-dashboard.tsx` (Trainer-Bildschirm) bleibt unberührt. [gross]

### US2 und US5 Tickern-Blatt, Schutz vor Doppelstart

- [x] T013 [US2] `src/domain/free-game.ts`: `startSheetCase` und `foreignStart` (macht den Rest von T007 grün). [domain]
- [x] T014 [US2] `src/ui/components/ticker-start-sheet.tsx` (neu): Dialog mit Titel "<Mannschaft> gegen <Gegner> tickern", Feld "Dein Vorname (sehen alle, nicht den deines Kindes)", Marke "gemerkt", Kader-Kasten nur mit Anzahl (FR-T08), "Los geht’s", "Abbrechen"; Fälle `starting`, `off`, `busy`, `gone`, `offline` (`data-model.md`); `role="dialog"`, Titel als Name, Fokus ins Feld nur bei leerem Namen, Escape und Abdunkler wie "Abbrechen", Fokus zurück an den Auslöser (FR-T16); Testkennungen `ticker-start`, `ticker-start-name`, `ticker-start-squad`, `ticker-go`, `ticker-cancel`, `ticker-busy`, `ticker-busy-watch`, `ticker-busy-new`, `ticker-off-ok`, `ticker-gone-ok`; passt auf 375 × 667 und mit Tastatur auf 375 × 407. [ui]
- [x] T015 [US2] `src/ui/components/ticker-sheets.tsx`: `NameSheet` und `ConfirmSheet` entfernen; `BusySheet` ohne `onTake` und "Übernehmen" (A7); `TakeoverSheet` und `TickerText` unverändert. `src/styles/app.css` `.ticker-start`. [ui]
- [x] T016 [US2] `src/ui/screens/spieltag/use-ticker-start.ts` (neu): Hook mit gemerktem Namen, Fall des Blatts aus Board, Netz und Konfiguration (`startSheetCase`), `once`-Sperre (FR-T38), Start über `startPlanned`/`startGame`, Navigation per Ersetzen des Verlaufs (R-T10), Kader-Anzahl aus `viewerPlayers(board.squads, team)`; nur für `parent = !!parentPath && !trainer` (FR-T42). [ui]
- [x] T017 [US5] `src/platform/parent-ticker.ts`: `saveTickerName` erst bei "Los geht’s" (FR-T09); neu `discardStarted(id)` (löscht das eben angelegte Spiel **nur lokal**, kein Grabstein, stoppt den Sender, R-T5); `startGame` meldet sofort vor dem Anpfiff (FR-T11 unverändert). [status]
- [x] T018 [US5] `src/ui/screens/use-ticker-start.ts`: Wartefenster 3 s nach dem Anlegen, Erkennung mit `foreignStart`, Verlierer ruft `discardStarted` und zeigt `busy`; ohne Konflikt oder ohne Eintrag nach 3 s weiter in den Spielbildschirm (R-T5). Fällt die Erkennung bei der Umsetzung als nicht zuverlässig aus: Rückfall dokumentieren (Vorabprüfung mit `receiver.whenSettled(1500)`) und **Spec-Änderung FR-T39 an den Orchestrator melden**. [status]
- [x] T019 [US2] `src/ui/screens/parent-new.tsx`: "Weiter zum Anpfiff" öffnet das Blatt (Titel aus Formular), `NameSheet`-Pfad und `name === ''`-Prüfung entfernen, `busy` über das Blatt mit "Trotzdem neues Spiel", `late` führt weiter zu `/einstieg`; Text "Das Spiel steht gleich live im Spieltag, als <Name>." entfällt bzw. folgt der neuen Namensführung (Blatt). Zurück-Pfeil bleibt in PR 1 wie heute. [ui]
- [x] T020 [US6] Absicherung der Trainer-Pfade: Blatt und Namensfrage nie auf Trainer-Handys (`isTrainerDevice`), "Selbst tickern" auf Trainer-Handys öffnet `/neu` (Spec 015 US2) bzw. die Eltern-Fassung nur für Eltern; Spielseite ohne Hauptknopf auf Trainer-Handys (Absprache 028); macht T006 grün. Dateien: `spieltag/use-ticker-start.ts`, `spieltag/spielseite.tsx` (Trainer-Spielseite ohne Hauptknopf ist 028-Sache; 027 prüft nur, dass `freeGameState` für Trainer-Handys `none` liefert). [ui]

### Hilfe, Nachträge, visuell, axe

- [x] T021 [US1] [US2] [US5] [US6] Hilfe in `src/domain/help-entries.ts` (Bezeichnungen wörtlich, Quellen je Story): `eltern-tickern` ergänzt um den Weg "Ich tickere dieses Spiel" auf der Spielseite, Blatt mit Vorname ("nicht den deines Kindes", gemerkt), "Los geht’s", "Abbrechen", ohne "Wie heißt du?" und "Name ändern", Start braucht kurz Netz, "Spiel läuft schon" (Quellen `027 US1`, `027 US2`, `027 US5`); `wer-tickert` ergänzt um "Paul tickert bereits." im Blatt mit "Zuschauen" und "Abbrechen", Doppelstart gibt nie zwei Spiele, "Spiel übernehmen" nur im Menü "…" (Quellen `027 US2`, `027 US5`, `027 US6`); `spiel-aus-plan` ergänzt (Trainer: "Spiel nicht dabei? Selbst tickern" führt in "Neues Spiel", ohne Namensfrage und ohne Blatt, Quelle `027 US6`). Ältere Formulierungen "Wie heißt du?", "Du tickerst … als …", "Name ändern" kommen in keinem Eintrag mehr vor. `tests/unit/help-entries.test.ts` anpassen, falls Titel oder Reihenfolge ändern. Hilfe-Abdeckung grün (Constitution IX). [hilfe]
- [x] T022 [US1] [US2] Nachträge in älteren Specs vermerken (Hinweiszeilen "ersetzt durch 027 …", Inhalt der Specs sonst unverändert): `specs/024-eltern-tickern/spec.md` (US1-S1 bis S4 Einstieg und Blätter, US1-S8, FR-E05 für die Karte, FR-E09 Ort der Namensfrage, US3-S2 Name), `specs/026-eltern-spieltag/spec.md` (FR-W21, US3-S8, US3-S10, siehe FR-T06). [hilfe]
- [x] T023 [P] [US2] [visual] `tests/e2e/visual.spec.ts`: neue Vergleiche `tickern-blatt-hell/dunkel` (gemerkter Name, 12 Kinder) und `tickern-frei-hell/dunkel` (freie Spielseite) in allen drei Profilen; Referenzbilder aus dem CI-Lauf übernehmen. [visual]
- [x] T024 [P] [US1] [US2] axe in `tests/e2e/a11y.spec.ts` (hell und dunkel): Blatt in den Fällen `form`, `busy`, `off`, `offline`, freie Spielseite mit Hauptknopf und mit Hinweis (SC-027-10); Kontrastmatrix unverändert. [e2e]
- [x] T025 [P] [US2] [US5] SC-027-05/SC-027-06 als Messtests in `tickern-einfach-us2.spec.ts`: alle Bedienelemente von Blatt, freier Spielseite und "Abbrechen"/"OK" ≥ 64 × 64 pt über alle Profile; kein Umbruch mitten im Wort bei 200 %. [e2e]

### Abschluss PR 1

- [x] T026 Abgleich der Spec-Nachträge: `spec.md` FR-T04 ("ersetzt Spec 024 US1-S8 und FR-E05 für die Karte") mit dem tatsächlichen Stand von 026 abstimmen; Meldung an den Orchestrator, falls 026 die Karte schon entfernt hat (dann Formulierung "entfällt mit 026"). [hilfe]
- [x] T027 Hauptbundle nach der Änderung messen (`npm run build && npm run budget`), Ergebnis in `research.md` R-T7; **Chunk-Prüfung**: `grep -l "Noch niemand tickert\|Wird gestartet" dist/assets/*.js` darf **keine** Einstiegs-Datei (die in `dist/index.html` verlinkten Skripte) nennen; neue Teile (`spieltag/*`, `free-game`, Blatt, `own-games`) werden nur aus nachgeladenen Modulen importiert, nie aus `app.tsx`/`game.tsx`/`router.ts`; bei Zuwachs der Einstiegssumme: Ursache suchen und beheben, Budget **nicht** anheben. [ui]
- [x] T028 Selbstprüfung nach CLAUDE.md Schritt 8: `/code-review`, `/security-review`, Design-Check (`anthropic-skills:attila-design-check`, Modus "Frei") auf Blatt und freie Spielseite; Screenshots iPhone hell/dunkel (Blatt mit gemerktem Namen, Blatt leer, freie Spielseite, Fall "tickert bereits"). [visual]
- [x] T029 PR-Beschreibung nach Vorlage, Abschnitt "Design-Check", "Annahmen geprüft" (A1 bis A9) und Messwerte (Budget); Draft bis CI grün. [hilfe]
- [x] T030 `[P]` Hilfe gegenprüfen: alle Einträge aus `spec.md` Abschnitt "Hilfe" für US1, US2, US5, US6 vorhanden, Bezeichnungen wörtlich wie in der App. [hilfe]
- [x] T031 Lokale Prüfung nach CLAUDE.md "Lokal testen": `npm run check`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`; gezielt `npx playwright test tests/e2e/tickern-einfach-us1.spec.ts tests/e2e/tickern-einfach-us2.spec.ts tests/e2e/tickern-einfach-us5.spec.ts tests/e2e/tickern-einfach-us6.spec.ts tests/e2e/eltern-tickern.spec.ts`; volle Suite nur, wenn `spieltag/use-ticker.tsx` oder gemeinsame Komponenten übergreifend umgebaut wurden. [e2e]

---

## PR 2: `claude/redesign-027-us4-dein-spiel` (US4)

- [x] T101 Abgleich mit `main` (wie T001): A1 (Tafel), A5 (Statuszeile), Spieltag-Abschnitte und Filter aus 026, Reste von PR 1; `grep` nach `parent-back`, `Zum Spieltag`; Budget messen. Dateien: `plan.md`, `research.md`. [ui]

### Tests zuerst

- [x] T102 [P] [US4] E2E `tests/e2e/tickern-einfach-us4.spec.ts`: `027 US4-S1` bis `US4-S11` (Zurück-Pfeil mit Wort "Spieltag", ≥ 64 × 64 pt, Name "Zurück zum Spieltag", Tipp, Zurück-Geste und Zurück-Taste führen zum Spieltag, Spiel läuft und sendet weiter; "Dein Spiel" als erster Abschnitt mit Tafel, Rahmen `rot-tief` 3 pt, "Du tickerst", "Weiter tickern", ohne "Alle Tore"; nicht zusätzlich unter "Jetzt"/"Gleich", Filter blendet es nie aus; "Weiter tickern" ohne Rückfrage; vor dem Anpfiff nach 026 FR-W17; kein Netz mit Zeile aus 025; nach dem Schlusspfiff entfällt es und "Zum Spieltag" bleibt Hauptknopf; verlorenes lokales Spiel mit gemerktem Namen; 200 %; zwei Spiele kompakt; "Neues Spiel" mit Zurück-Pfeil "Spieltag"); SC-027-08. FR-T30 bis FR-T37. [e2e]
- [x] T103 [P] [US4] Unit-Tests `tests/unit/own-games.test.ts`: `ownGames` (beendet, übergeben, nicht sendend, Elfmeterschießen läuft, zwei Spiele neuestes zuerst), Fall `lost`, `ownTafel` (Phase, Stand, Marke, vor Anpfiff). 100 % Branch-Coverage. [domain]
- [x] T104 [US4] Bestehende Tests anpassen: `tests/e2e/eltern-tickern.spec.ts` Zeile `parent-back` (Text "Zum Spieltag" → Wort "Spieltag", Name "Zurück zum Spieltag"), Rückweg über dem Rückweg über den Tafel-Fuß "Weiter tickern" aus 026 (Ersatz: "Dein Spiel" und `own-game-resume-*`); `parent-back-end` bleibt. [e2e]

### Umsetzung

- [x] T105 [US4] `src/domain/own-games.ts` (neu): `ownGames`, `ownTafel` über `buildSnapshot` und `tafelOf` aus 026 (A1, R-T11); macht T103 grün. [domain]
- [x] T106 [US4] `src/ui/components/back-to-day.tsx` (neu, Hauptbundle, etwa 25 Zeilen): Zurück-Pfeil (Symbol und Wort "Spieltag", ≥ 64 × 64 pt, zugänglicher Name "Zurück zum Spieltag"); `src/ui/screens/parent-new.tsx` verwendet ihn (FR-T37). [ui]
- [x] T107 [US4] `src/ui/screens/game.tsx` Kopfzeile: für Eltern `BackToDay` links statt `parent-back` rechts, Menü-Knopf "Weitere Aktionen" 64 × 64 pt, `game--parent` an `<main>`; `src/styles/app.css` `.back-day`, `.game--parent` (Kopf 64 pt) und `body:has(.game--parent) { --nav-h: 0px }` (gibt die 56 pt frei, R-T1); `.parent-back` entfällt. `LivePill` und die Statuszeile aus 025 bleiben unberührt. [gross]
- [x] T108 [US4] `src/ui/screens/spieltag/dein-spiel.tsx` (neu, nachgeladen): Abschnitt "Dein Spiel" mit der gemeinsamen `Tafel` (`framed`, `mark` custom "Du tickerst", `foot` primary "Weiter tickern" ≥ 64 pt), `compact` bei mehreren Spielen, Zeile aus 025 bei "Kein Netz"/"verworfen" (FR-T33); Testkennungen `own-games`, `own-game-<id>`, `own-game-resume-<id>`. [ui]
- [x] T109 [US4] `src/ui/screens/spieltag/eltern-spieltag.tsx` (026): "Dein Spiel" als erster Abschnitt unter dem einmaligen Hinweis und dem Filter, über "Jetzt"; Filter blendet ihn nie aus; Spiele aus `ownGames` nicht zusätzlich unter "Jetzt"/"Gleich" (FR-T31); lokale Spiele über `listGames()` laden (Zugriff nur lesend); "Weiter tickern" ohne Rückfrage, bei verlorenem lokalen Spiel `takeOver` (FR-E14); Verweis auf Nachträge zu 026 FR-W23 (Hinweis in `specs/026-eltern-spieltag/spec.md`). [gross]
- [x] T110 [US4] `src/styles/app.css` `.own-game` (Abschnitt, kompakte Variante, Umbruch nur zwischen Wörtern, Tafel bei 200 % gestapelt wie 026). [ui]

### Hilfe, visuell, axe

- [x] T111 [US4] Hilfe in `src/domain/help-entries.ts`: neu `dein-spiel` "Wie komme ich zu meinem Spiel zurück?" (Thema Live-Spieltag, `parents: true`, Quelle `027 US4`, "Siehe auch" `eltern-tickern`, `eltern-dashboard`); `eltern-dashboard` ergänzt den Verweis; `eltern-tickern` ergänzt "‹ Spieltag" und "Weiter tickern"; `tests/unit/help-entries.test.ts` Liste der Eltern-Einträge um den neuen Titel ergänzen (Reihenfolge mit 026 abgestimmt, A8). Hilfe-Abdeckung grün. [hilfe]
- [x] T112 [P] [US4] [visual] `tests/e2e/visual.spec.ts`: `dein-spiel-hell/dunkel` (Spieltag mit "Dein Spiel") in allen Profilen; Referenzbilder aus dem CI-Lauf. Bestehende `dashboard-*` neu aufnehmen, falls der Abschnitt sie sichtbar ändert. [visual]
- [x] T113 [P] [US4] axe in `a11y.spec.ts`: Spielbildschirm der Eltern mit Zurück-Pfeil, "Dein Spiel", "Neues Spiel" der Eltern (hell und dunkel). [e2e]
- [x] T114 [P] [US4] Messtests SC-027-05/SC-027-06 in `tickern-einfach-us4.spec.ts`: Zurück-Pfeil, "Weiter tickern" und Menü ≥ 64 pt über alle Profile; kein Wortbruch bei 200 %. [e2e]

### Abschluss PR 2

- [x] T115 [US4] Nachträge in älteren Specs vermerken: `specs/024-eltern-tickern/spec.md` (FR-E15, US1-S5 "Zum Spieltag" in der Kopfzeile entfällt). [hilfe]
- [x] T116 Selbstprüfung (CLAUDE.md Schritt 8): `/code-review`, `/security-review`, Design-Check auf Eltern-Spielbildschirm und "Dein Spiel"; Screenshots iPhone hell/dunkel; Budget messen (`game.tsx` ist Hauptbundle, `back-to-day.tsx` etwa 0,2 KB) und in `research.md` R-T7 eintragen; PR-Beschreibung. [visual]
- [x] T117 Lokale Prüfung nach CLAUDE.md "Lokal testen": `npm run check`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`; gezielt `npx playwright test tests/e2e/tickern-einfach-us4.spec.ts tests/e2e/eltern-tickern.spec.ts tests/e2e/us2-layout-se.spec.ts`; volle Suite (`npm run e2e`) empfohlen, weil `game.tsx` (Kopfzeile, `--nav-h`) betroffen ist. [e2e]

---

## PR 3: `claude/redesign-027-us3-torschuetze` (US3)

### Abgleich und Prototyp

- [x] T201 Abgleich mit `main` (wie T001): A5 (Höhe der Statuszeile, Band), A6 (Rückgängig-Fenster), Zeilen in `game.tsx` nachführen; **`npm run build && npm run budget`**: bleibt weniger als 1 KB Luft, wird der Rückfall "Eltern-Hülle `game-parent.tsx`" (R-T7) als eigene Aufgabe T202 vorgezogen. [ui]
- [ ] T202 [ui] **nur bei Budget-Rückfall:** `src/ui/screens/game-parent.tsx` (neu, nachgeladen): `parentOff`, Kader-Kopie, `kaderAsText`, `tickerSpieltag`, `watchGame`-Anbindung aus `game.tsx` auslagern; `game.tsx` lädt bei `parent` nach (Muster `goal-editor-load.ts`); Verhalten unverändert, bestehende E2E bleiben grün. Dateien: `src/ui/screens/game.tsx`, `game-parent.tsx`. [gross]
- [x] T203 [US3] **Prototyp Höhenbudget (R-T1)**: Gerüst `src/ui/components/parent-picker.tsx` (nur Struktur und CSS: Kopfzeile 64 pt mit "Rückgängig" 64 × 64, Frage, Raster mit drei Spalten, Fußzeile) und `src/styles/app.css` (`.goal-zone--flat`, Tor-Leiste 64 pt, `.pp`), in `game.tsx` hinter `parentPath` angedockt (`flat`). Dazu E2E-Messung `tests/e2e/tickern-einfach-us3.spec.ts` "027 US3-S2 SC-027-04 Höhenbudget": Kader mit 12 Namen, Viewport 375 × 667 (lokal Chromium, in der CI Profil `iphone-se`), prüft: alle 12 Namen, Fußzeile und beide Tor-Knöpfe liegen vollständig im Bild, weder Seite noch Raster scrollen, in hell und dunkel; zusätzlich Messung mit 9 Namen und mit Band (Hilfsfunktion, die ein Band aus 025 simuliert). Ergebnis (Zahlen) in `research.md` R-T1 nachtragen. [e2e]
- [x] G1 **Entscheidungstor 12 oder 9**: Fällt die Messung im Profil `iphone-se` (WebKit, CI) mit 12 Namen durch, nacheinander Sparmaßnahmen (1) Innenabstand `space-1`, (2) Frage in die Kopfzeile (Textänderung an US3-S1 durch den Orchestrator melden), (3) Raster-Abstand 2 pt; hilft das nicht, gilt die Grenze **9** und der Orchestrator ändert FR-T25/US3-S2/SC-027-04 auf 9. Entscheidung samt Messwerten in `research.md` R-T1; die weiteren Aufgaben gelten für den gewählten Wert. (Nicht parallelisierbar, blockiert T213 bis T216.)

### Tests zuerst

- [x] T204 [P] [US3] E2E `tests/e2e/tickern-einfach-us3.spec.ts`: `027 US3-S1` bis `US3-S14` (angedocktes Feld mit Kopfzeile "Tor für Feuerbach E1 · 1:0", Minute, "Rückgängig" 64 × 64; Schritt 2 "Torschütze: Max · Wer hat vorgelegt?" ohne Max; "Weiß nicht (8 s)" und "Eigentor Gegner" gleich groß; "Keine / weiß nicht (5 s)"; Torliste "Max (Vorlage: Ben)" beim 1:0, Band aus 025 nach dem Schließen 10 s mit "Rückgängig"; Gegentor ohne Feld; Tor-Knopf bei offenem Feld zählt sofort und das Feld öffnet für das neue Tor bzw. schließt; Countdown 8 s und 5 s schließen wie "Weiß nicht"; 20 Namen: nur das Raster scrollt, Zeile "und 8 weitere · nach unten wischen", unterste Reihe angeschnitten, Screenreader liest alle; 200 %: 2 bzw. 1 Spalte, mindestens eine ganze Reihe, Fußzeile und Tor-Knöpfe bleiben; "Torschütze ändern"/"Vorlage ändern" aus der Torliste als Blatt mit Abdunkler und demselben Raster; ohne Kader zählt das Tor ohne Feld; Reihenfolge nach Spec 013). FR-T17 bis FR-T29, SC-027-03, SC-027-05, SC-027-06. [e2e]
- [x] T205 [P] [US3] Unit-Tests für die Vorlage als Text (R-T2, `data-model.md`): `tests/unit/goals.test.ts`/`assists.test.ts` (`canHaveAssist` mit Freitext-Torschützen eigener Tore, nicht bei Gegentor und Elfmeter; `setAssist`, `withValidAssist`, `assistLabel` mit `assistText`; Vorlage gleich Torschütze ungültig), `tests/unit/live-parent.test.ts` (Test "Vorlagen aus der Kopie entfallen" wird zu "Vorlage aus der Kopie wird Freitext"; Torschütze bleibt Freitext; Kinder ohne Kopie-Eintrag ergeben `null`), `live-snapshot.test.ts` (`assistText` erscheint als `assist`), `live-takeover.test.ts` (`textScorers` stellt `assistText` wieder her), `export.test.ts` (gültig und ungültig, ohne Feld bleibt gültig), `share-text.test.ts` ("Max (Vorlage: Ben)"). 100 % Branch-Coverage. [domain]
- [x] T206 [P] [US3] Unit-Test `undoAfterClose` (R-T6) in `tests/unit/goal-steps.test.ts` (neu): Fenster beginnt beim Schließen neu, nicht wenn das Tor entfernt oder ersetzt ist, nur für Eltern. [domain]
- [x] T207 [US3] Bestehende Tests anpassen: `tests/e2e/eltern-tickern.spec.ts` (`getByTestId('scorer-picker').getByRole('button', { name: /Ohne/ })` → `scorer-skip` mit "Weiß nicht"; `024 US4-S3` "scorer-picker count 0" unverändert); Trainer-Tests (`vorlagen.spec.ts`, `spielablauf-us2.spec.ts`, `us3-torschuetze.spec.ts`, `kader-sortierung.spec.ts`, `spiel-korrigieren.spec.ts`, `live-einfach-us2.spec.ts`, `a11y.spec.ts`) bleiben **unverändert** und müssen grün bleiben. [e2e]

### Umsetzung

- [x] T208 [US3] Domain (macht T205 grün): `src/domain/types.ts` (`Goal.assistText`), `src/domain/goals.ts` (`canHaveAssist`, `setAssist`, `withValidAssist`, `assistLabel`), `src/domain/live-parent.ts` (`kaderAsText` Vorlage → `assistText`), `src/domain/live-snapshot.ts` (`assistOf`), `src/domain/live-takeover.ts` (`textScorers`), `src/domain/export.ts` (`isGoal`). Hauptbundle-Zuwachs messen (je wenige Zeilen). [domain]
- [x] T209 [US3] `src/ui/components/goal-steps.ts`: `undoAfterClose`; `src/ui/screens/game.tsx`: Effekt beim Schließen des Felds für Eltern (R-T6). [domain]
- [x] T210 [US3] `src/ui/components/parent-picker.tsx` ausbauen (aus T203): beide Schritte mit Titel und Untertitel, Kopfzeile "Tor für <Mannschaft> · <Stand>" mit Minute und "Rückgängig", Raster nach Spec 013 (`squadPlayers`/`activePlayers` ohne gelöschte; bei Schritt 2 ohne den Torschützen), Nummer klein über dem Namen, Fußzeilen mit Countdown-Beschriftung ("Weiß nicht (8 s)", "Keine / weiß nicht (5 s)"), "Eigentor Gegner"; Spaltenfall 3/2/1 bei großer Schrift, Umbruch nur zwischen Wörtern; Höhe "ganze Reihen und eine halbe" und Zeile "und <n> weitere · nach unten wischen" (R-T4); Blatt-Variante ohne `until` mit Abdunkler und "Abbrechen" (FR-T28); gleiche Testkennungen wie `ScorerPicker` plus `pick-grid`, `pick-more`. [ui]
- [x] T211 [US3] `src/ui/components/goal-editor.tsx`: Prop `parent`; im Schritt `scorer`/`assist` bei `parent` `ParentPicker` statt `ScorerPicker`; Vorlage-Folgeschritt über `settings.features.assists` (für Eltern jetzt immer an); Schließen, Countdown und `until` unverändert. [ui]
- [x] T212 [US3] `src/ui/screens/game.tsx` (Brennpunkt, siehe `plan.md`): `adjust` mit `assists: true` für Eltern, Flag `flat`, Klasse `goal-zone--flat`, Prop `parent` an `GoalEditor`; `src/styles/app.css` `.goal-zone--flat` (Tor-Leiste 64 pt, "TOR" und Name in einer Zeile, Name höchstens zwei Zeilen), Raster, Fußzeile; `design/README.md` Zeile "Torschützen-Auswahl" um die flache Tor-Leiste bei offenem Feld auf Eltern-Handys ergänzen (Begründung: Spec 021 FR-W11). [gross]
- [x] T213 [US3] Höhenbudget am echten Bauteil bestätigen (SC-027-04): T203-Test läuft grün im Profil `iphone-se` und lokal Chromium; mit Band scrollt das Raster; Browser-Leisten dokumentiert. Nach G1 anpassen. [e2e]
- [x] T214 [US3] Vorlage am Tor in der Torliste und im Teilen-Text prüfen (`goal-list.tsx`, `share-text.ts`): zeigt "Max (Vorlage: Ben)" (Spec 009 FR-V06); Live-Stand `assist` erscheint im Spieltag (026 Torliste "Vorlage Ben"). [ui]

### Hilfe, visuell, axe

- [x] T215 [US3] Hilfe in `src/domain/help-entries.ts` (umgesetzt als neuer Eltern-Eintrag `torschuetze-eltern`, siehe Spec-Abschnitt Hilfe; `torschuetze` und `vorlage` bleiben für Trainer unverändert): `torschuetze` (als Elternteil erscheint der ganze Kader in drei Spalten, "Weiß nicht", "Eigentor Gegner", Gegentor ohne Auswahl, schließt nach 8 Sekunden, Torliste für später; Quelle `027 US3`), `vorlage` (Eltern werden immer gefragt, "Keine / weiß nicht", nach 5 Sekunden von selbst; Trainer über die Einstellung; Quelle `027 US3`), `vorlage-aendern` prüfen; Antworten höchstens 600 Zeichen; Hilfe-Abdeckung grün. [hilfe]
- [x] T216 [P] [US3] [visual] `tests/e2e/visual.spec.ts`: `tickern-feld-hell/dunkel` (12 Namen, Schritt 1 und Schritt 2) im Profil `iphone-se` und den anderen; Referenzbilder aus dem CI-Lauf. [visual]
- [x] T217 [P] [US3] axe in `a11y.spec.ts`: Feld Schritt 1 und 2 und Blatt aus der Torliste (hell und dunkel); Raster als Gruppe mit Namen (SC-027-10). [e2e]

### Abschluss PR 3

- [x] T218 [US3] Nachträge in älteren Specs vermerken: `specs/021-spielablauf/spec.md` (FR-W10, FR-W11, FR-W31 gelten für Eltern-Handys mit dem neuen Raster, flache Tor-Leiste), `specs/019-spielbildschirm-anzeigetafel/spec.md` (FR-A23 für die Dauer des Felds auf Eltern-Handys), `specs/009-vorlagen/spec.md` (FR-V05 Freitext-Torschütze, `assistText`), `specs/024-eltern-tickern/spec.md` (R-E5 "Vorlagen fragt die Eltern-Fassung nicht ab" entfällt). [hilfe]
- [x] T219 Hauptbundle messen (`npm run build && npm run budget`), Ergebnis in `research.md` R-T7; Zuwachs gegenüber T201 darf das Budget nicht reißen (sonst T202). [ui]
- [x] T220 Selbstprüfung (CLAUDE.md Schritt 8): `/code-review`, `/security-review`, Design-Check auf Feld Schritt 1 und 2, flache Tor-Leiste; Screenshots iPhone hell/dunkel (12 Namen, 20 Namen, große Schrift); PR-Beschreibung mit Messwerten und G1-Entscheidung. [visual]
- [x] T221 Lokale Prüfung nach CLAUDE.md "Lokal testen": `npm run check`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`; gezielt `npx playwright test tests/e2e/tickern-einfach-us3.spec.ts tests/e2e/eltern-tickern.spec.ts tests/e2e/us2-layout-se.spec.ts tests/e2e/vorlagen.spec.ts tests/e2e/spielablauf-us2.spec.ts`; **volle Suite** (`npm run e2e`), weil `game.tsx` und gemeinsame Domain betroffen sind. [e2e]

---

## Abhängigkeiten und Reihenfolge

- **Vorbedingung**: 025 und 026 vollständig gemerged. T001, T101, T201 sind die ersten Aufgaben ihres PRs und blockieren alles andere.
- **PR 1**: T002 vor T003 bis T008; Tests (T003 bis T008) vor Umsetzung (T009 bis T020); T009/T013 (Domain) vor T010 bis T020; T017 vor T018; T014 bis T016 vor T019 und T020; Hilfe T021 vor "Hilfe-Abdeckung grün".
- **PR 2**: nach PR 1; T103/T105 (Domain) vor T108 und T109; T106 und T107 unabhängig davon; T107 vor PR 3.
- **PR 3**: nach PR 2 (Kopf 64 pt und freie Navigationsleiste); T203 (Prototyp) vor G1; G1 vor T213 bis T216; T205 vor T208; T209 und T210 nach T203.
- **Parallelisierbar** (andere Dateien): T003 bis T007, T023 bis T025, T102 bis T103, T112 bis T114, T204 bis T206, T216 und T217.

## Abdeckung: Anforderung → Aufgaben

| Anforderung | Aufgaben |
|---|---|
| FR-T01 bis FR-T05 | T003, T007, T009, T010, T011 |
| FR-T06 | T003, T012, T022 |
| FR-T07 bis FR-T10 | T004, T014, T015, T016, T017 |
| FR-T11 | T005, T016, T017 |
| FR-T12, FR-T13 | T004, T007, T013, T014, T015 |
| FR-T14 | T004, T019 |
| FR-T15, FR-T16 | T004, T014, T025 |
| FR-T17 bis FR-T22 | T204, T208, T210, T211 |
| FR-T23 | T204, T212 |
| FR-T24, FR-T25 | T203, T204, T212, T213, G1 |
| FR-T26, FR-T27 | T204, T210 |
| FR-T28 | T204, T210, T211 |
| FR-T29 | T004, T204 |
| FR-T30 bis FR-T35 | T102, T103, T105, T108, T109 |
| FR-T36, FR-T37 | T102, T106, T107 |
| FR-T38 bis FR-T41 | T005, T017, T018 |
| FR-T42, FR-T43 | T006, T020 |
| FR-T44 bis FR-T46 | T025, T114, T204, T217 (Messtests), je Story axe und Begriffsprüfung in den E2E-Tests (kein "Dashboard", "Zuschauer-Link") |
| SC-027-01 | T003, T004 (Tipps zählen) |
| SC-027-02 | T004 |
| SC-027-03 | T204 |
| SC-027-04 | T203, T213, G1 |
| SC-027-05, SC-027-06 | T025, T114, T204 |
| SC-027-07 | T005 |
| SC-027-08 | T102 |
| SC-027-09 | T004 |
| SC-027-10 | T024, T113, T217 |
| Hilfe (Spec-Abschnitt "Hilfe") | T021, T111, T215 |
