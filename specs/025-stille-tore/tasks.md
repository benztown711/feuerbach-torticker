# Tasks: Stille Tore verhindern (Spec 025, Sofort-Fix)

**Input**: `spec.md`, `plan.md` (PR-Schnitt, Brennpunkte), `research.md` (R-01 bis R-12), `data-model.md`, `quickstart.md`; Mockup Version 3, Reiter „Sofort-Fix“

**Regeln**: Tests zuerst, sie müssen vor der Umsetzung fehlschlagen (Constitution IV). Jeder E2E-Test trägt seine Szenario-ID im Namen („025 US1-S3 …“). Zeitgrenzen mit `page.clock`, nie mit echten Wartezeiten (SC-025-08). Kein Test wird abgeschwächt. Hilfe im selben PR (Constitution IX). Nur Tokens aus `design/` (`rot-hell`, `rot-text`, `ink-muted`, `ink`, `surface`), keine Farbwerte außerhalb `tokens.css`. Fiktive Namen: Paul, Max, Ben, Leo, Tom, Maxi; Trainer „Jonas“.

**Format**: `- [ ] T### [P?] [US?] Beschreibung (Dateien) [Typ]`. [P] = parallel möglich (andere Dateien, keine offene Abhängigkeit). Typen für das Modell-Routing (orchestrierung.md Abschnitt 4): `[domain]` src/domain mit 100 % Branch-Coverage (Sonnet · high), `[status]` Sender/Empfänger/Statusmodell/Echo (Opus · medium), `[gross]` Umbau `game.tsx` (Opus · medium), `[ui]` Komponenten (Sonnet · medium), `[e2e]` (Sonnet · medium), `[hilfe]` (Haiku · medium), `[visual]` Referenzbilder (Haiku · low).

---

## PR 1: `claude/redesign-025-us1-lokal` (US1 und US6, P0-Fix zuerst)

Ziel: Jedes lokale Spiel sagt es laut (Band, „nur hier“, Meldeband), alle Rückfragen nennen den Namen. Keine Änderung an Sender oder Verbindung. Das Band zeigt bis PR 3 den Zweitknopf „Was kann ich tun?“ (öffnet die Hilfe, F20), PR 3 ersetzt ihn durch „Eltern-Link einfügen“. Zwischenstand: gesendete Spiele zeigen das neue Meldeband ohne Satz, `LivePill` bleibt bis PR 2.

### Grundlagen PR 1

- [x] T001 [P] Unit-Tests rot: `localKind` (Handy ohne Kopplung: jedes nicht beendete Spiel lokal; Trainer: Mannschaft nicht im Spieltag, Kopplung neu ausgestellt; `game.live === false` bzw. `livePrivate` = bewusst lokal; übernommen = nicht lokal; Eltern-Spiel, das gesendet wird = nicht lokal; beendet bzw. Elfmeterschießen beendet = kein Band), `goalFlash` („Tor Feuerbach, 1:0. Nur auf diesem Handy.“, Torschütze „Tor Max, …“, Gegner „Tor TSV Musterstadt, 0:1. …“, bewusst lokal ohne Satz, Stand in Heim:Gast auch bei Auswärtsspiel), Marke „nur hier“ an jedem nicht entfernten Tor eines lokalen Spiels, keine Marke bei bewusst lokal (`tests/unit/ticker-status.test.ts`) [domain]
- [x] T002 `localKind`, `goalFlash`, `scoreLine`, `localMarks` umsetzen, schlank (liegt im Hauptbundle, R-09), macht T001 grün, 100 % Branch-Coverage (`src/domain/ticker-status.ts`) [domain]
- [x] T003 [P] Unit-Tests rot: `tickerWho` (Name; „Trainer Jonas“; „Trainer“ ohne Namen; null ohne `by` und ohne `tr`), Wortlaute FR-F35 Zeilen 1, 2 (mit/ohne Namen, 5-Minuten-Fall „Von Paul kommt seit 7 Min nichts. …“ und „Von einem anderen Handy kommt seit 7 Min nichts. …“), 5, 6, 7; kein Text enthält „Das andere Handy“, „ er “ oder „ sie “ (`tests/unit/live-parent.test.ts`, `tests/unit/takeover-text.test.ts`) [domain]
- [x] T004 `tickerWho` in `src/domain/live-parent.ts`; Wortlaut-Funktionen in `src/domain/takeover-text.ts` (macht T003 grün, 100 % Branch-Coverage) [domain]

### US1: Ein lokales Spiel sagt es laut (P1)

**Unabhängiger Test**: frisches Handy ohne Kopplung, „Neues Spiel“ gegen FV Zuffenhausen, Anpfiff, Tor: Band, „nur hier“, Meldeband.

