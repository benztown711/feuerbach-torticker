# Tasks: Trainer-Start, Zuschauen und Live für Eltern (Spec 028)

**Input**: `spec.md`, `plan.md`, `research.md` (R-S1 bis R-S8, R-Q1 bis R-Q3, R-B1), `data-model.md`, `quickstart.md`; Mockup https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3)

Tests zuerst, sie müssen fehlschlagen (Constitution IV). Szenario-ID `028 USn-Sm` am Anfang des Testnamens (ältere IDs dahinter, wo ein Test ein altes Szenario ersetzt). Hilfe-Einträge im selben PR (Constitution IX). Fiktive Namen Max, Ben, Tom, Leo, Maxi, Paul; Trainer "Jonas". Format: `T<nr> [P] [US<n>] Beschreibung (Dateien) [Typ]`. Typen für das Modell-Routing: `[domain]`, `[status]`, `[gross]`, `[ui]`, `[e2e]`, `[hilfe]`, `[visual]`. `[P]` = parallel möglich (andere Dateien). Das Hauptbundle (Einstiegs-Skripte, heute 59,84 von 60 KB gzip) darf nicht wachsen: jede Aufgabe, die `start.tsx` oder `app.tsx` berührt, endet mit `npm run build && npm run budget`.

Lokal im Cloud-Container: `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium` (dann nur Profil `android`); der visuelle Vergleich und die WebKit-Profile laufen in der CI.

## PR 1 · `claude/redesign-028-us1-us2-start` (US1 + US2)

Entwicklung: US1 ab Merge von 026 PR 1 (Tafel), US2 ab Merge von 026 PR 2; Merge nach 026 PR 2 und 025.

### Abgleich und Prototyp

- [x] T001 [US1] *(Ergebnis: plan.md "Stand PR 1")* **Abgleich mit dem aktuellen `main`** (erste Aufgabe des PR): Annahmen A1 bis A6 aus plan.md prüfen (`src/ui/components/tafel.tsx` und `src/domain/tafel.ts` mit `compact`, `foot`, `line`, `label`; `src/ui/screens/spieltag/spielseite.tsx` und `src/ui/components/spielmenue.tsx` mit `items`; `TakeoverSheet` in `src/ui/components/ticker-sheets.tsx` und Wortlaut 025 FR-F35; `tests/e2e/spieltag-helpers.ts` mit `zoom200`/`schmal`; 025 F6 für das Kennzeichen "Live"); `git log -p origin/main -- src/ui/components/start-offers.tsx src/platform/live-watch.ts`; Basismessung `npm run build && npm run budget`; Abweichungen in plan.md (Tabelle "Nach Merge prüfen") und in dieser Datei nachtragen; Testkennungen der 026-Tafel notieren. (`plan.md`, `tasks.md`) [ui]
- [x] T002 [US1] *(Ergebnis: plan.md "Stand PR 1", research.md R-S1: 208 pt statt 184 pt)* **Höhenprototyp** mit der echten Tafel (Kompaktform) in einem Wegwerf-Prototyp im Scratchpad (nicht im Repo): Breiten 375, 393 und 188 CSS-Pixel (200 %), Fälle: normal, zweizeilige Warnzeile "Trainer Jonas tickert · Seit 35 Min keine Meldung vom Spielfeld", Namen "FV Zuffenhausen II", Stand "10:9", Sammeltafel mit zwei langen Zeilen, Offline-Zeile. Ziel: höchste Tafel ≤ 216 pt bei 375 pt Breite. Ergebnis in `research.md` R-S1 eintragen; passt es nicht, den Orchestrator informieren (Spec-Frage Festlegung 5) und die Höhe des Platzhalters als maßgeblich festhalten. (`research.md`) [ui]

### US1 Tests zuerst

