# Feature Specification: Tickern einfach (Welle 2 "Redesign Spieltag")

**Feature Branch**: `027-tickern-einfach` (Arbeitszweig `claude/charming-hawking-5v3kr9`)

**Created**: 2026-11-29

**Status**: Review A und B durch Freigabe des Programms erlassen (29.11.2026, `docs/redesign-spieltag/orchestrierung.md`). Mockup: https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3)

**Input**: `docs/redesign-spieltag/konzept.md`, Abschnitt "027 Welle 2: Tickern" und die Entscheidungen "Ticker-Einstieg Eltern", "Spiel fehlt", "Tickern-Blatt", "Torschütze", "Datenschutz", "Bedienung". Anlass (Hallenturnier 28.11.2026): Ein Papa wollte tickern; der Weg dahin ging über zwei Blätter, der Torschütze über ein kleines Raster. Mockup Version 3, Reiter "Papa tickert" (Schritte p1 bis p9).

## Ausgangslage

Gesichtet am 29.11.2026 in Specs, Mockup und Code:

- **Einstieg heute (Spec 024 US1, US3)**: Auf der Karte der Mannschaft steht "Ich tickere dieses Spiel" (`src/ui/screens/live-dashboard.tsx`, `useTicker`). Danach kommen zwei Blätter aus `src/ui/components/ticker-sheets.tsx`: erst "Wie heißt du?" (nur beim ersten Mal), dann "Du tickerst E2 gegen TSV Musterstadt als Paul." mit "Los geht's", "Name ändern", "Abbrechen". "Spiel fehlt? Selbst tickern" ist ein Textknopf und führt über die Namensfrage in "Neues Spiel" für Eltern (`src/ui/screens/parent-new.tsx`).
- **Spielbildschirm der Eltern (Spec 024 FR-E15)**: `src/ui/screens/game.tsx` zeigt mit Eltern-Pfad in der Kopfzeile den Zweitknopf "Zum Spieltag" (`parent-back`) und nach dem Schlusspfiff den Hauptknopf "Zum Spieltag" (`parent-back-end`). Die Vorlagen sind für Eltern fest abgeschaltet (`features.assists = false`).
- **Torschützen-Auswahl heute (Spec 009, 021)**: `src/ui/components/scorer-picker.tsx`, angedockt über den Tor-Knöpfen, fünf Spalten mit 56 pt hohen Knöpfen, "Ohne Torschütze (8 s)", "Eigentor Gegner", "Andere …", "Rückgängig" 48 pt hoch, Namen brechen mitten im Wort (`overflow-wrap: anywhere`). Die Auswahl öffnet nur nach einem Feuerbach-Tor und nur mit Kader (`onGoal` in `game.tsx`); Gegentore haben keine Auswahl (Spec 001 US3-S4). Die Tor-Knöpfe schrumpfen bei Platzmangel bis auf 150 pt Höhe (Spec 019 FR-A23, `.goal-zone`).
- **Mockup Version 3, "Papa tickert"**: p1 Spieltag mit Ticker-Knopf unter der Spielzeile, p2 Spielseite "Noch niemand tickert", p3 ein Blatt "E1 gegen FV Zuffenhausen tickern", p4 Ticker-Bildschirm mit Zurück-Pfeil "Spieltag", p5 und p5b Torschütze und Vorlage, p6 Bestätigung, p9 "Dein Spiel" ganz oben auf dem Spieltag.
- **Abhängigkeiten im Programm**: Diese Spec baut auf **025** (Ticker-Status "Gesendet" und "Im Spieltag sichtbar", Meldeband nach dem Tor, "Kein Netz …", "verworfen", Rückfrage "übernehmen" mit Namen) und **026** (Eltern-Spieltag, gemeinsame Tafel, Platzierung des Ticker-Knopfs und des festen Platzes "Spiel nicht dabei? Selbst tickern", Spielseite "Alle Tore") auf. Deren Begriffe und Regeln werden hier verwendet, nicht wiederholt. **028** (Trainer-Start) bleibt unberührt. "Spiel übernehmen" steht für Eltern und Trainer nur im Spielmenü "…" der Spielseite (026 FR-W34, 028 ergänzt es für Trainer); 027 verweist nur darauf.

## Festlegungen bei der Spezifikation

Lücken im Konzept, im Sinne des Konzepts gefüllt (keine Rückfragen, Review A und B sind erlassen):

1. **Ticker-Knopf auf dem Spieltag öffnet die Spielseite, nicht das Blatt.** So zeigt es das Mockup (p1 zu p2) und es begründet dort: "Erst hier ist Tickern die Hauptaktion". Ein Fehltipp auf dem Spieltag kostet nur den Zurück-Pfeil. Preis: Wer seinen Namen schon gemerkt hat, braucht einen Tipp mehr als heute (3 statt 2, SC-027-01).
2. **Der Knopf gilt je Spiel, nicht mehr "nächstes Spiel je Mannschaft"** (ersetzt Spec 024 US1-S8). Die Karte je Mannschaft gibt es mit 026 nicht mehr; jede Spielzeile und jede Spielseite hat ihre eigene Lage.
3. **Das Blatt steht immer vor dem Start, auch bei "Spiel nicht dabei? Selbst tickern".** Erst "Neues Spiel" für Eltern (Mannschaft, Gegner, Trikots, "Spiel läuft schon", unverändert nach Spec 024 US3-S2), dann das Blatt. Der Name wird nur noch im Blatt erfragt; der Mockup zeigt für diesen Weg nur einen Platzhalter (missGo p2).
4. **Trainer sehen das Tickern-Blatt nicht.** Trainer brauchen es nicht: Ihr Name ist freiwillig (Spec 015 US6-S2), "Kader ist da" passt nicht (sie haben ihren Kader und wählen das Aufgebot), und "Neues Spiel" fragt ohnehin Live-Wahl, Trikots und Aufgebot. Trainer starten über "Neues Spiel" (Spec 015 US2), auch über "Selbst tickern"; die freie Spielseite zeigt auf Trainer-Handys keinen Hauptknopf "Ich tickere dieses Spiel" (028).
5. **Das neue Torschützen- und Vorlagenfeld gilt auf Eltern-Handys.** Trainer-Handys behalten ihre Auswahl (Aufgebot, fünf Spalten, "Andere …", Spec 009, 021): Sie haben Navigationsleiste und ein Aufgebot mit bis zu 16 Namen, dafür passt das neue Raster auf dem iPhone SE nicht. Eine Angleichung wäre ein eigener Auftrag.
6. **Die Tor-Knöpfe bleiben bei offenem Feld sichtbar und tippbar, flach mit 64 pt Höhe.** Das Mockup deckt sie mit dem Feld zu. Das würde Spec 021 FR-W10 und FR-W11 brechen (Befund Nutzertest: ein schnelles Gegentor ging unbemerkt verloren, stiller Datenverlust). Der Platz kommt aus den Tor-Knöpfen: Sie stehen bei offenem Feld nebeneinander in einer 64-pt-Leiste.
7. **"Eigentor Gegner" bleibt** und steht in der Fußzeile neben "Weiß nicht" (Spec 021 FR-W31). Das Mockup zeigt es nicht; das Konzept schreibt weder Streichung noch Beibehaltung vor, also bleibt der heutige Weg erhalten (Gegen- und Eigentore verlieren nichts).
8. **Countdown bleibt** (8 s Torschütze, 5 s Vorlage, Spec 021, 009), mit der Zahl in der Beschriftung ("Weiß nicht (8 s)"). Ohne Auto-Schließen bliebe das Feld nach jedem Tor stehen und deckte Uhr und Torliste zu.
9. **Vorlage ist auf Eltern-Handys immer an** (heute aus). Das Konzept verlangt zwei Schritte für Eltern, Eltern haben keine Einstellungen. Sie kostet keinen Zwang: "Keine / weiß nicht" und der Countdown schließen.
10. **Großer Kader und große Schrift** (das Konzept lässt es offen): Bis 12 Namen passen mit drei Spalten ohne Scrollen auf 375 × 667 pt, sofern der Plan das per Prototyp belegt; sonst gilt die Grenze 9 Namen (der Plan entscheidet, beide Werte stehen in FR-T25). Mit einem Band aus 025 (FR-F27/F30) scrollt das Raster früher. Darüber scrollt nur das Raster; Kopf, Fußzeile und Tor-Knöpfe stehen fest. Bei großer Schrift fällt das Raster auf zwei, dann eine Spalte zurück, bis kein Name mitten im Wort bricht. Der gemeinsame Kader einer Mannschaft kann 20 bis 30 Namen haben (Spec 004), Scrollen ist also der Normalfall bei großen Kadern.
11. **Rückgängig bleibt in der Kopfzeile des Felds** (Spec 021 FR-W13), jetzt 64 × 64 pt. Das Meldeband nach dem Tor (025 FR-F22) erscheint nach dem Schließen des Felds und bleibt 10 Sekunden stehen; "Rückgängig" zählt ab dann.
12. **"Zum Spieltag" bleibt als Handlungsknopf**: als Hauptknopf nach dem Schlusspfiff und im Band "Eltern-Tickern für E1 ist aus" (025, so im Mockup). Nur die Rückkehr-Navigation oben links wird zum Zurück-Pfeil "‹ Spieltag".
13. **"Dein Spiel" gilt für jedes Handy, das ein Spiel tickert und den Spieltag zeigt**, auch für Trainer-Handys, sobald 028 den Spieltag in der App zeigt. Der Filter blendet "Dein Spiel" nie aus; das eigene Spiel steht nicht zusätzlich unter "Jetzt" oder "Gleich".
14. **Das Blatt braucht zum Start Netz.** Ohne Netz weiß die App nicht, ob schon jemand tickert (Spec 024, Randfall "Kein Netz beim Eltern-Handy"). Wie dort gilt: Bricht das Netz erst nach dem Start ab, geht die Erfassung lokal weiter (Spec 006 US2, 025).
15. **Wortlaut** wörtlich aus Mockup und Konzept, auch "Los geht’s" mit typografischem Apostroph (die App schreibt bisher "Los geht's"; E2E-Tests benutzen Kennungen, nicht den Text). Der Satz der Spielseite besteht im Mockup aus drei kurzen Sätzen (das Konzept sagt "ein Satz"); das Mockup gilt.
16. **"Spiel übernehmen" gibt es nur im Spielmenü "…" der Spielseite** (026 FR-W34), für Eltern, die für die Mannschaft tickern dürfen, und für Trainer. Es gibt keinen Zweitknopf unter der Torliste und kein "Übernehmen" im Tickern-Blatt; im Blatt-Fall "<Name> tickert bereits." bleiben "Zuschauen" und "Abbrechen" (bei "Selbst tickern" zusätzlich "Trotzdem neues Spiel"). Die Rückfrage steht in 025 FR-F35.
17. **Kein Dienst-, Nachrichtenformat- oder Rollenwechsel.** Alles nutzt Ticker-Name, Start-Meldung, Konfiguration und geteilten Kader aus Spec 024 (Constitution II unverändert).
18. **Nachträge zu 026** (Planspiel-Zeile ohne Ziel, Ticker-Knopf und Blatt): siehe FR-T06.