- [x] T005 [P] [US1] Helfer: Spiel ohne Kopplung starten, Trainer-Handy mit Spieltag „Unser Spieltag“ (E1, E2) und Spiel der E3, Eltern-Handy übernommen (aus `eltern-tickern.spec.ts` herausgelöst, dort nichts ändern) (`tests/e2e/stille-tore-helpers.ts`) [e2e]
- [x] T006 [US1] E2E rot: 025 US1-S1 (ohne Knopf, FR-F03), S2, S3 (Neuladen), S4, S5, S6 (Band ohne Knopf), S7 (kleine Kennzeichnung bei „Nicht live senden“ und bei „Live aufs Dashboard“ aus; kein „nur hier“), S8 (Kopplung während des Spiels, Spec 020 FR-E09: Band weg), S12 (abgelöstes Eltern-Handy: kein Band, „Nur noch lokal erfasst“ per Text), S13 (iPhone SE: Tor-Flächen ≥ 64 pt und ganz sichtbar, Band ≤ 88 px; 200 %: untereinander, nur Torliste scrollt), S14 (Hell/Dunkel, axe), S15 (Lesereihenfolge Band vor Spielstand, „nur hier“ als „nur auf diesem Handy“ ausgesprochen); Netzwerk-Wächter: Handy ohne Kopplung verbindet sich nicht (`tests/e2e/stille-tore-us1.spec.ts`) [e2e]
- [x] T007 [US1] Nachgeladenes Modul mit `LocalBand` (Telefon-Symbol als Linien-Icon, „Nur auf diesem Handy.“ fett, „Eltern sehen dieses Spiel nicht.“, Fläche `rot-hell`, Rand `rot-text`, nicht schließbar, Platz für den Knopf aus PR 3, bei Standardschrift ≤ 88 px, ab 200 % Text und Knopf untereinander, Umbruch nur zwischen Wörtern) und `LocalTag` (Telefon-Symbol und „Nur auf diesem Handy“, ohne Rand, `ink-muted`); Klassen `.local-band`, `.local-tag` nur mit Tokens (`src/ui/components/ticker-ui.tsx`, `src/styles/app.css`) [ui]
- [x] T008 [P] [US1] Optionale Eigenschaft `marks` (je Tor-Kennung Symbol und Wort, `aria-label` „nur auf diesem Handy“), als nicht klickbarer Teil der Torzeile, keine verschachtelten Bedienelemente; Klasse `.goal-mark` (`src/ui/components/goal-list.tsx`, `src/styles/app.css`) [ui]
- [x] T009 [US1] Spielbildschirm: `ticker-ui` beim Öffnen vorab laden (Muster `share-sheet`, Zeile ~183); Band bzw. kleine Kennzeichnung direkt nach `</header>` (vor dem Block `parent-as`), solange `localKind` es verlangt, in jedem Zustand bis Schlusspfiff bzw. Ende des Elfmeterschießens; `marks` an `GoalList`; Text von `messages.goal` (Zeile ~617) aus `goalFlash` (gesendete Spiele vorerst ohne Satz, R-11); macht T006 grün (`src/ui/screens/game.tsx`) [gross]
- [x] T010 [US1] Bestehende Tests mit altem Meldeband anpassen: `tests/e2e/spielablauf-us2.spec.ts:115`, `tests/e2e/spielbildschirm-us1.spec.ts:58` („Tor TSV Musterstadt, <Heim:Gast>. Nur auf diesem Handy.“); prüfen, dass `us2-layout-se.spec.ts`, `spielbildschirm-us3.spec.ts` (019 US3-S4/S5) und `a11y.spec.ts` **unverändert** grün sind (R-08) [e2e]
- [x] T011 [US1] Hilfe: neu `nur-auf-diesem-handy` „Warum steht „Nur auf diesem Handy“ in meinem Spiel?“ (Thema `live`, Ursachen, „nur hier“, Hinweis auf „Nicht live senden“; noch **ohne** „Eltern-Link einfügen“, folgt in T055), Quelle „025 US1“; `eltern-home` ergänzt um den ersten Satz zur Home-Bildschirm-App und „Link für Eltern“ statt „Zuschauer-Link“, Quellen „006 US3“, „025 US1“; Hilfe-Abdeckung grün (`src/domain/help-entries.ts`) [hilfe]

### US6: Die Rückfrage „übernehmen“ nennt den Namen (P2)

**Unabhängiger Test**: Paul (Eltern) tickert E2; Trainer-Start „E2 übernehmen“ sagt „Paul erfasst nur noch für sich.“