- [x] T003 [P] [US1] Unit `tests/unit/start-board.test.ts`: `028 US1-S2 S7 S8 S9 S10 S18`, FR-C01, C05, C06, C08, C11: keine/eine/zwei/drei laufende Spiele anderer Handys, Reihenfolge des Spieltags, höchstens zwei Zeilen "<Heim> <Stand> <Gast> · <Minute>", Zählung "n läuft/laufen", eigenes Spiel ausgeschlossen, abgegebenes eigenes Spiel eingeschlossen, nicht angepfiffen/beendet/Vortag ausgeschlossen, alle Mannschaften auch ohne Senderecht; 100 % Branches (muss vor T010 fehlschlagen) [domain]
- [x] T004 [P] [US1] Unit `tests/unit/live-watch.test.ts` (erweitern): `shareStartWatch` mit Referenzzähler (drei Nutzer, ein Empfänger, Stopp beim letzten `release`), `view()` liefert `null` bis `loaded && relay === 'live'` einmal zutraf, danach bei Offline `offline: true` mit `liveAt`, kein Empfänger ohne Kopplung (`028 US1-S11 S12 S13`, FR-C09, C10) [status]
- [x] T005 [P] [US1] Komponententest `tests/component/start-head.test.tsx`: Platzhalter (Tafel und Sammeltafel mit längstem Beispielinhalt) ohne `id` und `data-testid`, `aria-hidden`, `inert`, `visibility: hidden`; Bereich "Läuft gerade", Knopfname beginnt mit "Zuschauen: "; kein Bedienelement in einem anderen; keine `aria-live`-Region (`028 US1-S16`, FR-C12, C02) [e2e]
- [x] T006 [US1] E2E-Hilfen `tests/e2e/start-layout.ts` (Lage und Größe von `btn-new-game`, `start-follow`, `start-live-quick`, Höhe von `.start__head`; Zustände Wappen, einzelne Tafel, Sammeltafel herstellen und wieder auflösen mit `sendAs`/`liveSnap`/`createLive`) und Positionstest in `tests/e2e/trainer-start.spec.ts`: `028 US1-S3 US1-S14` und SC-028-01: Abweichung **0 pt** zwischen Wappen, Tafel und Sammeltafel, auch beim Wechsel ohne Neuladen (A sendet, A beendet), bei Standardschrift und mit `zoom200` (188 × 334); `028 US1-S15` "Tafel, Neues Spiel, Spiele verfolgen, Eltern live zuschauen lassen ohne Scrollen sichtbar" nur bei Standardschrift (iPhone SE), bei 200 % Erreichbarkeit durch Scrollen, hell und dunkel [e2e]
- [x] T007 [US1] E2E `tests/e2e/trainer-start.spec.ts` (Inhalt): `028 US1-S1` (Wappen, Reihenfolge der Tabelle "Start-Angebote"), `US1-S2` (Marke "Live", "2. Halbzeit · 14'", Mannschaften, "2:1", "Paul tickert · gerade aktualisiert", Knopf "Zuschauen" ≥ 64 pt), `US1-S4` (kein "E2 übernehmen", auch nicht nach 35 Min; Warnzeile mit Funkloch-Symbol), `US1-S5` ("Trainer Jonas tickert", ohne Namen, ohne Kennzeichen), `US1-S6` ("Zuschauen" öffnet die Spielseite), `US1-S9` (eigenes Spiel: Wappen, "Spiel fortsetzen: SKV Rutesheim"), `US1-S10` (Tafel verschwindet ohne Neuladen), `US1-S17` (übrige Angebote unverändert, Rückfrage unter "Neues Spiel"), `US1-S18` (Unterzeile "Unser Spieltag · E1, E2 · 1 läuft"/"· 2 laufen", ohne Empfang ohne Zusatz) [e2e]
- [x] T008 [P] [US1] E2E `tests/e2e/trainer-start.spec.ts` (Rest): `028 US1-S7 US1-S8` (Sammeltafel "2 Spiele laufen"/"3 Spiele laufen", zwei Zeilen, "Zum Spieltag"), `US1-S11` (Netz weg: "Keine Verbindung · Stand von 12:04 Uhr", "Zuschauen" bedienbar, Netz zurück ohne Neuladen), `US1-S12` (Start ohne Netz: Wappen, Knöpfe sofort bedienbar), `US1-S13` (nur gemerkter Link, ohne Spieltag, neu ausgestellt: nie Tafel, **kein** `websocket`-Ereignis, Netzwerk-Wächter), `US1-S14` (200 %: gestapelt, ohne Phasenzeile, Sammeltafel ohne Stand-Zeilen, Umbruch nur zwischen Wörtern), `US1-S16` (Screenreader-Namen, keine Ansage bei Standänderung), axe hell und dunkel für Tafel und Sammeltafel [e2e]
- [x] T009 [US1] Bestehende Tests umstellen `tests/e2e/startbildschirm.spec.ts` nach der Tabelle in plan.md ("Bestehende Tests"): `018 US2-S1 S2 S3 S5`, `018 US2-S4 S6 S7 S8`, `018 US2-S9 US1-S3`, axe-Test, Zeilen 41, 47, 86 (kein Test fällt weg: der Name trägt alte und neue ID); `tests/component/live-start.test.tsx` prüfen [e2e]