## Zuordnung der Konzept-Entscheidungen

| Konzept | Stelle in dieser Spec |
|---|---|
| Ticker-Einstieg Eltern ("Im Spiel als Hauptknopf") | US1, FR-T01 bis FR-T06 |
| Spiel fehlt (Weg danach) | US2-S10, FR-T14 |
| Tickern-Blatt, Fälle | US2, FR-T07 bis FR-T16 |
| Torschütze in zwei Schritten, 375 × 667 | US3, FR-T17 bis FR-T29 |
| "Dein Spiel", "Weiter tickern" | US4, FR-T30 bis FR-T35 |
| "‹ Spieltag" statt "Zum Spieltag" | US4-S1, FR-T36, FR-T37 |
| "Spiel läuft schon" (Spec 023) bleibt | US5-S5, FR-T40 |
| Schutz vor Doppelstart, Nachsenden ("Was bleiben muss") | US5, FR-T38 bis FR-T41 |
| Datenschutz (nur Anzahl im Blatt, keine Kindernamen) | FR-T08, FR-T29, US2-S1 |
| Trainer sehen das Blatt nicht; "Spiel übernehmen" nur im Spielmenü (026 FR-W34) | US6, FR-T42, FR-T43 |
| Bedienung (64 pt, nicht verschachtelt, große Schrift, Umbruch), Begriffe | FR-T44 bis FR-T46 |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Freie Spielseite: "Noch niemand tickert" (Priority: P1)

Paul steht in der Halle, die E1 beginnt in 10 Minuten, niemand tickert. Auf dem Spieltag tippt er unter der E1-Zeile auf den Ticker-Knopf (026). Er landet auf der Spielseite: Oben die Tafel mit "Beginnt 12:30 · in 10 Min", darunter "Noch niemand tickert", ein Satz, und unten ein großer Knopf "Ich tickere dieses Spiel".

**Why this priority**: Der Einstieg. Ohne klaren Hauptknopf auf der Spielseite weiß niemand, ob er hier tickern darf oder nur zuschaut.

**Abhängig von**: 026 (Spieltag, Tafel, Spielseite, FR-W17), 025 (Statuszeile für Folgeschritte); wird zusammen mit US2 ausgeliefert (ein PR), weil der Hauptknopf ohne Blatt nichts öffnet.

**Independent Test**: Spieltag mit Planspiel heute 12:30 "Feuerbach E1 gegen FV Zuffenhausen", Eltern-Tickern für E1 an, Netz, Handy mit Link für Eltern. Spielseite des Spiels öffnen: Block "Noch niemand tickert" und hervorgehobener Knopf "Ich tickere dieses Spiel"; Tipp öffnet das Blatt (US2).

**Acceptance Scenarios**:

**US1-S1** **Given** die Spielseite eines Spiels von heute, das nicht beendet ist, mit erlaubtem Tickern, Netz und ohne Ticker, **Then** zeigt sie die Tafel (Spec 026) mit "Feuerbach E1" und "FV Zuffenhausen" in der Darstellung für nicht angepfiffene Spiele nach 026 FR-W17 (Marke "Beginnt 12:30", Stand wie dort festgelegt), darunter die Überschrift "Noch niemand tickert" mit dem Text "Bist du in der Halle? Dann trag die Tore ein. Alle mit dem Link sehen sie im Spieltag." und am unteren Rand den Hauptknopf "Ich tickere dieses Spiel" (volle Breite, mindestens 64 pt hoch, Fläche `rot-tief`, Schrift `on-rot`).

**US1-S2** **Given** der geplante Anstoß ist vorbei (12:30, es ist 12:48) und es gibt noch keinen Stand, **Then** steht in der Marke "Begann 12:30" statt "Beginnt 12:30" (sonst Darstellung nach 026 FR-W17), sonst bleibt die Seite gleich (der Weg bei laufendem Spiel führt über das Blatt zu "Spiel läuft schon", US5-S5).

**US1-S3** **Given** der Ticker-Knopf der Spielzeile auf dem Spieltag (026), **When** er getippt wird, **Then** öffnet die Spielseite dieses Spiels (nicht das Blatt); der Zurück-Pfeil "‹ Spieltag" führt zurück.

**US1-S4** **Given** "Ich tickere dieses Spiel", **When** getippt wird, **Then** öffnet das Blatt aus US2 über der Spielseite; die Spielseite bleibt dahinter sichtbar (mit Abdunkler).

**US1-S5** **Given** die Spielseite ist offen, **When** ein anderes Handy das Spiel zu ticken beginnt und die Meldung ankommt (spätestens 10 Sekunden), **Then** verschwinden Block "Noch niemand tickert" und Hauptknopf; die Seite zeigt wie bei 026 "Anna tickert · gerade aktualisiert" und den Stand.

**US1-S6** **Given** Eltern-Tickern für E1 ist aus, **Then** gibt es keinen Hauptknopf; unter "Noch niemand tickert" steht statt des Satzes aus S1 "Eltern-Tickern für E1 ist aus. Sprich einen Trainer an."

**US1-S7** **Given** das Handy hat kein Netz, **Then** gibt es keinen Hauptknopf; unter "Noch niemand tickert" steht "Kein Netz. Zum Starten braucht die App kurz Netz, damit nicht zwei Handys dasselbe Spiel tickern."

**US1-S8** **Given** ein Spiel, das nicht heute ist oder schon beendet, **Then** zeigt die Spielseite weder "Noch niemand tickert" noch den Hauptknopf (Spielseite nach 026).

**US1-S9** **Given** große Schrift (200 %) auf dem iPhone SE, **Then** bleibt der Hauptknopf am unteren Rand sichtbar, der Block darüber scrollt bei Bedarf, und kein Wort bricht mitten im Wort.

---

### User Story 2 - Ein Tickern-Blatt statt zwei (Priority: P1)

Paul tippt "Ich tickere dieses Spiel". Ein Blatt fragt: "E1 gegen FV Zuffenhausen tickern", sein Vorname steht schon da (gemerkt), "Kader E1 ist da (12)", "Los geht’s". Ein Tipp, und er ist im Spielbildschirm. Beim ersten Mal tippt er seinen Vornamen ein, sonst nichts.

**Why this priority**: Heute folgen auf den Knopf beim ersten Mal zwei Blätter (Name, Bestätigung), danach eines; am Spielfeldrand und mit kurzer Zeit bis zum Anpfiff ist das zu viel.