- [x] T012 [P] [US6] E2E rot: 025 US6-S1, S2, S3 (Stand ohne `by`, per `sendAs`), S6 (Zeile 5), S7 (Zeile 6), S8 (Zeile 7, mit und ohne Namen), S10 (kein „Das andere Handy“, kein „er“/„sie“ im ganzen Übernehmen-Ablauf), S11 (SE, 200 %, beide Themes); zusätzlich „025 FR-F35 Zeile 2 Karte (bis 026)“ ohne Szenario-ID (US6-S4/S5 prüfen 026 und 028) (`tests/e2e/stille-tore-us6.spec.ts`) [e2e]
- [x] T013 [US6] Wortlaute einsetzen, macht T012 grün: Start-Rückfrage nur der Satz (Zeilen ~177-180, Name mit `ticker-tag`) in `src/ui/components/start-offers.tsx`; Zeile 5 in `src/ui/screens/new-game.tsx` (~820-830); Zeile 6 Rückfall in `src/ui/screens/spielplan.tsx` (~815); Zeile 2 in `TakeoverSheet` mit neuer Eigenschaft `team` (`src/ui/components/ticker-sheets.tsx`); in `src/ui/screens/live-dashboard.tsx` **nur** der `TakeoverSheet`-Aufruf (~979-985: `who` ohne Rückfall, `team={entry.snap.team}`; liegt `useTicker` schon in `src/ui/screens/spieltag/use-ticker.tsx` (026 PR 2), dort); Zeile 7 in `hints.handedOver` (`src/ui/screens/game.tsx` ~596-599) [ui]
- [x] T014 [US6] Bestehende Tests anpassen: `tests/e2e/startbildschirm.spec.ts:125`, `tests/e2e/live-us6.spec.ts:57` und `:158`, `tests/e2e/spielplan-us2.spec.ts:159`, `tests/e2e/eltern-tickern.spec.ts:187` (neuer Wortlaut statt „Paul sieht, dass du übernommen hast.“) [e2e]
- [x] T015 [US6] Hilfe: `spiel-uebernehmen`, `wer-tickert` geändert (Name in der Rückfrage, „Ein anderes Handy“, „Trainer Jonas“), Quelle „025 US6“ ergänzt (`src/domain/help-entries.ts`) [hilfe]

### Abschluss PR 1