### US1 Umsetzung

- [x] T010 [US1] `src/domain/start-board.ts` (neu): `startBoard`, `followCount` (macht T003 grün, 100 % Branch-Coverage) [domain]
- [x] T011 [US1] `src/platform/live-watch.ts`: `shareStartWatch` (Referenzzähler), `StartWatch.view(localIds)`; `StartWatch.offers` und `StartWatch.takeover` entfernen (macht T004 grün) [status]
- [x] T012 [US1] `src/ui/components/start-head.tsx` (neu, nachgeladen) und `src/styles/start-head.css`, `src/main.tsx`: Grid-Zelle, Platzhalter, Tafel in Kompaktform mit `foot` "Zuschauen", Zeile "Keine Verbindung · Stand von <hh:mm> Uhr", Sammeltafel mit eigener Container-Abfrage ("Zum Spieltag" öffnet bis PR 3 den vorhandenen Bildschirm `#/live-spieltag/dashboard`), Wappen als Rückfall; nur Tokens (macht T005, T006, T007 teilweise grün) [ui]
- [x] T013 [US1] `src/ui/screens/start.tsx` (Hauptpaket): Behälter `.start__head`, Nachladen von `start-head` nur für gekoppelte Handys (`settings.live` ohne `retired`), sonst unverändert [ui]
- [x] T014 [US1] `src/ui/components/start-offers.tsx` ("<Mannschaft> übernehmen", Stand-Zeile, Rückfrage-Blatt, `ask`/`busy`/`takeover` entfernen; Karte "VON ELTERN GETICKERT" auf `shareStartWatch`) und `src/ui/components/live-start.tsx` (Unterzeile "· n läuft", geteilter Empfänger); nicht mehr genutzte Regeln in `src/styles/app.css` entfernen (macht T007, T008, T009 grün) [ui]
- [x] T015 [US1] Hauptbundle messen: `npm run build && npm run budget`; Einstiegssumme darf gegenüber T001 nicht wachsen; wächst sie, im selben PR ein Einstiegsmodul auslagern (R-B1, Abstimmung mit dem Orchestrator) [ui]

### US2 Tests zuerst

- [x] T016 [P] [US2] Unit `tests/unit/watch-share.test.ts`: `028 US2-S5` FR-C16: Zwischenstand-Text eines Live-Stands gleich dem eines gleichen lokalen Spiels (`buildShareText` mit `now`), Torschützen wie in der Torliste, kein Spiel wird gespeichert; 100 % Branches [domain]
- [x] T017 [P] [US2] Unit `tests/unit/router.test.ts`: `parseHash` für `#/live-spieltag/tore/<Mannschaft>/<Spiel-ID>/<von>` (`start`, `spieltag`, ungültig) [e2e]
- [x] T018 [US2] E2E `tests/e2e/trainer-zuschauen.spec.ts`: `028 US2-S1` bis `US2-S18` einschließlich `US2-S12a` (Spielseite mit Satz, Pfeil und Browser-Zurück vom Start; die Herkunft "Spieltag" von US2-S2 testet T071, weil der Spieltag der App bis PR 3 noch der alte Bildschirm ist, Menü mit "Stand als Text teilen" und "Spiel übernehmen" ≥ 64 pt, "Schließen" ohne Scrollen auf dem iPhone SE, Rückfrage mit Namen, Trainer mit und ohne Namen, "Ein anderes Handy", 5 Minuten Stille, Teilen mit und ohne Teilen-Menü, Übernehmen mit laufender Uhr und Tor, abgegebenes Handy zeigt "Trainer Jonas tickert jetzt E2. Hier wird nur noch lokal erfasst.", Abbrechen, Offline, nur Zuschauen ohne Senderecht, beendet ohne Menü, freies Spiel ohne "Ich tickere dieses Spiel", Spiel endet bei offenem Blatt, zwei Handys gleichzeitig (Übergabezähler), eigenes übernommenes Spiel zurückholen, kein "Fehler melden", 200 %, Dialog und Fokus, Tor-Hinweise ohne Ton und Vibration); SC-028-02 (1 Tipp zur Spielseite, 4 Tipps bis zum übernommenen Spiel); axe hell und dunkel für Seite, Menü, Rückfrage [e2e]

### US2 Umsetzung