**Abhängig von**: US1 (Auslöser; US1 und US2 gehen als ein PR raus), 025 (Rückfragen FR-F35, Wortlaute), 026 (Spieltag, "Selbst tickern").

**Independent Test**: Freie Spielseite aus US1 öffnen, "Ich tickere dieses Spiel", "Paul" eintippen, "Los geht’s": Spielbildschirm vor dem Anpfiff; auf einem zweiten Handy steht spätestens nach 10 Sekunden "Paul tickert" bei E1.

**Acceptance Scenarios**:

**US2-S1** **Given** auf dem Handy ist der Ticker-Name "Paul" gespeichert und der geteilte Kader von E1 hat 12 Kinder, **When** das Blatt öffnet, **Then** zeigt es den Titel "E1 gegen FV Zuffenhausen tickern", das Feld "Dein Vorname (sehen alle, nicht den deines Kindes)" mit "Paul" und der Marke "gemerkt", einen Kasten "Kader E1 ist da (12). Bei jedem Tor kannst du den Torschützen antippen.", den Hauptknopf "Los geht’s" und darunter "Abbrechen"; kein Name aus dem Kader steht im Blatt, und das Feld hat keinen Fokus (keine Tastatur).

**US2-S2** **Given** noch kein Name gespeichert, **When** das Blatt öffnet, **Then** ist das Feld leer (Platzhalter "z. B. Paul"), ohne Marke "gemerkt", hat den Fokus, und "Los geht’s" ist nicht wählbar, bis 2 bis 20 Zeichen (ohne Randleerzeichen) dastehen; mehr als 20 Zeichen lässt das Feld nicht zu.

**US2-S3** **Given** das Blatt mit gültigem Namen, **When** "Los geht’s" getippt wird, **Then** speichert das Handy den Namen, legt das Spiel mit Gegner, Heim/Gast, Trikots und Spielzeit aus dem Plan an und öffnet den Spielbildschirm vor dem Anpfiff mit "Anpfiff" und "Spiel läuft schon"; auf anderen Handys steht spätestens nach 10 Sekunden "Paul tickert" (Spec 024 SC-E02).

**US2-S4** **Given** das Feld wird auf "Anna" geändert und "Los geht’s" getippt, **Then** gilt "Anna" für dieses und das nächste Mal (nächstes Blatt zeigt "Anna" mit "gemerkt"); ein eigener Knopf "Name ändern" und ein eigenes Namensblatt "Wie heißt du?" gibt es nicht mehr.

**US2-S5** **Given** das Blatt, **When** "Abbrechen" getippt wird (oder der Abdunkler, Escape bzw. die Zurück-Geste), **Then** schließt es, die Spielseite bleibt mit ihrem Hauptknopf, nichts wird gesendet und ein geänderter, nicht bestätigter Name wird nicht gespeichert.

**US2-S6** **Given** für E1 wurde kein Kader verteilt, **Then** steht statt des Kaders-Kastens "Kein Kader für E1 verteilt. Tore zählen dann ohne Torschützen."; "Los geht’s" bleibt wählbar.

**US2-S7** **Given** das Blatt ist offen oder wird geöffnet und Eltern-Tickern für E1 ist aus (die Trainer haben es ausgeschaltet, Meldung kommt in höchstens 10 Sekunden), **Then** zeigt das Blatt statt der Eingabe den Titel "Eltern-Tickern für E1 ist aus." mit dem Text "Sprich einen Trainer an." und einem Knopf "OK" (mindestens 64 pt); "Los geht’s" fehlt.

**US2-S8** **Given** das Blatt ist offen und inzwischen tickert ein anderes Handy (oder die Meldung kommt erst nach "Los geht’s" an, Spec 024 FR-E11), **Then** zeigt das Blatt im selben Fenster den Titel "Anna tickert bereits." mit den Knöpfen "Zuschauen" (Hauptknopf, zurück zur Spielseite) und "Abbrechen"; "Spiel übernehmen" gibt es nur im Spielmenü der Spielseite (026 FR-W34, Rückfrage 025 FR-F35, Zeile Spielmenü Eltern); der eingegebene Name bleibt erhalten.

**US2-S9** **Given** das Handy hat im Blatt kein Netz (mehr), **Then** ist "Los geht’s" nicht wählbar und unter dem Namensfeld steht "Kein Netz. Zum Starten braucht die App kurz Netz, damit nicht zwei Handys dasselbe Spiel tickern."; mit Netz ist der Knopf wieder wählbar.

**US2-S10** **Given** das Spiel wurde inzwischen beendet oder abgesagt, **Then** zeigt das Blatt "Dieses Spiel ist nicht mehr frei." mit "OK".

**US2-S11** **Given** "Spiel nicht dabei? Selbst tickern" (026), **When** getippt wird, **Then** öffnet "Neues Spiel" für Eltern wie bisher (Spec 024 US3-S2) ohne Namensfrage; "Weiter zum Anpfiff" öffnet das Blatt mit dem Titel "E2 gegen SV Beispielstadt tickern" (Mannschaft und Gegner aus dem Formular); "Los geht’s" legt das Spiel an. Tickert die gewählte Mannschaft schon jemand, zeigt das Blatt zusätzlich zu S8 den Knopf "Trotzdem neues Spiel" (Spec 024 US3-S3).

**US2-S12** **Given** das Blatt auf dem iPhone SE (375 × 667 pt), **Then** sind Titel, Feld, Kasten, "Los geht’s" und "Abbrechen" ohne Scrollen sichtbar, in hell und dunkel; bei offener Tastatur (verfügbare Höhe 375 × 407 pt, Name leer) sind Feld und "Los geht’s" sichtbar.

**US2-S13** **Given** Screenreader, **Then** ist das Blatt ein Dialog mit dem Titel als Namen, der Fokus steht beim Öffnen im Feld (wenn es leer ist) sonst auf dem Dialog, Escape schließt wie "Abbrechen", und der Fokus kehrt danach auf den Auslöser zurück.

---

### User Story 3 - Torschütze und Vorlage in zwei kurzen Schritten (Priority: P1)

Die E1 trifft. Paul tippt "TOR Feuerbach E1". Über den Tor-Knöpfen erscheint "Tor für Feuerbach E1 · 1:0" mit dem ganzen Kader in drei Spalten, jeder Knopf mindestens 64 pt. Er tippt "Max". Der zweite Schritt fragt "Wer hat vorgelegt?"; er tippt "Ben". Weiß er es nicht, tippt er "Weiß nicht" bzw. "Keine / weiß nicht", gleich groß wie die Namen.

**Why this priority**: Der Torschütze ist der zweite Grund, warum Eltern gern tickern. Die heutige Auswahl hat kleine Knöpfe, bricht Namen und passt mit großer Schrift nicht.

**Abhängig von**: 025 (Statuszeile FR-F19, Meldeband FR-F22, Bänder FR-F27/F30); für den Test wird US2 nur zum Starten eines Spiels gebraucht, sonst unabhängig.

**Independent Test**: Eltern-Handy tickert E1, Kader mit 12 Namen (Max, Ben, Tom, Leo, Maxi, Paul, Nr. 1, Nr. 3, Nr. 5, Nr. 6, Nr. 8, Nr. 12) auf 375 × 667 pt: "TOR Feuerbach E1", "Max", "Ben": Tor 1:0 mit Torschütze Max und Vorlage Ben in der Torliste; alles ohne Scrollen und mit beiden Tor-Knöpfen im Bild.

**Acceptance Scenarios**:

**US3-S1** **Given** ein tickerndes Eltern-Handy mit Kader von 12 Namen, **When** "TOR Feuerbach E1" getippt wird, **Then** erscheint über den Tor-Knöpfen ein angedocktes Feld (ohne Abdunkler, Spec 021) mit der Kopfzeile "Tor für Feuerbach E1 · 1:0", rechts die Minute ("4'") und "Rückgängig" (64 × 64 pt), darunter "Wer hat getroffen?", die 12 Namen in drei Spalten (Nummer klein über dem Namen, Knöpfe mindestens 64 pt hoch) und eine Fußzeile mit "Weiß nicht (8 s)" und "Eigentor Gegner", beide gleich groß, gleiche Fläche, mindestens 64 pt hoch.

**US3-S2** **Given** S1 auf dem iPhone SE (375 × 667 pt, Statuszeile bei Standardschrift höchstens 64 pt hoch, 025 FR-F19; Statuszeile nach 025 FR-F19 jetzt ≤ 64 pt, Entscheidung Atti 30.11.2026), **Then** sind Zurück-Pfeil "‹ Spieltag", Statuszeile, Kopfzeile, alle 12 Namen, die Fußzeile und beide Tor-Knöpfe (nebeneinander in einer Leiste, je mindestens 64 pt hoch, mit "TOR" und Namen in einer Zeile) gleichzeitig vollständig sichtbar, ohne dass Seite oder Raster scrollen; in hell und dunkel. Das gilt ohne Band aus 025; mit einem Band (025 FR-F27/F30) scrollt das Raster. Bei Kadern über der Grenze aus FR-T25 gilt S10.