- [x] T016 [visual] Referenzbilder `tests/e2e/visual.spec.ts-snapshots/spiel-*` (12 Dateien, drei Profile) aus dem CI-Lauf im Playwright-Image übernehmen und prüfen, dass nur Band und Marken neu sind [visual]
- [x] T017 Größe messen: `npm run build && npm run budget` < 60 KB gzip (Ausgang 59,8 KB); liegt es darüber, Teile von `game.tsx` nachladen (R-09), nie das Budget anheben; Wert im PR vermerken [ui]
- [x] T018 Lokale Prüfung (CLAUDE.md „Lokal testen“): `npm run check`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`; gezielt `npx playwright test tests/e2e/stille-tore-us1.spec.ts tests/e2e/stille-tore-us6.spec.ts tests/e2e/us2-layout-se.spec.ts tests/e2e/spielbildschirm-us3.spec.ts tests/e2e/a11y.spec.ts` [e2e]

---

## PR 2: `claude/redesign-025-us2-status` (US2, US3, US4 ohne US4-S8)

Ziel: Ehrliche Statuszeile in zwei Stufen mit Echo-Prüfung, „Kein Netz“, „Senden klappt gerade nicht“, verworfene Tore; `LivePill` entfällt (F6). Startet nach dem Merge von PR 1.

### Grundlagen PR 2

- [x] T019 [P] Unit-Tests rot für `tickerView`: jede Zeile des Statusmodells (Rang 1 bis 7, Wortlaute, Tönung), jede Übergangsregel; Marken nach F4 („sichtbar“ nur am jüngsten Tor, frühere ohne Marke bzw. „wartet“/„gesendet“/„nicht sichtbar“); n und S (Tore, deren Kennung nicht in `ack.goals` steht; „Änderungen warten“ bei n = 0); „Dieses Spiel ist noch nicht im Spieltag“ ohne `ack`; Zeitgrenzen an der Kante 19,9/20, 29,9/30, 59,9/60 s; offene Sendung mit gleichem Inhalt zählt nicht (F16); „sichtbar“ nie bei `config: 'unknown'`, nie ohne `echoAt ≥ ack.firstAt`, nie bei abweichendem `currentKey` (SC-025-02); Trainer nie Rang 2 (FR-F33); R-04a; `settled`, `announce`, Sätze des Meldebands, `band` (`tests/unit/ticker-status.test.ts`) [domain]
- [x] T020 `tickerView` laut `data-model.md` (Eingabe `TickerInput`, Ausgabe `TickerView`), Konstanten `ECHO_WAIT_MS = 20_000`, `JUST_CONFIRMED_MS = 60_000`, 30 s aus `WAIT_AFTER_MS`; macht T019 grün, 100 % Branch-Coverage (`src/domain/ticker-status.ts`) [domain]
- [x] T021 [P] Unit-Tests rot: Hinweise `waiting` und `parentOff` im Meldeplatz; ein Tor-Meldeband hat 10 s Vorrang, danach kehrt das Band zurück (US4-S2) (`tests/unit/message-slot.test.ts`) [domain]
- [x] T022 Meldeplatz erweitern, macht T021 grün (`src/domain/message-slot.ts`) [domain]
- [x] T023 [P] Unit-Tests rot für den Sender: `progress(gameId)` (pending mit Inhaltsschlüssel und `since`, `ack`); Bestätigungs-Eintrag `torticker-ack:<gameId>` mit den Feldern aus `data-model.md` („`firstAt` ändert sich nicht bei Herzschlag oder Wiederholung“, „Einträge älter als 48 Stunden oder ohne Spiel löscht der Senderstart“, Schreibfehler ignoriert); `online` löst sofort einen Versuch aus; Start sendet jedes heute gespielte, gesendete Spiel mit abweichendem Inhalt nach, auch beendete (R-03); endgültige Ablehnung (4xx) gilt als bestätigt (`tests/unit/live-sender.test.ts`) [status]
- [x] T024 Sender umsetzen, macht T023 grün; `status`/`statusFor` bleiben (`src/platform/live-sender.ts`) [status]
- [x] T025 [P] Unit-Tests rot: `GameWatch.loaded()` (false bis `hello` samt Meldungen geprüft), `GameWatch.entry(gameId, team)` (Stand dieses Spiels nach Filter) (`tests/unit/live-watch.test.ts`) [status]
- [x] T026 `loaded()` und `entry()` in `watchGame`, macht T025 grün (`src/platform/live-watch.ts`) [status]
- [x] T027 [P] Netzzustand: `isOnline()`, `onNetChange(cb)` über `navigator.onLine` und `online`/`offline` (`src/platform/net.ts`) [status]
- [x] T028 [P] Dienst-Attrappe: Schalter `echo` (bei `false` annehmen und speichern, nicht an offene Verbindungen verteilen) (`tests/e2e/relay.ts`) [e2e]

### US2: Ehrlicher Status in zwei Stufen (P1)

**Unabhängiger Test**: Eltern-Handy P tickert E1, Handy Z zeigt den Spieltag; „Wird gesendet“, „Gesendet“, „Im Spieltag sichtbar“; mit `relay.echo = false` bleibt „Gesendet“.

- [x] T029 [P] [US2] E2E rot: 025 US2-S1 bis S17 (S6 mit `relay.echo = false`; S7 Echo vor Konfiguration; S12 Herzschlag nach 3 Min und Rückkehr in die App ohne Änderung; S13 Endstand nach Schlusspfiff bei offenem Bildschirm; S14 Trainer „du tickerst als Trainer Jonas“ bzw. „… als Trainer“, kein `live-pill`; S15 Abwesenheit von „bei allen“, „angekommen“, „alle sehen“; S16 Live-Region `polite`, je Stufe und Stand höchstens eine Ansage; S17 SE, 200 %, Hell/Dunkel, Statuszeile ≤ 56 px bei Standardschrift) (`tests/e2e/stille-tore-us2.spec.ts`) [e2e]
- [x] T030 [US2] `StatusLine` (Symbol, zwei Zeilen, `aria-live="polite"`, Rang 2 `assertive`, neutral bzw. `rot-hell`; nur Ticker-Name, nie Kindernamen, FR-F39), Klassen `.ticker-status`, `.ticker-status--alert` nur mit Tokens (`src/ui/components/ticker-ui.tsx`, `src/styles/app.css`) [ui]
- [x] T031 [US2] Spielbildschirm umbauen, macht T029 grün: `LivePill`/`useLiveStatus` entfernen (Import Zeile 72, 233, 708) und `src/ui/components/live-pill.tsx` löschen; Block `parent-as` (737-751) durch `StatusLine` ersetzen; `tickerLive` (245-249) auch ohne Eltern-Route, wenn `Settings.live` fehlt; `watching` (254) nach dem Schlusspfiff wahr bis `settled` (R-03); Menü „Nicht live senden“ (1087) über `sending`; `TickerInput` aus Sender-`progress`, `watch.loaded()`, `watch.entry()`, `net.ts` zusammensetzen und `tickerView` je Bild berechnen; Marken und Satz des Meldebands aus `tickerView` (`src/ui/screens/game.tsx`) [gross]
- [x] T032 [US2] Bestehende Tests anpassen (Kennzeichen entfällt, F6): `tests/e2e/live-us2.spec.ts:29-30, 103-109, 120, 138, 208`; `tests/e2e/live-einfach-us1.spec.ts:138, 147, 216, 297, 304`; `tests/e2e/live-einfach-us2.spec.ts:462, 470, 475`; `tests/e2e/live-us5.spec.ts:151`; `tests/e2e/live-us6.spec.ts:66, 87, 117`; `tests/e2e/startbildschirm.spec.ts:136`; `tests/e2e/live-us3.spec.ts:437` und `tests/e2e/live-us4.spec.ts:51` (Weg zum Spieltag über Start „Spiele verfolgen“) [e2e]
- [x] T033 [US2] Hilfe: neu `ticker-status` „Was bedeuten „Gesendet“ und „Im Spieltag sichtbar“?“ (`parents: true`, Thema `live`, Quellen „025 US2“); `live-senden` (Statuszeile statt „Live“, Quellen „006 US2“, „025 US2“), `eltern-dashboard` (Verweis, „Link für Eltern“, Quelle „025 US2“); feste Liste in `tests/e2e/hilfe-eltern.spec.ts:55-66` um den neuen Eintrag ergänzen, Suche „tor löschen“ bleibt ohne Treffer (`src/domain/help-entries.ts`) [hilfe]

### US3: Hallen-Netz weg: ehrlich sagen (P1)

**Unabhängiger Test**: P tickert, Netz aus, zwei Tore, Netz an; Z zeigt am Ende 2:0, nicht 4:0.

- [x] T034 [P] [US3] E2E rot: 025 US3-S1 bis S12 (S1 bis S5 mit `context.setOffline`; S6 Rang 4 mit `relay.fail` bei gemeldetem Netz; S7 Spiel ohne Netz angelegt; S8 kurzer Aussetzer < 30 s ohne Rot; S9 Neustart mit wartenden Toren, ohne Netz: sofort „Kein Netz …“ mit S und n, danach Nachsenden; S10 Trainer; S11 Tor-Tipp während Rang 3 sofort möglich; S12 SE, 200 %); Z zeigt nach der Rückkehr binnen 30 s den neuen Stand, kein Tor doppelt (SC-025-04) (`tests/e2e/stille-tore-us3.spec.ts`) [e2e]
- [x] T035 [US3] Bänder „<n> Tor wartet. Geht raus, sobald Netz da ist. Weiter tickern ist ok.“ (Plural, Rang-4-Fassung „… sobald es wieder klappt. …“) über den Meldeplatz, verschwinden bei vollständiger Bestätigung, blockieren nie die Tor-Flächen; Netz-Ereignisse lösen sofort ein neues Bild aus, macht T034 grün (`src/ui/components/ticker-ui.tsx`, `src/ui/screens/game.tsx`) [gross]
- [x] T036 [US3] Bestehenden Test anpassen: `tests/e2e/dienst-us1.spec.ts:150` („Wartet auf Netz“ → Rang 4 „Senden klappt gerade nicht. Im Spieltag steht noch …“) [e2e]
- [x] T037 [US3] Hilfe: `ticker-status` um „Kein Netz“ und „<n> Tor wartet“ ergänzen, Quelle „025 US3“; `live-senden`: „Wartet auf Netz“ entfällt, Verweis auf `ticker-status` und `nur-auf-diesem-handy`, Quelle „025 US3“ (`src/domain/help-entries.ts`) [hilfe]

### US4: Verworfene Tore sichtbar machen (P1, ohne US4-S8)

**Unabhängiger Test**: P tickert E1, Trainer T schaltet „Eltern dürfen tickern“ für E1 aus; binnen 10 s Rang 2 und Band; Tore „nicht sichtbar“; Z zeigt den letzten Stand von P.

- [x] T038 [P] [US4] Unit-Tests rot: `adoptTickerConfig` übernimmt nur jüngere (`iat`) Konfigurationen desselben Spieltags, die Mannschaften ausschalten; nie eine, die nur einschaltet (R-06) (`tests/unit/parent-ticker.test.ts`, neu) [status]
- [x] T039 [US4] `adoptTickerConfig` umsetzen (speichert `Settings.liveTicker.config`, startet den Sender neu; kein Grabstein), macht T038 grün (`src/platform/parent-ticker.ts`) [status]
- [x] T040 [P] [US4] E2E rot: 025 US4-S1 bis S7, S9 bis S11 (S5 „aus“ während offline; S6 Neustart ohne Netz: Rang 3; S7 10-Sekunden-Fenster; S9 Trainer tickert bei „aus“ bis „sichtbar“; S10 „aus“ nur für E2); kein Tor eines Eltern-Handys ohne sichtbare Warnung verworfen (SC-025-03) (`tests/e2e/stille-tore-us4.spec.ts`) [e2e]
- [x] T041 [US4] Spielbildschirm: bei bekannter Konfiguration mit Mannschaft in `x` `adoptTickerConfig` aufrufen; Rang 2 und Band „Eltern-Tickern für <Mannschaft> ist aus. Sprich einen Trainer an.“ mit „Zum Spieltag“ (64 pt, öffnet die Eltern-Ansicht) statt `parentOff`/`offNotice` (284-292, Text 596, F18); macht T040 grün (`src/ui/screens/game.tsx`, `src/ui/components/ticker-ui.tsx`) [gross]
- [x] T042 [US4] Bestehenden Test anpassen: `tests/e2e/eltern-tickern.spec.ts:105, 208, 330-335` (Statuszeile; Rang 2 und Band statt „Die Trainer haben das Tickern für Eltern ausgeschaltet. …“) [e2e]
- [x] T043 [US4] Hilfe: `eltern-tickern` (Statuszeile, „Eltern-Tickern ist für <Mannschaft> aus“, Quelle „025 US4“), `eltern-tickern-aus` (was Eltern sehen, Trainer-Tore nie verworfen, Erfassung lokal weiter, Quelle „025 US4“), `ticker-status` um „Deine Tore erscheinen nicht im Spieltag“ ergänzen (`src/domain/help-entries.ts`) [hilfe]

### Abschluss PR 2

- [x] T044 Größe messen: `npm run build && npm run budget` < 60 KB gzip; Statusmodell schlank, Oberfläche nachgeladen; bei Überschreitung weitere Teile nachladen, nie das Budget anheben; Wert im PR vermerken [status]
- [x] T045 Lokale Prüfung: `npm run check`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`; gezielt `stille-tore-us2/us3/us4.spec.ts`, `eltern-tickern.spec.ts`, `live-us2.spec.ts`, `dienst-us1.spec.ts`; wegen des gemeinsamen Senders zusätzlich die volle Suite `npm run e2e` (Profil `android`) [e2e]