- [x] T019 [US2] `src/domain/watch-share.ts` (neu): `watchShareText` (macht T016 grün) [domain]
- [x] T020 [US2] `src/ui/router.ts` (Route `liveWatch`), `src/ui/app.tsx` (`Lazy`, ohne Navigationsleiste); Hauptbundle messen (macht T017 grün) [ui]
- [x] T021 [US2] `src/ui/screens/spieltag/trainer-watch.tsx` (neu, nachgeladen): Empfänger aus `Settings.live`, Spielseite aus 026, Menü-Einträge, Satz, Pfeil, Übernehmen über `takeoverGame` und `putGame`, Teilen über `shareText`; ist `spielseite.tsx` nach T001 nicht als Komponente mit Props nutzbar, die Seite in `src/ui/screens/spieltag/` zu einer Komponente herausziehen (Eltern-Verhalten unverändert, 026-Tests bleiben grün) [ui]
- [x] T022 [US2] Rückfragen und Beschreibung nach 025 FR-F35 (Zeile 3 Beschreibung, Zeile 1 Rückfrage; Fälle Name, Trainer mit und ohne Namen, "Ein anderes Handy", 5 Minuten Stille, "Das Spiel ist beendet. Übernehmen geht nicht mehr.", Offline-Hinweis "Keine Verbindung. Übernehmen geht erst wieder mit Verbindung.") über `TakeoverSheet` bzw. dünnen Aufruf in `trainer-watch.tsx`; Abweichung zu US2-S6 steht in plan.md "Nötige Spec-Änderungen" (macht T018 grün) [ui]

### Hilfe, Nachträge, Referenzbilder

- [x] T023 [US1] [US2] Hilfe (Constitution IX): `spiel-zuschauen` neu (Thema Live-Spieltag, Quellen `028 US1`, `028 US2`), `spiel-uebernehmen` (Start-Knopf entfällt, Weg "Zuschauen", "…", "Spiel übernehmen", Rückfrage mit Namen), `navigation` ("zum Zuschauen oder um die Spiele zu verfolgen"), `spiele-verfolgen` (nur Sätze zu "· 1 läuft" und Verweis); Antworten ≤ 600 Zeichen, Bezeichnungen wörtlich; `tests/unit/help-entries.test.ts` anpassen (`src/domain/help-entries.ts`) [hilfe]
- [x] T024 [P] [US1] Nachträge in älteren Specs: `specs/018-startbildschirm/spec.md` (US2 und FR-004 "E2 übernehmen" am Start entfallen, FR-001 Reihenfolge, SC-002; E3 bleibt), kurzer Verweis auf 028 [hilfe]
- [x] T025 [US1] [visual] Test in `tests/e2e/visual.spec.ts`: `start-tafel-hell` und `start-tafel-dunkel` (Start mit einer Tafel, deterministische Daten, Uhren fest); Referenzbilder (6) nach dem ersten CI-Lauf aus dem Artefakt `playwright-report-<profil>-<n>` (`*-actual.png`) übernehmen und einchecken (`tests/e2e/visual.spec.ts`, `tests/e2e/visual.spec.ts-snapshots/`) [visual] *(Test angelegt; die Referenzbilder erzeugt die CI, lokal nicht)*
- [x] T026 [US1] Lokale Prüfung nach CLAUDE.md "Lokal testen": `npm run check` (inkl. Bundle-Budget und Hilfe-Abdeckung), `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`, gezielt `npx playwright test tests/e2e/trainer-start.spec.ts tests/e2e/trainer-zuschauen.spec.ts tests/e2e/startbildschirm.spec.ts`; volle Suite nicht nötig außer bei Änderungen an Navigation und Service Worker; Selbstprüfung (`/code-review`, `/security-review`, Design-Check, Screenshots hell und dunkel) macht der Orchestrator [e2e]

## PR 2 · `claude/redesign-028-us4-us6-eltern` (US4 + US5 + US6 ohne US6-S6)

Entwicklung sofort (unabhängig von 025 und 026); Merge beliebig, nur `help-entries.ts` und Referenzbilder nacheinander.

### Abgleich und Abhängigkeiten

- [x] T040 [US4] **Abgleich mit dem aktuellen `main`**: Zustand von `src/ui/screens/live.tsx`, `new-game.tsx` (025), `src/domain/help-entries.ts`; Basismessung `npm run build && npm run budget`; `npm install --save-exact lean-qr@2.7.4` und `npm install --save-dev --save-exact jsqr@1.4.0` (Lizenzen MIT und Apache-2.0, Begründung R-Q1); prüfen, dass `lean-qr` nur in einem nachgeladenen Chunk landet (`vite build`, Chunk-Liste, Einstiegssumme unverändert); Annahmen im plan.md nachtragen (`package.json`, `package-lock.json`, `plan.md`) [ui]