**US3-S3** **Given** S1, **When** "Max" getippt wird, **Then** ersetzt Schritt 2 das Raster im selben Feld: "Torschütze: Max · Wer hat vorgelegt?", dasselbe Raster mit allen 12 Namen an ihrem Platz, Max darin als gesperrte, sichtbar ausgegraute Zelle (nicht antippbar, Name lesbar; keine Zelle rückt nach, die Höhe des Rasters bleibt gleich; Design-Check #123), darunter der Knopf über die volle Breite "Keine / weiß nicht (5 s)" (mindestens 64 pt); auch hier ohne Scrollen auf dem iPhone SE.

**US3-S4** **Given** Schritt 2, **When** "Ben" getippt wird, **Then** schließt das Feld, die Torliste zeigt "Max" mit "Vorlage Ben" beim Tor 1:0, und das Meldeband aus 025 FR-F22 erscheint nach dem Schließen und bleibt 10 Sekunden stehen; "Rückgängig" zählt ab dann (bis dahin gilt "Rückgängig" in der Kopfzeile des Felds).

**US3-S5** **Given** Schritt 1, **When** "Weiß nicht" getippt wird, **Then** schließt das Feld, das Tor steht ohne Torschützen in der Torliste und es gibt keinen Schritt 2. **Given** Schritt 2, **When** "Keine / weiß nicht" getippt wird, **Then** steht das Tor mit Torschütze Max und ohne Vorlage.

**US3-S6** **Given** Schritt 1, **When** "Eigentor Gegner" getippt wird, **Then** zählt das Tor als Eigentor des Gegners (wie Spec 001 FR-009) und es gibt keinen Schritt 2.

**US3-S7** **Given** "TOR FV Zuffenhausen" (Gegentor), **Then** zählt es mit einem Tipp, es öffnet kein Feld und nichts ist Pflicht; ein Torschütze (Name oder Nummer als Freitext) lässt sich wie heute in der Torliste nachtragen (Spec 001 US3-S4).

**US3-S8** **Given** ein offenes Feld, **When** ein Tor-Knopf getippt wird, **Then** zählt das neue Tor sofort und das Feld schließt ohne Torschützen bzw. Vorlage; bei einem Feuerbach-Tor öffnet es für das neue Tor (Spec 021 US2, FR-W11); "Rückgängig" nimmt nur das neue Tor zurück.

**US3-S9** **Given** ein offenes Feld ohne Eingabe, **When** 8 Sekunden (Schritt 1) bzw. 5 Sekunden (Schritt 2) vergehen, **Then** schließt es wie "Weiß nicht" bzw. "Keine / weiß nicht"; der bis dahin gewählte Torschütze bleibt.

**US3-S10** **Given** ein Kader mit 20 Namen auf dem iPhone SE, **Then** scrollt nur das Raster im Feld; Kopfzeile, Fußzeile und beide Tor-Knöpfe bleiben sichtbar; die unterste sichtbare Reihe ist angeschnitten und eine Zeile "und 8 weitere · nach unten wischen" steht unter dem Raster (Zahl = beim Öffnen nicht vollständig sichtbare Namen); ein Screenreader liest alle 20 Namen der Reihe nach.

**US3-S11** **Given** große Schrift (200 %), **Then** sinkt die Spaltenzahl von drei auf zwei und notfalls auf eine, bis jeder Name in einer Zeile steht (kein Umbruch mitten im Wort), das Raster scrollt, mindestens eine ganze Reihe ist sichtbar, und Fußzeile und beide Tor-Knöpfe bleiben im Bild.

**US3-S12** **Given** ein Tor in der Torliste, **When** "Torschütze ändern" bzw. "Vorlage ändern" gewählt wird, **Then** erscheint die Auswahl wie bisher als Blatt mit Abdunkler und "Abbrechen" (Spec 021 FR-W16), im Eltern-Handy aber mit demselben Raster (drei Spalten, mindestens 64 pt) und "Weiß nicht" bzw. "Keine / weiß nicht" statt "Ohne Torschütze" bzw. "Ohne Vorlage".

**US3-S13** **Given** für die Mannschaft wurde kein Kader verteilt, **When** "TOR Feuerbach E1" getippt wird, **Then** zählt das Tor mit einem Tipp ohne Feld.

**US3-S14** **Given** Reihenfolge der Namen, **Then** folgt sie Spec 013 mit der Vorgabe "Vorname"; Beschriftung, gelöschte Spieler (nicht gezeigt) und Nummern wie bisher.

---

### User Story 4 - "Dein Spiel" auf dem Spieltag und Rückweg "‹ Spieltag" (Priority: P2)

Paul will kurz nachsehen, wie die E2 steht. Er tippt oben links auf "‹ Spieltag". Ganz oben steht "Dein Spiel": die Tafel mit rotem Rahmen, "Du tickerst" und "Weiter tickern". Ein Tipp, und er ist wieder in seinem Spiel; nichts ist verloren.

**Why this priority**: Der Spieltag soll erreichbar sein, ohne dass das eigene Spiel versteckt wird. Das gab es mit "Zum Spieltag" und der Karte schon, aber als Zweitknopf und ohne Rückweg an erster Stelle.

**Abhängig von**: 026 (gemeinsame Tafel, Abschnitte, FR-W17, FR-W23), 025 (Zeile bei "Kein Netz" bzw. "verworfen"); unabhängig von US1 bis US3.

**Independent Test**: Eltern-Handy tickert E1 (1:0, 4', 1. Halbzeit). "‹ Spieltag": erster Abschnitt "Dein Spiel" mit Tafel und "Weiter tickern". Tipp: Spielbildschirm, Uhr und Stand unverändert weitergelaufen.

**Acceptance Scenarios**:

**US4-S1** **Given** der Spielbildschirm eines Eltern-Handys (tickert), **Then** steht oben links der Zurück-Pfeil mit dem Wort "Spieltag" (Pfeil nach links als Symbol; Bedienfläche mindestens 64 × 64 pt; zugänglicher Name "Zurück zum Spieltag"), kein Zweitknopf "Zum Spieltag" mehr in der Kopfzeile; ein Tipp, die Zurück-Geste des Systems und die Zurück-Taste führen zum Spieltag; das Spiel läuft lokal weiter und sendet weiter.

**US4-S2** **Given** dieses Handy tickert ein nicht beendetes Spiel (E1, 1:0, 1. Halbzeit, 4'), **When** der Spieltag öffnet, **Then** steht als erster Abschnitt (unter einem etwaigen einmaligen Hinweis und dem Filter, über "Jetzt") die Überschrift "Dein Spiel" mit einer Tafel (gemeinsame Tafel nach Spec 026): Rahmen 3 pt in `rot-tief`, Marke "Du tickerst" (statt "Live"), "1. Halbzeit · 4'", "Feuerbach E1", "1:0", "FV Zuffenhausen" und als einzige Bedienung der Hauptknopf "Weiter tickern" (volle Breite, mindestens 64 pt, `rot-tief`, `on-rot`); ohne "Alle Tore" und ohne "Zuletzt:"-Zeile.

**US4-S3** **Given** S2, **Then** erscheint dasselbe Spiel nicht zusätzlich unter "Jetzt" oder "Gleich"; ein Filter auf eine andere Mannschaft blendet "Dein Spiel" nicht aus.

**US4-S4** **Given** S2, **When** "Weiter tickern" getippt wird, **Then** öffnet der Spielbildschirm dieses Spiels ohne Rückfrage, mit weitergelaufener Uhr und dem aktuellen Stand.

**US4-S5** **Given** das Spiel ist angelegt, aber nicht angepfiffen, **Then** gilt für Phase und Stand der Tafel die Regel aus 026 FR-W17; die Marke bleibt "Du tickerst".

**US4-S6** **Given** kein Netz, **Then** zeigt "Dein Spiel" den lokalen Stand des Handys, und bei "Kein Netz" bzw. "verworfen" (Spec 025) steht in der Tafel unter dem Stand dieselbe Zeile in `rot-hell` mit dem Wortlaut aus 025 (z. B. "Kein Netz. Im Spieltag steht noch 0:0."); "Weiter tickern" geht ohne Netz.

**US4-S7** **Given** der Schlusspfiff, **Then** erscheint "Dein Spiel" nicht mehr; das Spiel steht in "Vorbei" mit Endstand (026). Auf dem Spielbildschirm zeigt der Hauptknopf nach dem Schlusspfiff "Zum Spieltag" (wie Spec 024 US1-S7).

**US4-S8** **Given** das Handy hat das lokale Spiel verloren (z. B. eingebetteter Browser geschlossen) und der Dienst nennt den gemerkten Ticker-Namen als Ticker eines laufenden Spiels, **Then** steht auch dann "Dein Spiel" mit "Weiter tickern". Weil das Spiel nur am Vornamen erkannt ist (es kann auch ein anderes Handy mit gleichem Vornamen sein), öffnet der Tipp die Rückfrage aus 025 FR-F35, Zeile 2 (z. B. "Paul tickert bereits (2:1, 14'). Übernehmen? …"); "Übernehmen" setzt am zuletzt gesendeten Stand fort (Spec 024 FR-E14), "Abbrechen" übernimmt nicht und lässt den Spieltag stehen (Entscheidung Orchestrator zu #122, 30.11.2026).

**US4-S9** **Given** große Schrift (200 %), **Then** steht die Tafel gestapelt (Mannschaft, Stand, Mannschaft) wie bei 026, der Hauptknopf bleibt voll sichtbar, und nichts bricht mitten im Wort.

**US4-S10** **Given** zwei nicht beendete Spiele dieses Handys (z. B. "Trotzdem neues Spiel"), **Then** stehen beide unter "Dein Spiel", laufende vor noch nicht angepfiffenen ("Beginnt …"), innerhalb der Gruppe neuestes zuerst (Design-Check #122), in der kompakten Variante der Tafel, jedes mit eigenem "Weiter tickern".

**US4-S11** **Given** "Neues Spiel" für Eltern (Selbst tickern), **Then** steht oben links ebenfalls der Zurück-Pfeil mit dem Wort "Spieltag" (statt des Symbols allein) mit denselben Maßen wie in S1.

---

### User Story 5 - Schutz vor doppeltem Tickern und Nachsenden bleiben (Priority: P1)

Zwei Eltern tippen fast gleichzeitig "Los geht’s". Es gibt ein Spiel, nicht zwei. Fällt in der Halle das Netz aus, tickert Paul weiter, und die Tore gehen raus, sobald es wieder Netz gibt. Läuft das Spiel schon, hilft "Spiel läuft schon" wie bisher.

**Why this priority**: Konzept, "Was bleiben muss". Der neue, kürzere Weg darf diese Sicherungen nicht umgehen.

**Abhängig von**: US2 (Blatt), 025 ("Kein Netz …", "<n> Tor wartet"); "Spiel läuft schon" aus Spec 023.

**Independent Test**: Zwei Handys tippen innerhalb von 2 Sekunden "Los geht’s" für dasselbe Spiel: ein Spiel im Spieltag, ein Handy zeigt "… tickert bereits."; Netz am tickernden Handy aus, zwei Tore, Netz an: beide Tore im Spieltag.

**Acceptance Scenarios**:

**US5-S1** **Given** das Blatt, **When** "Los geht’s" zweimal schnell getippt wird, **Then** entsteht genau ein Spiel; der Knopf ist nach dem ersten Tipp gesperrt und zeigt "Wird gestartet …".

**US5-S2** **Given** zwei Handys tippen innerhalb weniger Sekunden "Los geht’s" für dasselbe Spiel, **Then** gibt es genau ein Spiel: Kommen die Starts nacheinander beim Dienst an, zählt das erste; kommen sie praktisch gleichzeitig an, gilt der zuletzt gespeicherte Stand. Das andere Handy zeigt spätestens nach 3 Sekunden im Blatt "<Name> tickert bereits." (z. B. "Paul tickert bereits.") mit "Zuschauen" und "Abbrechen" (US2-S8, Spec 024 FR-E11); im Spieltag steht genau eine Tafel (Entscheidung Orchestrator 30.11.2026, research.md R-T5).

**US5-S3** **Given** "Los geht’s", **Then** meldet das Handy sofort, noch vor dem Anpfiff, dass es tickert; "Paul tickert" erscheint auf anderen Handys mit Netz spätestens 10 Sekunden danach.

**US5-S4** **Given** das Netz bricht nach dem Start ab, **Then** erfasst das Handy lokal weiter, ohne Blatt oder Unterbrechung; es meldet nach Spec 025 "Kein Netz …" und "<n> Tor(e) wartet"; mit Netz gehen die Tore in der Reihenfolge der Erfassung raus (Spec 006 US2).

**US5-S5** **Given** das Spiel läuft schon, **When** der Spielbildschirm nach "Los geht’s" öffnet, **Then** stehen "Anpfiff" und "Spiel läuft schon" nebeneinander, jeder mindestens 64 pt hoch und auf dem iPhone SE ohne Scrollen (Spec 023 US1-S1); "Spiel läuft schon" öffnet das Blatt aus Spec 023 unverändert (Abschnitt "2. Halbzeit", "Noch 10 Min", Spielstand 1:1) und der Spieltag zeigt 1:1.

**US5-S6** **Given** ein anderes Handy übernimmt das Spiel, **Then** zeigt dieses Handy "Anna tickert jetzt E1. Hier wird nur noch lokal erfasst." und sendet nichts mehr (Spec 024 FR-E12).

---

### User Story 6 - Trainer-Wege bleiben, Übernehmen nur im Spielmenü (Priority: P2)

Jonas, Trainer, tippt "Spiel nicht dabei? Selbst tickern" und landet wie bisher in "Neues Spiel", ohne Blatt und ohne Namensfrage; seine Torschützen-Auswahl bleibt. Mama von Ben öffnet die Spielseite eines laufenden Spiels, das Paul tickert, und findet "Spiel übernehmen" im Menü "…" (026 FR-W34), nicht im Tickern-Blatt.

**Why this priority**: Grenzen der neuen Wege: Trainer sollen nichts Neues lernen, und das Übernehmen soll an genau einer Stelle stehen.

**Abhängig von**: 025 (Rückfragen, FR-F35), 026 (Spielmenü FR-W34, Spieltag); unabhängig von US1 bis US5.

**Independent Test**: Trainer-Handy: "Spiel nicht dabei? Selbst tickern" öffnet "Neues Spiel" ohne Planspiel. Eltern-Handy: Spielseite eines Spiels, das ein anderes Handy tickert: kein Zweitknopf, "Spiel übernehmen" nur im Menü "…".

**Acceptance Scenarios**:

**US6-S1** **Given** ein Trainer-Handy tippt "Spiel nicht dabei? Selbst tickern" (026, 028), **Then** öffnet "Neues Spiel" ohne Planspiel und ohne Namensfrage; es erscheint kein Tickern-Blatt (Name freiwillig, Spec 015 US6-S2).

**US6-S2** **Given** ein Trainer-Handy tickert und erfasst ein Feuerbach-Tor mit Aufgebot, **Then** erscheint die Torschützen-Auswahl unverändert (Aufgebot, fünf Spalten, "Ohne Torschütze (8 s)", "Eigentor Gegner", "Andere …", Vorlage nach Einstellung).

**US6-S3** **Given** die Spielseite eines laufenden Spiels, das ein anderes Handy tickert, auf einem Eltern-Handy mit erlaubtem Tickern und Netz, **Then** steht unter der Torliste kein Zweitknopf "Spiel übernehmen"; "Spiel übernehmen" (bei 5 Minuten ohne Meldung "Weiter tickern", Spec 024 FR-E13) steht nur im Menü "…" (026 FR-W34); die Rückfrage folgt 025 FR-F35, Zeile Spielmenü Eltern, und fragt bei fehlendem Ticker-Namen zusätzlich das Feld "Dein Vorname (sehen alle, nicht den deines Kindes)" ab; danach öffnet der Spielbildschirm mit Stand, Uhr und Toren (Spec 006 US6-S2).

**US6-S4** **Given** Eltern-Tickern ist für die Mannschaft aus oder es gibt kein Netz, **Then** fehlt das Menü "…" mit "Spiel übernehmen" (026 FR-W34).

---

### Edge Cases

- **Zwei Spiele derselben Mannschaft am Tag (Turnier)**: Jede Spielseite hat ihren Hauptknopf (FR-T04). Tickert ein Handy das zweite Spiel, während das erste noch läuft, gelten US2-S8 und der dritte Knopf "Trotzdem neues Spiel" nur auf dem Weg "Selbst tickern".
- **Name mit Randleerzeichen**: wird gekürzt (2 bis 20 Zeichen nach dem Kürzen), wie Spec 024.
- **Gelöschte Kinder** im Kader: nicht gezählt ("Kader E1 ist da (12)") und nicht im Raster.
- **Kader ändert sich während des Spiels**: Das Feld zeigt den Kader beim Öffnen; die Zahl im Blatt den Stand beim Öffnen.
- **Kinder ohne Nummer**: Der Knopf zeigt nur den Namen; gleiche Namen werden durch die Nummer unterschieden (wie heute).
- **Browser-Leisten** (WhatsApp oder Safari statt Home-Bildschirm) verringern die Höhe: Dann scrollt das Raster, Kopf, Fußzeile und Tor-Knöpfe bleiben (FR-T25).
- **Querformat**: nicht Gegenstand; das Raster scrollt, die Tor-Knöpfe bleiben.
- **Seite verlassen bei offenem Feld**: Das Feld schließt ohne Torschützen wie bisher (Spec 021).
- **Handy ist Trainer- und Eltern-Handy**: tickert als Trainer; Blatt und Eltern-Raster erscheinen dort nicht (Spec 024).
- **Spielplan ändert sich** (Zeit verschoben) bei offener Spielseite oder Blatt: Titel und Zeit folgen dem Plan beim nächsten Empfang; "Los geht’s" legt das Spiel mit den Daten zum Zeitpunkt des Tippens an.
- **Kein Spielplan** (Spiel steht nicht im Plan): kein freies Spiel; der Weg ist "Spiel nicht dabei? Selbst tickern".

## Requirements *(mandatory)*

### Functional Requirements

**Freie Spielseite (US1)**

- **FR-T01**: Die Spielseite eines freien Spiels MUSS die Tafel in der Darstellung für nicht angepfiffene Spiele nach 026 FR-W17 zeigen ("Begann <Zeit>" statt "Beginnt <Zeit>", wenn der Anstoß vorbei ist), darunter "Noch niemand tickert" mit dem Text "Bist du in der Halle? Dann trag die Tore ein. Alle mit dem Link sehen sie im Spieltag." (US1-S1, S2).
- **FR-T02**: Sie MUSS am unteren Rand den Hauptknopf "Ich tickere dieses Spiel" zeigen (volle Breite, mindestens 64 pt, `rot-tief`, `on-rot`), der das Tickern-Blatt öffnet (US1-S1, S4).
- **FR-T03**: Ein Spiel ist "frei", wenn es heute ist, nicht beendet, niemand tickert, Eltern-Tickern für die Mannschaft an ist und das Handy Netz hat. Sonst MUSS die Seite statt des Textes aus FR-T01 "Eltern-Tickern für E1 ist aus. Sprich einen Trainer an." bzw. "Kein Netz. Zum Starten braucht die App kurz Netz, damit nicht zwei Handys dasselbe Spiel tickern." zeigen, ohne Hauptknopf; bei einem Spiel, das nicht heute oder beendet ist, weder Block noch Knopf (US1-S6 bis S8).
- **FR-T04**: Die Lage "frei" MUSS je Spiel gelten, nicht je Mannschaft; sie ersetzt Spec 024 US1-S8 und FR-E05 für die Karte je Mannschaft.
- **FR-T05**: Beginnt ein anderes Handy zu ticken, MUSS die Spielseite innerhalb von 10 Sekunden Block und Hauptknopf durch die Wer-tickert-Zeile (026) ersetzen (US1-S5).
- **FR-T06**: Der Ticker-Knopf der Spielzeile (026) MUSS die Spielseite des Spiels öffnen, nicht das Blatt. Die Gleich-Zeile selbst bleibt ohne Ziel. Nachträge zu 026: FR-W21 (der Knopf startet nicht mehr den Ablauf aus Spec 024 US1, sondern öffnet die Spielseite), US3-S8 (statt "Wie heißt du?" bzw. "Du tickerst … als …" folgt Spielseite, dann Blatt), US3-S10 ("Selbst tickern" öffnet "Neues Spiel" ohne Namensfrage, dann das Blatt) und FR-W23 ("Weiter tickern" als Fuß der Tafel gilt für "Dein Spiel" als ersten Abschnitt, Stand vom Handy) (US1-S3).

**Tickern-Blatt (US2)**

- **FR-T07**: Das Tickern-Blatt MUSS Titel "<Mannschaft> gegen <Gegner> tickern", das Feld "Dein Vorname (sehen alle, nicht den deines Kindes)", den Kader-Kasten, den Hauptknopf "Los geht’s" und "Abbrechen" enthalten und Namensblatt "Wie heißt du?" sowie Bestätigungsblatt ("Du tickerst … als …", "Name ändern") ersetzen (US2-S1, S4).
- **FR-T08**: Der Kader-Kasten MUSS nur "Kader <Mannschaft> ist da (<Anzahl>)." mit dem Satz "Bei jedem Tor kannst du den Torschützen antippen." zeigen, nie Namen der Kinder; ohne Kader "Kein Kader für <Mannschaft> verteilt. Tore zählen dann ohne Torschützen." (US2-S1, S6).
- **FR-T09**: Der Ticker-Name MUSS wie in Spec 024 FR-E09 2 bis 20 Zeichen haben (Pflicht), auf dem Gerät gespeichert und mit "gemerkt" gekennzeichnet werden; er wird erst mit "Los geht’s" gespeichert (US2-S2 bis S5).
- **FR-T10**: Ohne gespeicherten Namen MUSS das Feld den Fokus haben, mit Namen nicht; "Los geht’s" ist nur mit gültigem Namen wählbar (US2-S1, S2).
- **FR-T11**: "Los geht’s" MUSS das Spiel mit den Daten des Plans bzw. des Formulars anlegen, die Start-Meldung sofort senden und den Spielbildschirm vor dem Anpfiff öffnen (US2-S3).
- **FR-T12**: Das Blatt MUSS im selben Fenster die Fälle "Eltern-Tickern für <Mannschaft> ist aus." (mit "OK"), "<Name> tickert bereits." (mit "Zuschauen" und "Abbrechen"; bei "Selbst tickern" zusätzlich "Trotzdem neues Spiel"; kein "Übernehmen", siehe 026 FR-W34), "Dieses Spiel ist nicht mehr frei." (mit "OK") und "Kein Netz …" (Knopf nicht wählbar) zeigen, auch wenn sie erst nach dem Öffnen eintreten (US2-S7 bis S11).
- **FR-T13**: "Abbrechen" (auch Abdunkler, Escape, Zurück-Geste) MUSS schließen, ohne etwas zu senden oder den Namen zu ändern (US2-S5).
- **FR-T14**: "Spiel nicht dabei? Selbst tickern" MUSS bei Eltern erst "Neues Spiel" (ohne Namensfrage), dann das Blatt zeigen (US2-S11).
- **FR-T15**: Das Blatt MUSS auf dem iPhone SE (375 × 667 pt) in hell und dunkel ohne Scrollen bis "Abbrechen" passen, bei offener Tastatur (Name leer, 375 × 407 pt) bis "Los geht’s" (US2-S12).
- **FR-T16**: Das Blatt MUSS ein Dialog mit dem Titel als Namen sein; Fokus, Escape und Rückkehr des Fokus nach US2-S13.

**Torschütze und Vorlage (US3)**

- **FR-T17**: Auf Eltern-Handys MUSS nach einem Feuerbach-Tor mit Kader ein zweistufiges, angedocktes Feld (ohne Abdunkler) aufgehen: Schritt 1 "Wer hat getroffen?", Schritt 2 "Torschütze: <Name> · Wer hat vorgelegt?" (US3-S1, S3).
- **FR-T18**: Kopfzeile des Felds: "Tor für <Mannschaft> · <Stand>", die Minute rechts, "Rückgängig" (64 × 64 pt) rechts, solange das Tor zurückzunehmen ist. Das Meldeband aus 025 FR-F22 erscheint nach dem Schließen des Felds und bleibt 10 Sekunden stehen; "Rückgängig" zählt ab dann (US3-S1, S4).
- **FR-T19**: Das Raster MUSS den ganzen Kader zeigen (bei Schritt 2 steht der Torschütze als gesperrte, ausgegraute Zelle an seinem Platz, `aria-disabled`, Name lesbar; das Raster bleibt positionsstabil), in drei Spalten, jeder Knopf mindestens 64 pt hoch, Nummer klein über dem Namen, Reihenfolge nach Spec 013 mit der Vorgabe "Vorname" (US3-S1, S3, S14).
- **FR-T20**: Die Fußzeile von Schritt 1 MUSS "Weiß nicht (<n> s)" und "Eigentor Gegner" gleich groß (Fläche, Rahmen, mindestens 64 pt hoch) nebeneinander zeigen, die von Schritt 2 "Keine / weiß nicht (<n> s)" über die volle Breite; "Weiß nicht" ist ein vollwertiger Weg und steht nicht hinter einem Menü (US3-S1, S3).
- **FR-T21**: "Weiß nicht" in Schritt 1 und "Eigentor Gegner" MÜSSEN das Feld ohne Schritt 2 schließen; "Keine / weiß nicht" lässt den gewählten Torschützen stehen (US3-S5, S6).
- **FR-T22**: Auf Eltern-Handys MUSS die Vorlage immer abgefragt werden; es gibt keine Einstellung dafür (US3-S3, S4).
- **FR-T23**: Gegentore MÜSSEN wie heute ohne Feld und mit einem Tipp zählen; Torschütze nur als Freitext in der Torliste (US3-S7).
- **FR-T24**: Bei offenem Feld MÜSSEN beide Tor-Knöpfe sichtbar und tippbar bleiben, nebeneinander in einer Leiste von mindestens 64 pt Höhe ("TOR" und Name in einer Zeile); ein Tipp zählt das neue Tor sofort nach Spec 021 FR-W11 (US3-S2, S8). Das ändert Spec 019 FR-A23 und Spec 021 FR-W10 nur für die Dauer des Felds auf Eltern-Handys.
- **FR-T25**: Auf dem iPhone SE (375 × 667 pt) MÜSSEN bei bis zu 12 Namen (Grenze 9 Namen, falls der Plan 12 nicht per Prototyp belegt) Zurück-Pfeil, Statuszeile (höchstens 64 pt, 025 FR-F19; Statuszeile nach 025 FR-F19 jetzt ≤ 64 pt, vorher 56), Feld mit allen Namen und Fußzeile sowie beide Tor-Knöpfe ohne Scrollen sichtbar sein, in hell und dunkel; mit einem Band aus 025 (FR-F27/F30) scrollt das Raster. Darüber oder bei weniger Höhe (Browser-Leisten, Schrift) scrollt nur das Raster; Kopfzeile, Fußzeile und Tor-Knöpfe stehen fest; die unterste sichtbare Reihe ist angeschnitten und eine Zeile "und <n> weitere · nach unten wischen" steht darunter (US3-S2, S10).
- **FR-T26**: Bei großer Schrift MUSS die Spaltenzahl von drei auf zwei und notfalls eine sinken, bis jeder Name in einer Zeile steht; Namen brechen nur zwischen Wörtern ("Nr. 12" darf zwischen "Nr." und "12" brechen, ein Name nie mitten im Wort); mindestens eine ganze Reihe bleibt sichtbar (US3-S11).
- **FR-T27**: Countdown 8 Sekunden (Schritt 1) und 5 Sekunden (Schritt 2) MUSS bleiben; Ablauf wirkt wie "Weiß nicht" bzw. "Keine / weiß nicht" (US3-S9).
- **FR-T28**: Die Auswahl aus der Torliste ("Torschütze ändern", "Vorlage ändern") MUSS auf Eltern-Handys als Blatt mit Abdunkler und "Abbrechen" dasselbe Raster und die Beschriftungen "Weiß nicht" bzw. "Keine / weiß nicht" verwenden (US3-S12).
- **FR-T29**: Kadernamen DÜRFEN nur im Feld bzw. Blatt der Auswahl und als gewählte Torschützen in der Torliste erscheinen, nicht im Tickern-Blatt, auf der freien Spielseite oder in "Dein Spiel" (US2-S1, US3-S13).

**"Dein Spiel" und Rückweg (US4)**

- **FR-T30**: Der Spieltag MUSS für jedes nicht beendete Spiel, das dieses Handy tickert, als ersten Abschnitt "Dein Spiel" mit der Tafel (026) zeigen: Rahmen 3 pt `rot-tief`, Marke "Du tickerst", Abschnitt und Minute, Mannschaften mit Stand, Hauptknopf "Weiter tickern" (US4-S2).
- **FR-T31**: Das eigene Spiel DARF NICHT zusätzlich unter "Jetzt" oder "Gleich" stehen; der Filter MUSS "Dein Spiel" immer zeigen (US4-S3).
- **FR-T32**: "Weiter tickern" MUSS bei einem Spiel, das dieses Handy sendet, ohne Rückfrage ins Spiel führen (Fall "lokal verloren" siehe FR-T34); die Tafel nimmt den Stand vom Handy, nicht vom Dienst; vor dem Anpfiff gilt 026 FR-W17 (US4-S4 bis S6).
- **FR-T33**: Bei den Zuständen "Kein Netz" und "verworfen" (025) MUSS die Tafel dieselbe Zeile in `rot-hell` mit dem Wortlaut aus 025 zeigen (US4-S6).
- **FR-T34**: Nach dem Schlusspfiff MUSS "Dein Spiel" entfallen und das Spiel unter "Vorbei" stehen; ein angelegtes, nie angepfiffenes Spiel steht nur an seinem Spieltag unter "Dein Spiel" (am Vorabend angelegt zählt zum nächsten Tag, Spec 006 US3-S12, wie "Gleich" in 026), ein angepfiffenes vom Vortag zählt als beendet (Spec 006 FR-L16); ein Handy ohne lokales Spiel, dessen gemerkter Name im Dienst als Ticker eines laufenden Spiels steht, MUSS "Dein Spiel" mit "Weiter tickern" zeigen; der Tipp MUSS dort die Rückfrage aus 025 FR-F35, Zeile 2 öffnen und erst nach "Übernehmen" übernehmen (US4-S7, S8).
- **FR-T35**: Mehrere eigene Spiele MÜSSEN als kompakte Tafeln stehen, laufende vor noch nicht angepfiffenen, innerhalb der Gruppe neuestes zuerst, mit je eigenem "Weiter tickern" stehen (US4-S10).
- **FR-T36**: Auf dem Eltern-Spielbildschirm MUSS oben links der Zurück-Pfeil mit dem Wort "Spieltag" stehen (Bedienfläche mindestens 64 × 64 pt, zugänglicher Name "Zurück zum Spieltag"); der Zweitknopf "Zum Spieltag" in der Kopfzeile entfällt (US4-S1). Das ändert Spec 024 FR-E15 und US1-S5.
- **FR-T37**: In "Neues Spiel" für Eltern MUSS der Zurück-Pfeil ebenfalls das Wort "Spieltag" zeigen; "Zum Spieltag" bleibt nur als Hauptknopf nach dem Schlusspfiff und in Bändern (025) (US4-S7, S11).

**Schutz und Spiel läuft schon (US5)**

- **FR-T38**: "Los geht’s" MUSS gegen Doppeltipps gesperrt sein (ein Spiel); der Knopf zeigt "Wird gestartet …" (US5-S1).
- **FR-T39**: Zwei fast gleichzeitige Starts MÜSSEN zu genau einem Spiel führen; das andere Handy MUSS spätestens nach 3 Sekunden "<Name> tickert bereits." im Blatt zeigen (Spec 024 FR-E11, US5-S2, S3).
- **FR-T40**: Nach "Los geht’s" MUSS der Spielbildschirm "Anpfiff" und "Spiel läuft schon" (Spec 023) nebeneinander zeigen; "Spiel läuft schon" bleibt der Weg bei laufendem Spiel (US5-S5).
- **FR-T41**: Erfassen und Nachsenden nach Netzverlust MÜSSEN unverändert gelten; das Blatt DARF den Start ohne Netz verhindern, nie aber eine laufende Erfassung (US5-S4, S6).

**Trainer-Wege und Übernehmen (US6)**

- **FR-T42**: Auf Trainer-Handys MUSS "Selbst tickern" "Neues Spiel" öffnen; Trainer starten über "Neues Spiel"; Blatt und Namensfrage erscheinen dort nicht, die freie Spielseite hat dort keinen Hauptknopf "Ich tickere dieses Spiel" (028); die Torschützen-Auswahl bleibt unverändert (US6-S1, S2).
- **FR-T43**: "Spiel übernehmen" MUSS für Eltern nur im Spielmenü "…" der Spielseite stehen (026 FR-W34), nicht als Zweitknopf und nicht im Tickern-Blatt; die Rückfrage folgt 025 FR-F35 (Zeile Spielmenü Eltern) und fragt bei fehlendem Namen das Feld "Dein Vorname (sehen alle, nicht den deines Kindes)" mit ab (US6-S3, S4).

**Bedienung und Gestaltung**

- **FR-T44**: Alle Bedienelemente der neuen und geänderten Bildschirme (Hauptknöpfe, Zweitknöpfe, "Abbrechen", "OK", Raster, Fußzeile, "Rückgängig", Zurück-Pfeil) MÜSSEN mindestens 64 pt hoch und breit sein; keines liegt in einem anderen Bedienelement; Eingabefelder sind mindestens 56 pt hoch.
- **FR-T45**: Alle Texte MÜSSEN bei 200 % Schrift ohne Umbruch mitten im Wort und ohne abgeschnittene Bedienelemente erscheinen, auf dem iPhone SE, in hell und dunkel; Farben nur über Tokens (`rot-tief`, `rot-hell`, `on-rot`, `ink`, `surface`), keine neuen Werte.
- **FR-T46**: Für die Sache MUSS überall "Spieltag" stehen; "Dashboard", "Spiele verfolgen" (als Seitentitel) und "Zuschauer-Link" DÜRFEN in den hier berührten sichtbaren Texten nicht vorkommen ("Link" bzw. "Link für Eltern" ist erlaubt).

### Key Entities

- **Freies Spiel**: Planspiel von heute, nicht beendet, ohne Ticker, mit erlaubtem Eltern-Tickern und Netz auf dem Handy; bestimmt, ob die Spielseite "Noch niemand tickert" mit Hauptknopf zeigt.
- **Tickern-Blatt**: Dialog vor dem Start mit Titel, Vorname (gemerkt), Kader-Zeile (nur Anzahl), "Los geht’s", "Abbrechen"; wechselt bei Bedarf in die Fälle "aus", "tickert bereits", "nicht mehr frei", "Kein Netz".
- **Auswahl-Schritt**: Schritt 1 (Torschütze) oder 2 (Vorlage) des angedockten Felds auf Eltern-Handys; das Feld gehört zu genau einem Tor und läuft per Countdown aus.
- **Dein Spiel**: Abschnitt des Spieltags für nicht beendete Spiele, die dieses Handy tickert; Tafel mit Marke "Du tickerst" und "Weiter tickern".
- **Ticker-Name** (Spec 024): Vorname der tickernden Person, jetzt nur noch im Blatt erfragt.

## Hilfe *(mandatory)*

Einträge in `src/domain/help-entries.ts`; Bezeichnungen wörtlich wie in der App, nur fiktive Namen. Texte werden mit den Änderungen von 025 und 026 am selben Eintrag abgestimmt (ergänzen statt ersetzen).

| Eintrag | Änderung | Quelle |
|---|---|---|
| `eltern-tickern` "Wie tickere ich ein Spiel als Elternteil?" | geändert: Weg ist "Ich tickere dieses Spiel" auf der Spielseite (Ticker-Knopf unter der Spielzeile), ein Blatt mit deinem Vornamen ("nicht den deines Kindes", gemerkt), dann "Los geht’s"; "Wie heißt du?" und "Name ändern" entfallen; fehlt das Spiel: "Spiel nicht dabei? Selbst tickern"; läuft es schon: "Spiel läuft schon"; ohne Netz geht der Start nicht, später schon; "‹ Spieltag" zurück | 027 US1, 027 US2, 027 US5 |
| `torschuetze-eltern` "Wie trage ich als Elternteil den Torschützen ein?" | neu (nur Eltern): ganzer Kader in drei Spalten, "Weiß nicht" und "Eigentor Gegner", Schritt 2 "Wer hat vorgelegt?" mit "Keine / weiß nicht" (Torschütze bleibt ausgegraut stehen), schließt nach 8 bzw. 5 Sekunden; Gegentor ohne Auswahl; "Rückgängig"; Torliste für später. Statt Ergänzung von `torschuetze` und `vorlage` (Umsetzung PR 3): beide wären über 600 Zeichen gekommen (Spec 010 FR-H09), und Eltern sehen nur freigegebene Einträge; die Trainer-Einträge bleiben unverändert | 027 US3 |
| `wer-tickert` "Wie sehe ich, ob schon jemand tickert?" | geändert: "Spiel übernehmen" steht im Menü "…" der Spielseite (Abstimmung mit 026 FR-W34); startet jemand kurz vor dir, zeigt das Blatt "Paul tickert bereits." mit "Zuschauen" und "Abbrechen"; ein Doppelstart gibt nie zwei Spiele; Trainer starten über "Neues Spiel" | 027 US2, 027 US5, 027 US6 |
| neu `dein-spiel` "Wie komme ich zu meinem Spiel zurück?" (für Eltern, Thema Live-Spieltag) | "‹ Spieltag" oben links; auf dem Spieltag steht ganz oben "Dein Spiel" mit "Du tickerst" und "Weiter tickern"; das Spiel läuft und sendet weiter, auch wenn du den Spieltag ansiehst; fehlt das Spiel auf dem Handy, fragt "Weiter tickern" erst "… Übernehmen?" (gleicher Vorname möglich, US4-S8) | 027 US4 |
| `eltern-dashboard` "Wie verfolge ich die Spiele als Elternteil?" | geändert: ergänzt den Verweis auf `dein-spiel` (Abstimmung mit 026) | 027 US4 |
| `spiel-aus-plan` (Trainer) | geändert: ergänzt, dass "Spiel nicht dabei? Selbst tickern" für Trainer in "Neues Spiel" führt, ohne Namensfrage und ohne Tickern-Blatt | 027 US6 |

Kein Eintrag entfällt. Neu kommt nur `dein-spiel` dazu. Die Sätze "Wie heißt du?", "Du tickerst … als …" und "Name ändern" kommen in keinem Eintrag mehr vor.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-027-01**: Vom Ticker-Knopf auf dem Spieltag bis zum Spielbildschirm eines Planspiels braucht ein Elternteil höchstens 3 Tipps (Ticker-Knopf, "Ich tickere dieses Spiel", "Los geht’s"), beim ersten Mal plus Namenseingabe im selben Blatt. Vorher waren es 2 Tipps, beim ersten Mal 3 Tipps auf zwei Blättern: Für Wiederkehrer kostet die Spielseite einen Tipp mehr (Festlegung 1), dafür gibt es weniger Fehlstarts.
- **SC-027-02**: Über "Spiel nicht dabei? Selbst tickern" sind es höchstens 4 Tipps plus Gegnername (Selbst tickern, Mannschaft nur bei mehr als einer, "Weiter zum Anpfiff", "Los geht’s").
- **SC-027-03**: Ein Tor mit Torschütze und Vorlage braucht 3 Tipps (Tor-Knopf, Name, Name); ohne Wissen 1 bis 2 Tipps ("TOR", ggf. "Weiß nicht").
- **SC-027-04**: Mit 12 Namen sind Feld, Fußzeile und beide Tor-Knöpfe auf 375 × 667 pt gleichzeitig ohne Scrollen sichtbar, in hell und dunkel (automatischer Test auf dem Profil `iphone-se`).
- **SC-027-05**: Alle neuen und geänderten Bedienelemente messen mindestens 64 pt in Höhe und Breite (automatischer Test über alle Profile).
- **SC-027-06**: Bei 200 % Schrift bricht in Blatt, freier Spielseite, Raster und "Dein Spiel" kein Wort mitten im Wort (automatischer Test).
- **SC-027-07**: Zwei fast gleichzeitige Starts führen in 100 % der Testfälle zu genau einer Tafel im Spieltag.
- **SC-027-08**: Aus dem eigenen Spiel zurück zum Spieltag und wieder ins Spiel braucht 2 Tipps ("‹ Spieltag", "Weiter tickern"), ohne dass Uhr, Stand oder Tore verloren gehen.
- **SC-027-09**: Das Tickern-Blatt zeigt in keinem Testfall einen Kadernamen; im Netzwerk-Wächter entstehen keine Anfragen an Dritte.
- **SC-027-10**: Alle neuen Bildschirme und Blätter haben keine axe-Verstöße und bestehen die Kontrastmatrix beider Themes.

## Assumptions

- 025 und 026 sind umgesetzt oder werden vorher bzw. in derselben Welle ausgeliefert; 027 nutzt deren Statuszeile, Meldeband, Tafel, Spielseite, Platzierung der Knöpfe und den festen Platz "Spiel nicht dabei? Selbst tickern". Höhenrechnung für 375 × 667 pt (Standardschrift, ohne Band): Zurück-Pfeil 64, Statuszeile höchstens 56 (025 FR-F19), Feld mit Kopfzeile 64, vier Reihen à 64 mit Abständen (274) und Fußzeile 64 plus Rändern etwa 434, Tor-Leiste 64 plus Ränder etwa 80; Summe rund 634 pt. Das trägt 12 Namen; ob 12 oder nur 9 Namen gelten, belegt der Plan per Prototyp (FR-T25). Ein Band aus 025 (FR-F27/F30) braucht zusätzliche Höhe, dann scrollt das Raster. Zeigt 025 die Statuszeile höher, gilt dasselbe.
- Mechanik, Dienst und Nachrichtenformat bleiben unverändert (Spec 024, Spec 006 US2 und US6); "Kader ist da (<Anzahl>)" zählt aus der geteilten Kader-Kopie, die das Handy ohnehin hat (Constitution II unverändert).
- Das Mockup (Version 3, Schritte p1 bis p9) gilt als Review B; Abweichungen von ihm stehen unter "Festlegungen bei der Spezifikation" (Nr. 6, 7, 8, 9, 10).
- Maßstab ist das iPhone SE (375 × 667 pt) im Hochformat, Home-Bildschirm-Fassung; in Browsern mit Leisten ist weniger Höhe verfügbar, dann scrollt das Raster.
- Der Ticker-Name ist ein Vorname bzw. Spitzname der tickernden Person, kein Kindername (Spec 024); er erscheint nicht in Kader-Texten.
- Trainer-Handys behalten ihre Torschützen-Auswahl; eine Angleichung an das Eltern-Raster kann später folgen.
- "Heute", "nicht beendet" und der 30-Minuten-Zeitpunkt des Ticker-Knopfs auf dem Spieltag bestimmen sich nach 026; hier gilt nur, was auf der Spielseite danach passiert.