---

## PR 3: `claude/redesign-025-us5-link` (US5 und alle Szenarien „ab US5“)

Ziel: Aus dem Band heraus den Link für Eltern einfügen und dasselbe Spiel mit Stand, Uhr und Toren live schalten; bewusst „Nur auf diesem Handy lassen“. Entwicklung ab Merge von PR 1 möglich, Merge nach PR 2.

### Grundlagen PR 3

- [x] T046 [P] Unit-Tests rot: `classifyPasted` (Link für Eltern, eingebettet in „Unser Spieltag live verfolgen: https://…“, Trainer-, Lead-Link, Kader-Liste, Text ohne Link); `matchTeam` (Namenstreffer normalisiert, Kurzform „E1“; kein Treffer bei „Feuerbach“; keine automatische Zuordnung bei nur einer Mannschaft, F10); `linkCheck` (alle Zustände aus `data-model.md` und die Meldungen aus US5-S9 bis S13, S15, S17, S18); `liveSwitchGame` (setzt `ownTeam`, `live: true`, entfernt `localOnly`, Torschützen aus dem eigenen Kader als Freitext, `id`, `clockEvents`, `goals`, `createdAt` unverändert); Zeile 4 FR-F35 (`tests/unit/live-switch.test.ts`) [domain]
- [x] T047 Umsetzen, macht T046 grün, 100 % Branch-Coverage (`src/domain/live-switch.ts`) [domain]
- [x] T048 [P] Unit-Tests rot: `isGame` nimmt `localOnly: true` und fehlendes Feld an, lehnt andere Werte ab (`tests/unit/export.test.ts`) [domain]
- [x] T049 `Game.localOnly?: true` und Prüfung in `isGame`, macht T048 grün (`src/domain/types.ts`, `src/domain/export.ts`) [domain]
- [x] T050 [P] Unit-Tests rot: Sender sendet ein Spiel mit `localOnly` nie (auch kein Grabstein); `switchLive` (verlangt `canTick`, Ticker-Name 2 bis 20 Zeichen, speichert `liveTicker` mit der aktuellen Konfiguration, speichert dasselbe Spiel mit `liveSwitchGame`, wirft auf Trainer-Handys) (`tests/unit/live-sender.test.ts`, `tests/unit/parent-ticker.test.ts`) [status]
- [x] T051 `isPrivate` um `localOnly` erweitern; `switchLive(view, board, gameId, team, name)` umsetzen, macht T050 grün (`src/platform/live-sender.ts`, `src/platform/parent-ticker.ts`) [status]

### US5: Eltern-Link einfügen und live schalten (P2)

**Unabhängiger Test**: Handy P ohne Kopplung, lokales Spiel E1 gegen FV Zuffenhausen (1:0, 12'), Link „Unser Spieltag“ in der Zwischenablage: „Eltern-Link einfügen“ → „Link einfügen“ → „Live schalten“; Z zeigt binnen 10 s 1:0 und „Paul tickert bereits“ (ab 026 „Paul tickert“); auf P genau ein Spiel.

- [x] T052 [P] [US5] E2E rot: 025 US5-S1 bis S22 (Zwischenablage per `context.grantPermissions` bzw. Einfügefeld; S2/S6 Wortlaut je Auslieferungsstand „vor 026“/„ab 026“ über die vorhandene Karte prüfen; S6 Uhr weicht höchstens 1 s ab, genau ein Spiel in der Gerätedatenbank; S11 neu ausgestellter Spieltag; S17 ohne Netz; S18 Dienst antwortet nach 5 s nicht; S21 SE, 200 %, Hell/Dunkel, axe; S22 Netz fällt nach der Erkennung aus); zusätzlich 025 US1-S9, S10, S11, US4-S8, US6-S9 und der Knopf im Band in US1-S1 („Eltern-Link einfügen“) und US1-S6 („Live-Link für Eltern“ öffnet den bestehenden Weg, Spec 020 FR-E60); Netzwerk-Wächter: Verbindung erst nach „Link einfügen“ (`tests/e2e/stille-tore-us5.spec.ts`) [e2e]
- [x] T053 [US5] Blatt „Eltern-Link einfügen“ als nachgeladenes Modul: Anleitung, „Link einfügen“ (Zwischenablage, Ausweichweg Einfügefeld wie Spec 020 FR-E63), „Prüfe Link …“, Erkannt-Karte, „Für welche Mannschaft?“ ohne Vorauswahl, Feld „Vorname“ mit „nicht den deines Kindes“, Rückfrage „<Wer> tickert bereits E1.“ mit „Zuschauen“, „Trotzdem live schalten“, „Nur auf diesem Handy lassen“ (kein „Übernehmen“), „Anderen Link einfügen“ bei bekanntem Spieltag, „Noch einmal prüfen“; alle Knöpfe ≥ 64 pt, Hauptknopf auf dem SE ohne Scrollen sichtbar, keine verschachtelten Bedienelemente; Prüfung mit eigenem `newReceiver(view)` und `whenSettled(5000)` (`src/ui/components/eltern-link-sheet.tsx`) [ui]
- [x] T054 [US5] Spielbildschirm, macht T052 grün: Knopf im Band (**ersetzt** den Zweitknopf „Was kann ich tun?“ aus PR 1, `LocalHelp` in `ticker-ui.tsx` und der Rückfall in `game.tsx`; gleiche Stelle neben dem Text; Umsetzung: `LocalBand` und `LinkSheet` in `ticker-ui.tsx`, `quickTap` über das `share-sheet`-Modul, damit `game.tsx` im Budget bleibt) „Eltern-Link einfügen“ (öffnet das Blatt) bzw. auf gekoppelten Trainer-Handys „Live-Link für Eltern“ (`quick.quickTap`, `share-sheet`-Modul); Menüeintrag „Eltern-Link einfügen“ bei bewusst lokalem Spiel ohne Kopplung („Schließen“ bleibt auf dem SE sichtbar, Spec 020 FR-E61); „Nur auf diesem Handy lassen“ speichert `localOnly`; nach „Live schalten“ `navigate` auf `#/live/<Link-Daten>/spiel/<id>` (Eltern-Fassung, Spec 024 FR-E15); kein Band und kein Blatt bei beendeten Spielen (`src/ui/screens/game.tsx`, `src/ui/components/ticker-ui.tsx`) [gross]
- [x] T055 [US5] Hilfe: neu `eltern-link-einfuegen` „Wie schalte ich ein Spiel live, das nur auf meinem Handy läuft?“ (Thema `live`, Schritte mit den Bezeichnungen der App, Fragen der App, „Dieser Link gilt nicht mehr“, ohne Netz), Quelle „025 US5“; `nur-auf-diesem-handy` um „Eltern-Link einfügen“, „Live-Link für Eltern“ und „Nur auf diesem Handy lassen gilt nur für das eine Spiel“ ergänzt; `eltern-home` um „„Eltern-Link einfügen“ schaltet es live.“, Quelle „025 US5“ (`src/domain/help-entries.ts`) [hilfe]

### Abschluss PR 3

- [x] T056 [visual] Referenzbilder `spiel-*` erneut aus dem CI-Lauf (Band mit Knopf) [visual] (entfällt: der Bildvergleich `spiel-*` zeigt kein Band, die Bilder blieben in der CI von #118 unverändert grün)
- [x] T057 Größe messen: `npm run build && npm run budget` < 60 KB gzip; das Blatt muss im nachgeladenen Teil liegen (Einstiegs-Skripte unverändert bis auf den Ladehaken); Wert im PR vermerken [ui]
- [x] T058 Lokale Prüfung: `npm run check`; `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed`; gezielt `stille-tore-us5.spec.ts`, `stille-tore-us1.spec.ts`, `eltern-tickern.spec.ts`, `offline.spec.ts` [e2e]

---

## Abhängigkeiten und Reihenfolge

- PR 1 → PR 2 → PR 3 (Merge-Reihenfolge). PR 3 darf ab dem Merge von PR 1 parallel zu PR 2 in einem eigenen Worktree entstehen; vor dem Merge auf `main` nach PR 2 nachziehen.
- Innerhalb eines PR: Grundlagen (Domain-Tests → Domain → Plattform) vor den User Stories; je User Story E2E rot → Umsetzung → bestehende Tests anpassen → Hilfe.
- PR 2: T020 vor T031; T024, T026, T027 vor T031; T039 vor T041; T028 vor T029.
- Gemeinsame Dateien mit 026/027/028 (`help-entries.ts`, `app.css`, Referenzbilder, `ticker-sheets.tsx`, `live-dashboard.tsx` bzw. `spieltag/use-ticker.tsx`, `start-offers.tsx`): nacheinander mergen, danach die anderen Zweige nachziehen (plan.md „Überschneidungen“).

### Parallel möglich

- PR 1: T001/T003/T005/T008/T012 gleichzeitig; T007 und T008 (verschiedene Dateien).
- PR 2: T019, T021, T023, T025, T027, T028, T038 gleichzeitig; danach T029/T034/T040 (E2E) parallel zur Umsetzung T031.
- PR 3: T046, T048, T050, T052 gleichzeitig.

## Umsetzungsstrategie

1. **MVP = PR 1**: Der Fehler vom Hallenturnier wird sichtbar (Band in jedem lokalen Spiel). Sofort ausliefern.
2. PR 2: Ehrlicher Status für alle gesendeten Spiele (das eigentliche „Merken, wenn nichts ankommt“).
3. PR 3: Ausweg aus dem lokalen Spiel ohne Datenverlust.

## Abdeckung

| Anforderung | Aufgaben |
|---|---|
| FR-F01, FR-F02, FR-F04, FR-F05 | T001, T002, T006, T007, T008, T009 |
| FR-F03 | T006 (ohne Knopf), T052, T054 (Knopf) |
| FR-F06 | T006 (Trainer), T052, T054 (`localOnly`) |
| FR-F07 bis FR-F16 | T046, T047, T050, T051, T052, T053, T054 |
| FR-F17 | entfällt: Machbarkeit belegt (research.md R-02) |
| FR-F18 bis FR-F23 | T019, T020, T023 bis T026, T029, T030, T031 |
| FR-F24 | T019, T023, T024, T029 (S12, S13), T034 (S9) |
| FR-F25 | entfällt: Machbarkeit belegt (research.md R-01) |
| FR-F26 bis FR-F28 | T019, T021, T022, T023, T027, T034, T035, T036 |
| FR-F29 bis FR-F31, FR-F33 | T019, T038 bis T042 |
| FR-F32 | T052 (US4-S8), T054 |
| FR-F34, FR-F35 | T003, T004, T012, T013, T014; Zeile 4: T046, T052 |
| FR-F36 bis FR-F38 | T006 (S13 bis S15), T029 (S16, S17), T034 (S12), T040 (S11), T052 (S21), T007, T030, T053 |
| FR-F39 | T006, T052 (Netzwerk-Wächter), T030 (nur Ticker-Name), T051 (bewusste Aktion) |
| FR-F40 | T011, T015, T033, T037, T043, T055 |
| SC-025-01 | T006 |
| SC-025-02 | T019, T029 (S6, S7, S15) |
| SC-025-03 | T040 |
| SC-025-04 | T023, T034 |
| SC-025-05 | T052 |
| SC-025-06 | T006, T010, T029, T034, T052 |
| SC-025-07 | T012 |
| SC-025-08 | alle E2E-Aufgaben |

## Analyse (`/speckit-analyze`, 29.11.2026)

Geprüft: spec.md (40 FRs, 8 SCs, 6 User Stories, 88 Szenarien), plan.md, tasks.md (58 Aufgaben), Constitution 3.2.0.

| ID | Kategorie | Schwere | Ort | Befund | Behandlung |
|---|---|---|---|---|---|
| A-01 | Abdeckung | MEDIUM | spec FR-F17, FR-F25 | Bedingte Rückfall-FRs ohne Aufgabe | gewollt: Bedingung tritt nicht ein (research.md R-01, R-02); in der Abdeckungstabelle vermerkt |
| A-02 | Inkonsistenz | MEDIUM | spec US1-S12 vs. PR-Schnitt | US1-S12 nennt die Statuszeile (Rang 1, US2) | PR 1 prüft per Text „Nur noch lokal erfasst“ (heute schon im Block `parent-as`); PR 2 stellt in T032 auf die Statuszeile um |
| A-03 | Unterspezifikation | LOW | spec US4-S5 „wartende Tore gehen nicht mehr raus“ | Nach der Netzrückkehr kann der Sender einmal senden, bevor die neue Konfiguration da ist; jedes Dashboard verwirft den Stand (FR-E03), sichtbar wird nichts | research.md R-03; E2E prüft die Anzeige und Z, nicht die Zahl der Schreibanfragen. Wortlaut-Präzisierung in der Spec empfohlen (Meldung an den Orchestrator) |
| A-04 | Inkonsistenz | LOW | spec FR-F32, Spec 024 US4-S4 | FR-F32 erlaubt beide Wege nach „wieder an“ | entschieden: kein Selbst-Weitersenden (R-06), passend zu 024 US4-S4 |
| A-05 | Inkonsistenz | LOW | spec US6-S4/S5 | „(ab 026)“/„(ab 028)“, Wortlaut aber schon in 025 | 025 testet Zeile 2 an der heutigen Karte ohne Szenario-ID (T012); US6-S4/S5 prüfen 026 bzw. 028 |
| A-06 | Abdeckung | LOW | spec Annahme (3) Planspiel | doppelte Karte ausgeschlossen, „Gleich“-Zeile ab 026 möglich | research.md R-02, Hinweis an 026 |
| A-07 | Konsistenz | LOW | Zwischenstand PR 1 | „Nicht live“ (`LivePill`) und kleine Kennzeichnung gleichzeitig bis PR 2 | im PR-Schnitt (plan.md) als bewusster Zwischenstand vermerkt |

Constitution-Konflikte: keine. Aufgaben ohne Anforderung: keine (T016/T056 visueller Vergleich, T017/T044/T057 Budget, T018/T045/T058 Prüfung sind Qualitätstore). Abdeckung: 38 von 38 umzusetzenden FRs (100 %), FR-F17/F25 bedingt entfallen; 8 von 8 SCs. **Kritische Befunde: 0.**