### Tests zuerst

- [x] T041 [P] [US4] Unit `tests/unit/qr-path.test.ts`: `028 US4-S7 US4-S8` FR-C39: `qrPathData` (Ruhezone von vier Modulen, Randmodule, leere und volle Zeilen), `integerModuleWidth` (≥ 260 pt, ganze Gerätepixel, Faktoren 1, 2, 2,625, 3, Version 12 bis 14, kleiner Platz); 100 % Branches [domain]
- [x] T042 [P] [US5] Unit `tests/unit/kader-status.test.ts`: `028 US5-S2 S3 S4 S5 S6 S7 S8` FR-C44, C45, C48: alle Zustände der Folge aus R-S4 (aus, verteilt, wird verteilt, nicht geteilt, kein Kader, Kein Netz mit offener Änderung, Stand unklar), Zeit-Texte (unter 1 Min, 59 Min, heute, gestern, früher), Mannschaft unbekannt, Echo älter und jünger als erwartet; 100 % Branches [domain]
- [x] T043 [P] [US6] Unit `tests/unit/help-begriffe.test.ts`: `028 US6-S4` SC-028-05, FR-C53, C55: kein `title`, `answer` oder `steps` der Trainer-Einträge aus der Liste der Spec (`spiel-laeuft-schon`, `tor-nachtragen`, `uhr-korrigieren`, `naechstes-spiel`, `vorlage-teilen`, `spiel-korrigieren`, `andere-spiele`, `spiele-verfolgen`, `eltern-tickern-aus`, `kopplung-beenden`, `spiel-vorabend`) enthält "Dashboard" oder "Zuschauer-Link" (die Eltern-Einträge `eltern-home`, `letzte-spiele` ändert 026; der Test wird erst nach deren Merge auf alle Einträge ausgeweitet, damit PR 2 unabhängig mergen kann); `keywords` der betroffenen Einträge behalten "dashboard" und "zuschauer-link" [hilfe]
- [x] T044 [US4] E2E-Hilfe `tests/e2e/qr-helpers.ts` (`decodeQr`: Screenshot, `jsQR` per `addScriptTag`, Dekodierung im Browser) und `tests/e2e/live-fuer-eltern.spec.ts` (US4): `028 US4-S1` (Reihenfolge, kein "Dashboard ansehen"), `US4-S2` (Satz, einziger Hauptknopf, Zweitknopf mit Symbol, ≥ 64 pt), `US4-S3` (Teilen wie bisher ohne Live-Schalter), `US4-S4` bis `US4-S6` (Blatt, **Dekodierung liefert exakt die Adresse aus `recorded().shares`**, Flugmodus ohne Anfrage an Dritte, Service Worker aktiv und `setOffline`), `US4-S7` (dunkel: dunkle Module auf hellem Grund, Ruhezone), `US4-S8` (iPhone SE ≥ 260 pt breit, quadratisch, "Schließen" ohne Scrollen), `US4-S9` (200 %), `US4-S10` (Beschriftung, Dialog, Fokus), `US4-S11` bis `US4-S13` (Lead-Handy, ohne Live-Spieltag, neu ausgestellt), `US4-S14` (kein Bedienelement im anderen, alle ≥ 64 pt); Dekodierung mit Standardtitel (325 Zeichen), 40-Umlaute-Titel (413 Zeichen); axe hell und dunkel [e2e]
- [x] T045 [US5] E2E `tests/e2e/live-fuer-eltern.spec.ts` (US5): `028 US5-S1` (Karte außerhalb "Für Trainer", ganze Zeile Schalter ≥ 64 pt, Vorgabe an) bis `US5-S14`: Kader-Status mit Dienst-Attrappe (Kader 12 Kinder geteilt, Kopie vor 2 Minuten: "Ticker sehen den Kader (12) · vor 2 Min verteilt"), nicht geteilt mit "Kader verteilen" (öffnet Blatt mit vorangekreuztem Kader, teilt den Trainer-Link nicht), "wird verteilt …" und danach verteilt **spätestens nach 10 s** (SC-028-06), Kein Netz (`relay.fail`), Aus und An mit Meldungen, jüngste Änderung gilt, Hinweis im Blatt, 200 %, "Für Trainer" ohne den Schalter; "verteilt" erscheint nie ohne Kopie beim Dienst [e2e]
- [x] T046 [US6] E2E `tests/e2e/begriffe.spec.ts`: `028 US6-S1` bis `US6-S5`: Tabelle "Sichtbare Begriffe" im neuen Wortlaut (`new-game.tsx`, `live.tsx` mit allen Zeilen, `settings.tsx`, `live-others.tsx` für Screenreader), `Live im Spieltag` mit unveränderter Hilfezeile, "Spiele verfolgen" und "Live für Eltern" unverändert, Hilfe-Suche "Dashboard" findet "Wie verfolge ich die Spiele …?" [e2e]
- [x] T047 [US4] Bestehende Tests anpassen nach plan.md ("Bestehende Tests", PR 2): `live-einfach-us2.spec.ts` (104, 113, 282), `live-us3.spec.ts` (48, 422 bis 437 nur Wortlaut), `startbildschirm.spec.ts` (57), `eltern-tickern.spec.ts` (322 bis 351), `a11y.spec.ts` (150 bis 165), `erster-start-us4.spec.ts` (222), `hilfe*.spec.ts` und `tests/unit/help-entries.test.ts` (kein Test fällt weg, `Zählung main.page .btn--primary` bleibt 1) [e2e]

### Umsetzung

- [x] T048 [P] [US4] `src/domain/qr-path.ts` (neu): `qrPathData`, `integerModuleWidth` (macht T041 grün) [domain]
- [x] T049 [P] [US5] `src/domain/kader-status.ts` (neu): `kaderStatus`, `distributedAt` (macht T042 grün) [domain]
- [x] T050 [US5] `src/platform/squad-sync.ts`: `copyView()` und `onCopies(cb)` aus dem Empfänger von `syncTrainer` (Datenquelle `board.squads`, `relay`); keine Änderung am Senden [status]
- [x] T051 [US4] `src/ui/components/qr-sheet.tsx` (neu, eigener Chunk): `lean-qr` mit `correction.L` als Minimum und Maximum, `qrPathData`, `<svg role="img" aria-label="QR-Code mit dem Link für Eltern">`, Breite aus `integerModuleWidth`, Adresse aus `viewerLinkUrl(live)`, Blatt "Eltern scannen und sind dabei", "Schließen"; Chunk-Größe und Einstiegssumme messen (macht T044 teilweise grün) [ui]
- [x] T052 [P] [US4] [US5] `src/ui/components/invite-card.tsx`, `src/ui/components/parent-switch-card.tsx` (neu) und `src/styles/invite.css`, `src/main.tsx`: Karten, Statuszeilen, "Kader verteilen" unter der Zeile, `--qr-dark`/`--qr-light` je Theme aus `ink`/`surface`, nur Tokens [ui]
- [x] T053 [US4] [US5] `src/ui/screens/live.tsx` umbauen: `Overview` mit Karte "Eltern einladen" und Karte "Eltern dürfen tickern" vor "Für Trainer", `DashboardButton` für Organisator entfernen, `LeadInfo` mit Karte "Eltern einladen" und "Spieltag ansehen", Status über `copyView`/`onCopies`/`kaderStatus` (macht T044, T045 grün) [gross]
- [x] T054 [US5] `SquadShareSheet` in `src/ui/screens/live.tsx`: Hinweis "Alle mit dem Trainer-Link sehen diese Vornamen und Rückennummern. Eltern sehen sie nur beim Tickern, solange „Eltern dürfen tickern“ für die Mannschaft an ist." (FR-C51) und Vorauswahl des Kaders der Mannschaft für "Kader verteilen" ohne Trainer-Link teilen (FR-C47) [ui]
- [x] T055 [P] [US6] Wortlaut nach der Tabelle "Sichtbare Begriffe": `src/ui/screens/new-game.tsx` ("Live im Spieltag"), `src/ui/screens/live.tsx` (Beschriftungen, Meldung nach "Titel ändern", Rückfrage "Mannschaft entfernen", Lead-Hinweis, Titel-Blatt), `src/ui/screens/settings.tsx`, `src/ui/components/live-others.tsx` (macht T046 grün) [ui]
- [x] T056 [US4] [US5] [US6] Hilfe: `eltern-qr` neu (Quelle `028 US4`), `eltern-zuschauen`, `eltern-tickern-aus` (Schalter direkt auf "Live für Eltern", Status, "Kader verteilen", "Spieltag"), `trainer-kader`, `andere-spiele`, `spiele-verfolgen` (nur das Wort "Dashboard", PR 3 schreibt Titel und Inhalt neu), `spiel-laeuft-schon`, `tor-nachtragen`, `uhr-korrigieren`, `naechstes-spiel`, `vorlage-teilen`, `spiel-korrigieren`, `kopplung-beenden`, `spiel-vorabend` (Wortlaut, Quellen `028 US4`, `028 US5`, `028 US6`); `keywords` behalten "dashboard", "zuschauer-link"; Antworten ≤ 600 Zeichen (macht T043 grün) (`src/domain/help-entries.ts`, `tests/unit/help-entries.test.ts`) [hilfe]
- [x] T057 [P] [US4] Nachträge in älteren Specs: `specs/020-live-einfach/spec.md` (FR-E13 "Dashboard ansehen", FR-E14 Inhalt von "Für Trainer"), `specs/024-eltern-tickern/spec.md` (US4-S1 Ort des Schalters), `specs/006-live-spieltag/spec.md` (FR-L17 Dashboard heißt "Spieltag") [hilfe]
- [x] T058 [US4] Bundle messen: `npm run build && npm run budget`; Einstiegssumme unverändert gegenüber T040, Chunk `qr-sheet` mit `lean-qr` separat (Größe in research.md R-Q1 nachtragen) [ui]
- [x] T059 [US4] [visual] Tests `live-eltern-hell/dunkel` und `qr-blatt-hell/dunkel` in `tests/e2e/visual.spec.ts` (Standardtitel, feste Daten); 12 Referenzbilder nach dem ersten CI-Lauf aus dem Artefakt übernehmen (`tests/e2e/visual.spec.ts-snapshots/`) [visual]
- [x] T060 [US4] Lokale Prüfung: `npm run check`, `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`, gezielt `npx playwright test tests/e2e/live-fuer-eltern.spec.ts tests/e2e/begriffe.spec.ts tests/e2e/live-einfach-us2.spec.ts tests/e2e/eltern-tickern.spec.ts tests/e2e/a11y.spec.ts`; Selbstprüfung macht der Orchestrator [e2e]

## PR 3 · `claude/redesign-028-us3-spieltag` (US3 + US6-S6)

Entwicklung ab Merge von 026 PR 3 (US4 bis US7); Merge nach PR 1.

- [x] T070 [US3] **Abgleich mit dem aktuellen `main`**: Trainer-Modus in `src/ui/screens/spieltag/` (Annahmen A7, A8), Stand von 027 ("Dein Spiel"), 025 F6 (Kennzeichen "Live"), Nutzung der Exporte von `live-dashboard.tsx` (`grep GoalSound DashRecent DashPlan`); Basismessung `npm run build && npm run budget`; Ergebnis in plan.md nachtragen [ui]
- [x] T071 [US3] E2E `tests/e2e/trainer-spieltag.spec.ts`: `028 US3-S1` bis `US3-S13` (Kopf "‹ Start", Titel "Spieltag", Unterzeile, Abschnitte, Leiste mit markiertem "Spiel", ohne "Ton", "Teilen", Hilfe, ohne "Ich tickere dieses Spiel", "Selbst tickern" öffnet "Neues Spiel", "Alle Tore" öffnet "Zuschauen" mit "‹ Spieltag" (hier auch der zweite Teil von US2-S2: Pfeil und Browser-Zurück führen zum Spieltag), eigene Tafel "Du tickerst" mit "Weiter tickern", offline, nur gemerkter Link ohne "…", neu ausgestellt, unter der Woche, 200 % und iPhone SE, "Vorbei", Spielbildschirm ohne Tipp auf "Live" zum Spieltag mit Zeile "andere Spiele"); axe hell und dunkel; `028 US6-S6` (Seitentitel "Spieltag", Titel des Live-Spieltags als Anlass) [e2e]
- [x] T072 [US3] Bestehende Tests migrieren (Zusicherung für Zusicherung auf die Kennungen des Trainer-Spieltags; nichts wird gestrichen): `spieltag-sicher-us1.spec.ts:43`, `live-einfach-us3.spec.ts:320`, `erster-start-us1.spec.ts:179`, `live-us3.spec.ts:429 bis 437` (`nav-game` statt `nav-more`), `eltern-tickern.spec.ts:401`, `live-einfach-us5.spec.ts:136,159,166,190`, `startbildschirm.spec.ts:49,87,225` [e2e]
- [x] T073 [US3] `src/ui/components/nav-bar.tsx`: `TAB_OF.liveDash = 'game'` [ui]
- [x] T074 [US3] Trainer-Modus des Spieltags (`src/ui/screens/spieltag/trainer-spieltag.tsx` oder Props an `eltern-spieltag.tsx`/`viewer-screen.tsx` nach T070): Kopf, Filter, Abschnitte, Tafeln mit "Alle Tore", eigenes Spiel "Du tickerst", "Spiel nicht dabei? Selbst tickern" → `/neu`, Statuszeile offline; `src/ui/app.tsx` `loadAppDashboard` darauf umstellen; `src/ui/screens/live-dashboard.tsx` löschen (oder nur noch genutzte Exporte behalten, nach `grep`); Hauptbundle messen (macht T071 und T072 grün) [gross]
- [x] T075 [P] [US3] Hilfe: `spiele-verfolgen` (Titel "Wie verfolge ich die Spiele eines Spieltags?", Spieltag in der App, Leiste, Verweis auf `spiel-zuschauen`, Quellen `028 US1`, `028 US3`), `andere-spiele` falls noch offen; `src/styles/app.css`: nicht mehr genutzte `dash-*`-Regeln des Trainer-Bildschirms entfernen, soweit keine andere Stelle sie nutzt (`src/domain/help-entries.ts`, `src/styles/app.css`) [hilfe]
- [x] T076 [P] [US3] Nachträge: `specs/024-eltern-tickern/spec.md` (US4-S5 Zweitknopf auf den Karten entfällt zugunsten des Menüs, 026 FR-W34) [hilfe]
- [x] T077 [US3] Bundle messen: `npm run build && npm run budget`, Einstiegssumme nicht größer als in T070; Entfernen von `live-dashboard.tsx` darf sie nur verkleinern [ui]
- [ ] T078 [US3] Lokale Prüfung: `npm run check`, `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`, gezielt die in T072 genannten Specs und `trainer-spieltag.spec.ts`; wegen Navigation und gemeinsamer Komponenten **volle Suite** `npm run e2e` (Profil `android`, rund 4 Minuten); Selbstprüfung macht der Orchestrator [e2e]

## Abdeckung (Anforderung zu Aufgaben)

| Anforderung | Aufgaben |
|---|---|
| FR-C01, FR-C08 | T003, T007, T010, T012 |
| FR-C02 | T005, T006, T012, T013 |
| FR-C03, FR-C04 | T003, T007, T012 |
| FR-C05 (Sammeltafel) | T003, T008, T012 |
| FR-C06 | T003, T007, T010 |
| FR-C07 | T007, T009, T014 |
| FR-C09, FR-C10 | T004, T008, T011, T012 |
| FR-C11 | T003, T007, T014 |
| FR-C12 | T005, T008, T012 |
| FR-C13 bis FR-C15, FR-C17, FR-C18, FR-C19, FR-C21 | T018, T021, T022 |
| FR-C16 | T016, T018, T019, T021 |
| FR-C20, FR-C20a, FR-C22, FR-C24, FR-C25, FR-C27 | T018, T021 |
| FR-C23 | T071, T074 |
| FR-C26 | T018, T021 |
| FR-C28 bis FR-C33a | T071, T072, T073, T074 |
| FR-C34, FR-C35, FR-C41, FR-C42 | T044, T047, T052, T053 |
| FR-C36, FR-C37, FR-C38, FR-C39, FR-C40 | T041, T044, T048, T051, T058 |
| FR-C43, FR-C46, FR-C47, FR-C49, FR-C50, FR-C52 | T045, T052, T053, T054 |
| FR-C44, FR-C45, FR-C48 | T042, T045, T049, T050 |
| FR-C51 | T045, T054 |
| FR-C53 bis FR-C55 | T043, T046, T055, T056, T071 |
| FR-C56, FR-C57 | T006, T008, T018, T044, T045, T071 (Größen, axe, 200 %, iPhone SE) |
| FR-C58 | alle (Netzwerk-Wächter in den E2E-Tests; T008, T044 prüfen ausdrücklich) |
| SC-028-01 | T006 |
| SC-028-02 | T018 |
| SC-028-03 | T006, T071 (Standardschrift; 200 % laut plan.md "Nötige Spec-Änderungen") |
| SC-028-04 | T044 |
| SC-028-05 | T043, T046 |
| SC-028-06 | T042, T045 |
| SC-028-07 | T008 |
| SC-028-08 | T008, T018, T044, T045, T071, T015, T058, T077 |
| Constitution IX (Hilfe je User Story) | T023 (US1, US2), T056 (US4 bis US6), T075 (US3) |
