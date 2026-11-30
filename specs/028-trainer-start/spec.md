# Feature Specification: Trainer-Start, Zuschauen und Live für Eltern (Redesign Spieltag, Welle 3)

**Feature Branch**: `028-trainer-start` (Arbeitszweig `claude/charming-hawking-5v3kr9`)

**Created**: 2026-11-29

**Status**: Review A und B durch Freigabe des Programms erlassen (29.11.2026, `docs/redesign-spieltag/orchestrierung.md`). Mockup: https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3)

**Nachtrag durch Spec 027 PR 2 (30.11.2026)**: Festlegung 12, US3-S6, FR-C31: Das eigene laufende Spiel steht jetzt als „Dein Spiel“ ganz oben (gerahmte Tafel, Marke „Du tickerst“, „Weiter tickern“, 027 FR-T30) und nicht zusätzlich unter „Jetzt“ (027 FR-T31).

**Input**: `docs/redesign-spieltag/konzept.md`, Abschnitt „028 Welle 3: Trainer“ und die Entscheidungen „Trainer-Start“, „Übernehmen“, „Trainer-Navigation“, „Kader-Freigabe“, „Fehlerkorrektur“, „QR-Code“, „Bedienung“, „Datenschutz“ und „Begriffe“; Mockup Version 3, Reiter „Trainer“ (Schritte 1 bis 6). Anlass (Hallenturnier 28.11.2026): Trainer erkannten schwer, dass schon ein Spiel läuft, und wie man passiv zuschaut.

## Ausgangslage

Gesichtet am 29.11.2026 in Specs, Code und Mockup:

- **Startbildschirm eines gekoppelten Trainer-Handys** (Spec 018 FR-001, Spec 020 FR-E01, Spec 022 FR-F05): rote Kopfzeile „TORTICKER“, darunter Wappen (100 pt hoch) und „Sportvg Feuerbach“, dann die Knöpfe in fester Reihenfolge („Heute tickerst du“ nach Spec 015 FR-P28, „Spiel fortsetzen: <Gegner>“ bei eigenem offenem Spiel, „Neues Spiel“, gegebenenfalls die Karte „VON ELTERN GETICKERT“ nach Spec 024 US5, je laufendem Spiel eines anderen Handys „<Mannschaft> übernehmen“, „Spiele verfolgen“, „Eltern live zuschauen lassen“, Karte „Trainer? …“ nur ohne diesen Knopf, Installationshinweis). Fundstellen: `src/ui/screens/start.tsx`, `src/ui/components/live-start.tsx` (`StartLive`), `src/ui/components/start-offers.tsx` (`StartOffers`), `src/platform/live-watch.ts` (`watchStart`), `src/domain/live-board.ts` (`takeoverOffers`, `parentGameOffers`).
- **„E2 übernehmen“** (Spec 018 US2): roter Rahmen, Unterzeile mit Stand und Minute, **ohne Namen des Tickernden**; Rückfrage „E2 gegen TSV Musterstadt übernehmen?“ mit „Ab dann sendet nur noch dieses Handy. Das andere Handy erfasst nur noch für sich.“ (Spec 025 ersetzt „Das andere Handy“ durch den Namen). Das Angebot erscheint nur mit Verbindung zum Dienst und nur für Mannschaften, für die das Handy senden darf (018 FR-004). Es ist die einzige Stelle, an der der Start ein laufendes Spiel zeigt; Trainer erkannten es im Turnier schlecht (Konzept, Befund P1).
- **Spiele verfolgen**: Startknopf mit Unterzeile „<Titel> · <Mannschaften>“ (018 FR-002) öffnet `#/live-spieltag/dashboard`, die Dashboard-Ansicht in der App (`AppDashboardScreen`) mit Titel des Live-Spieltags und der Navigationsleiste „Spiel · Historie · Mehr“. Auf den Karten bietet ein Trainer-Handy den Zweitknopf „Spiel übernehmen“ (Spec 024 US4-S5, `dash-takeover-<Mannschaft>`).
- **Live für Eltern** (`#/live-spieltag`, Spec 020 FR-E12 bis FR-E14, `src/ui/screens/live.tsx`): oben Titel, Satz „Eltern sehen Stand, Minute und Tore live, ohne App. Der Link gilt die ganze Saison.“, Hauptknopf „Link für Eltern teilen“, „Dashboard ansehen“; darunter eingeklappt „Für Trainer“ mit den Karten „TRAINER“, „MANNSCHAFTEN“, „ELTERN DÜRFEN TICKERN“ (Spec 024 US4, ganze Zeile tippbar), „SPIELPLAN“, „VERWALTEN“. Die Kader-Freigabe für Eltern hängt an der Frage „Kader mit den Trainern teilen?“ beim Teilen des Trainer-Links bzw. am Schalter „Mit Trainern geteilt“ im Kader (Spec 016 FR-B02); ob Eltern-Handys einen Kader sehen, ist auf der Seite nicht erkennbar. Der Dienst hält je Kader eine Kopie für Eltern (`viewerSquad`, `src/platform/squad-sync.ts`) nur für Mannschaften mit erlaubtem Tickern (Spec 024 FR-E22).
- **Kein QR-Code** in App und Repository (`grep -ri qr src` ohne Treffer). Der Link für Eltern ist rund 350 bis 450 Zeichen lang (Adresse plus `#/live/<Base64 aus Thema, Schlüsseln und Titel>`, `src/domain/live-link.ts`); der Plan misst ihn.
- **Mockup Version 3** (Reiter „Trainer“): `t1` Start mit Live-Tafel im Bereich von Wappen und Vereinsname (208 pt hoch), `t1b` Start ohne Spiel mit Wappen, `t2` Spielseite „Zuschauen“ mit „…“, `t3` Spielmenü mit „Stand als Text teilen“ und „Spiel übernehmen“, `t4` „Spiele verfolgen“ als Spieltag mit Trainer-Leiste, `t5` „Live für Eltern“ mit den Karten „Eltern einladen“ und „Eltern dürfen tickern“ und eingeklapptem „Für Trainer“, `t6` Blatt „QR-Code“. Das Mockup zeigt einzelne Bedienelemente kleiner als 64 pt (Menüsymbol 44 pt, Schalterzeile 52 pt, Knopf der Tafel 56 pt); verbindlich sind das Konzept („Bedienung: alle Aktionen mindestens 64 pt“) und Constitution I.
- **Sichtbare Begriffe, die dieser Spec unterliegen** (Fundstellen per `grep` nach „Dashboard“, „Zuschauer-Link“, „Spiele verfolgen“ in `src/` und `src/domain/help-entries.ts`):

| Fundstelle | Heute | Künftig |
|---|---|---|
| `new-game.tsx` Schalter beim Anlegen | „Live aufs Dashboard“ | „Live im Spieltag“ |
| `live.tsx` Knopf (Handy mit Live-Spieltag ohne Karte „Eltern einladen“, Lead-Handy) | „Dashboard ansehen“ | „Spieltag ansehen“ |
| `live.tsx` Knopf (nur gemerkter Link, ohne Live-Spieltag) | „Dashboard „<Titel>“ ansehen“ | „Spieltag „<Titel>“ ansehen“ |
| `live.tsx` Meldung nach „Titel ändern“ | „Titel geändert. Das Dashboard zeigt ihn gleich.“ | „Titel geändert. Der Spieltag zeigt ihn gleich.“ |
| `live.tsx` Rückfrage „Mannschaft entfernen“ | „Das Dashboard zeigt E2 danach nicht mehr, und kein Trainer-Handy sendet mehr E2-Spiele. …“ | „Der Spieltag zeigt E2 danach nicht mehr, …“ |
| `live.tsx` Lead-Handy, Hinweistext | „… geht ab dem Anlegen automatisch aufs Dashboard. …“ | „… geht ab dem Anlegen automatisch in den Spieltag. …“ |
| `live.tsx` Titel-Blatt | „Das Dashboard zeigt den neuen Titel, sobald dieses Handy Netz hat. …“ | „Der Spieltag zeigt den neuen Titel, sobald dieses Handy Netz hat. …“ |
| `settings.tsx` Hilfetext zum Namen | „… und auf dem Dashboard („Trainer … tickert bereits“)“ | „… und im Spieltag („Trainer … tickert bereits“)“ |
| `live-others.tsx` (nur für Screenreader) | „Andere Spiele, Dashboard öffnen: “ | „Andere Spiele, Spieltag öffnen: “ |
| `live-dashboard.tsx` Seitentitel in der App | Titel des Live-Spieltags („Unser Spieltag“) | „Spieltag“ (Titel des Live-Spieltags als Anlass in der Unterzeile, Kopf nach Spec 026) |
| `live-dashboard.tsx` Fehlerseite des Links für Eltern („Dieser Zuschauer-Link ist nicht gültig. …“) | gehört zu Spec 026 (Eltern-Seite); nur der Vollständigkeit halber genannt | Zuständigkeit 026 |

  Hilfe-Einträge mit „Dashboard“ oder „Zuschauer-Link“ im Text (`help-entries.ts`): `spiel-laeuft-schon`, `tor-nachtragen`, `uhr-korrigieren`, `naechstes-spiel` (zusätzlich „Live aufs Dashboard“), `vorlage-teilen`, `spiel-korrigieren`, `andere-spiele`, `spiele-verfolgen`, `eltern-tickern-aus`, `kopplung-beenden`, `spiel-vorabend` (Trainer-Texte, dieser Spec); `eltern-home` („Der Zuschauer-Link gilt …“) und `letzte-spiele` („Ganz unten auf dem Dashboard …“) sind Eltern-Einträge der Spec 026. Der Startknopf „Spiele verfolgen“ (Einträge `trainer-link`, `navigation`) und der Navigationseintrag „Live für Eltern“ bleiben.

## Festlegungen bei der Spezifikation

Review A und B sind erlassen; Lücken des Konzepts sind wie folgt gefüllt.

1. **Live-Tafel nur auf gekoppelten Trainer-Handys.** Nur sie hören auf dem Start mit (Spec 018 FR-006, Constitution II, Netzwerk-Wächter). Handys mit nur gemerktem Link für Eltern, ohne Spieltag oder nach „neu ausgestellt“ zeigen das Wappen wie heute und bauen auf dem Start keine Verbindung auf.
2. **Die Tafel zeigt nur Spiele anderer Handys.** Ein Spiel, das dieses Handy selbst sendet, kommt nie in die Tafel (wie 018 FR-004, US2-S5); dafür bleibt „Spiel fortsetzen: <Gegner>“ der Weg zurück ins eigene Spiel. Wurde das eigene Spiel von einem anderen Handy übernommen, steht es als Spiel eines anderen Handys in der Tafel (wie 018, Randfall „Eigenes Spiel wurde übernommen“). Der Zusatz „· n läuft“ am Knopf „Spiele verfolgen“ zählt dieselben Spiele.
3. **Alle Mannschaften des Spieltags erscheinen in der Tafel**, nicht nur die eigenen. „Spiel übernehmen“ gibt es weiter nur für Mannschaften, für die das Handy senden darf (018 FR-004).
4. **Mehrere Spiele**: genau ein laufendes Spiel eines anderen Handys ergibt die normale Tafel (Spec 026 US1, Varianten normal und große Schrift gestapelt) mit Knopf „Zuschauen“; ab zwei Spielen die **Sammeltafel „<n> Spiele laufen“**, die diese Spec selbst als FR-C05 definiert (Inhalt, feste Höhe, große Schrift). Spec 026 FR-W11 nennt für den Trainer-Start nur die normale Tafel.
5. **Feste Höhe, auch bei großer Schrift.** Der Kopfbereich des Starts (Wappen und Vereinsname samt Abständen, heute rund 215 pt) hat in allen Zuständen dieselbe Höhe. Bei Standardschrift ist es die heutige. Bei größerer Schrift wächst er mit der Schrift, bleibt aber auf einem gekoppelten Handy in jedem Zustand gleich hoch (Reserve für die höchste Darstellung, die gestapelte einzelne Tafel); Handys ohne Kopplung behalten die heutige Höhe, weil bei ihnen keine Tafel erscheinen kann. So rutscht kein Knopf, wenn ein Spiel beginnt oder endet (Spec 018 E3). Bei 200 % entfällt in der gestapelten Tafel die Phasenzeile (Mannschaften, Stand, Name, Knopf bleiben); das gilt unabhängig davon, ob der Platz sonst reichen würde.
6. **Offline und veraltet** (Wortlaute wie Spec 026 US1-S10, US1-S13). Eine schon gezeigte Tafel bleibt bei Netzverlust stehen; ohne eigene Statuszeile (der Start hat keinen Kopf) trägt sie selbst die Zeile „Keine Verbindung · Stand von 12:04 Uhr“ an Stelle der Zeile mit dem Namen, ohne Alter und ohne Warnung (wie 026); „Zuschauen“ bleibt bedienbar (letzter Stand). Nach einem Start ohne Netz oder vor dem ersten Empfang steht das Wappen (ein gemerkter Stand von früher zeigt keine Tafel; wie 018 FR-004 für das Übernehmen). „Spiel übernehmen“ geht nur mit Verbindung. Bei laufender Uhr und fünf oder mehr Minuten ohne Meldung des tickernden Handys steht in der Zeile „· Seit <n> Min keine Meldung vom Spielfeld“ (mit Funkloch-Symbol, hervorgehoben), sonst „· gerade aktualisiert“ bzw. „· vor <n> Min aktualisiert“.
7. **Start-Angebote unverändert** (Spec 018 FR-001, FR-007, Spec 020 FR-E01, FR-E62, Spec 022 FR-F05): „Heute tickerst du“, „Spiel fortsetzen: <Gegner>“, „Neues Spiel“ samt Rückfrage „bereits ein Spiel dieser Mannschaft“ (Spec 006 FR-L22, 30-Minuten-Grenze), die Karte „VON ELTERN GETICKERT“ (Spec 024 US5, bleibt eine zeitlich begrenzte Frage und kann wie heute Knöpfe nach unten schieben), „Spiele verfolgen“, „Eltern live zuschauen lassen“ (teilt weiter mit einem Tipp den Link; das Mockup zeigt nur die Seite dahinter), die Karte „Trainer? …“ und der Installationshinweis. **Nur „<Mannschaft> übernehmen“ (Spec 018 US2) entfällt vom Start.**
8. **Rückfragen zum Übernehmen**: Die Wortlaute (Beschreibung im Menü und Rückfrage) stammen aus Spec 025 FR-F35, Zeile „Spielmenü Trainer“; bei Abweichung gilt 025 (Beschreibung im Menü nach Zeile 3, Rückfrage wie Zeile 1). Sie sind geschlechtsneutral. Rückfrage: Titel „E2 gegen TSV Musterstadt übernehmen?“, Text „Feuerbach E2 2:1 TSV Musterstadt · 14'. Ab dann sendet nur noch dieses Handy. Paul erfasst nur noch für sich.“, Knöpfe „Spiel übernehmen“ und „Abbrechen“. Bei einem Trainer als Tickerndem „Trainer Kai“; ohne bekannten Tickernden „Ein anderes Handy“ (nie „Das andere Handy“).
9. **Satz im Menü** weicht vom Mockup ab: statt „Er sieht „Trainer <Name> tickert jetzt“ und schaut danach zu.“ steht „Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr.“ Das abgelöste Handy erfasst lokal weiter (Spec 024 FR-E12) und schaut nicht zu; der Satz verspricht nichts anderes und vermeidet „er“ und „sie“ (Spec 025 FR-F35).
10. **„Zuschauen“-Fassung der Spielseite nur für Handys mit Trainer-Link.** Handys mit nur gemerktem Link für Eltern bekommen in der App die Eltern-Spielseite aus Spec 026 unverändert (ohne „…“, Satz „Tore kommen von selbst.“); sie können nicht übernehmen.
11. **Kein „…“ bei beendeten Spielen.** Beendete Spiele öffnen die Spielseite wie in Spec 026 ohne Menü und ohne den Satz „Du schaust zu.“ (nichts mehr zu übernehmen; Korrigieren siehe FR-C27).
12. **Spieltag in der App**: Kopf mit Zurück-Pfeil „‹ Start“, Titel „Spieltag“ und der Unterzeile (Datum und Anlass) aus 026, ohne „Ton“, „Teilen“ und Hilfe-Symbol (Ton und Vibration gelten nur in der Eltern-Ansicht, Spec 020 FR-E27; Teilen und Hilfe haben Trainer unter „Live für Eltern“ und „Mehr“). Ticker-Knöpfe „Ich tickere dieses Spiel“ erscheinen auf Trainer-Handys nicht (Trainer starten über „Heute tickerst du“ und „Neues Spiel“, Spec 015); „Spiel nicht dabei? Selbst tickern“ öffnet „Neues Spiel“. Der Zweitknopf „Spiel übernehmen“ auf den Karten (Spec 024 US4-S5) entfällt zugunsten des Menüs „…“ (Spec 026 FR-W34). Das eigene laufende Spiel dieses Handys steht als Tafel „Dein Spiel“ mit „Weiter tickern“ (Variante aus Spec 027; solange 027 fehlt, die normale Tafel mit „Du tickerst“ und „Weiter tickern“).
13. **„Dashboard ansehen“** entfällt auf „Live für Eltern“ bei Handys mit Live-Spieltag und Organisator-Schlüssel (das Mockup zeigt ihn nicht; der Weg ist „Spiele verfolgen“ auf dem Start). Wo es keinen Start-Weg gäbe (Lead-Handy, nur gemerkter Link), bleibt der Knopf als „Spieltag ansehen“.
14. **Kader-Status** (Zustände in US5) wird aus der Kopie abgeleitet, die der Dienst für die Mannschaft hält. Der Knopf „Kader verteilen“ öffnet das bestehende Blatt „Kader mit den Trainern teilen?“ (Spec 016 FR-B02) ohne den Trainer-Link zu teilen, mit dem Kader dieser Mannschaft vorangekreuzt. Ein Schalter teilt nie stillschweigend einen Kader, den der Trainer noch nicht geteilt hat (Datenschutz).
15. **Blatt „Kader mit den Trainern teilen?“** nennt künftig auch Eltern: „Alle mit dem Trainer-Link sehen diese Vornamen und Rückennummern. Eltern sehen sie nur beim Tickern, solange „Eltern dürfen tickern“ für die Mannschaft an ist.“ (das gilt seit Spec 024 FR-E22 so; der Text nennt es bisher nicht).
16. **QR-Code**: kodiert genau den Link, den „Link für Eltern teilen“ teilt (nur die Adresse, ohne Begleittext); immer dunkle Module auf hellem Grund mit Ruhezone, auch im dunklen Theme (Farben aus `design/tokens.json`, kein neuer Wert); niedrigste Fehlerkorrekturstufe, damit der Code grob bleibt; lokal erzeugt, keine Anfrage an Dritte; nachgeladen, das Hauptbundle wächst nicht. Erzeuger selbst geschrieben oder Bibliothek nur mit Begründung in `research.md` (Konzept, „QR-Code“).
17. **Handys ohne sendbare Mannschaft** (Trainer-Link, aber nur zum Zuschauen) sehen Tafel, Spielseite und „Stand als Text teilen“; „Spiel übernehmen“ fehlt, der Satz lautet dann „Du schaust zu.“.
18. **Begriff „Live-Spieltag“** bleibt als Name der Einrichtung (Knopf „Live-Spieltag anlegen“, Hilfe-Thema „Live-Spieltag“, Hilfe-Titel „Wie richte ich einen Live-Spieltag ein?“); das Konzept nennt nur „Dashboard“, „Spiele verfolgen“ (als Seitentitel) und „Zuschauer-Link“. „Live-Link für Eltern“ im Blatt „Teilen“ (Spec 020 FR-E18) bleibt.
19. **Lead-Handys der ersten Version** bekommen die Karte „Eltern einladen“ (Link und QR-Code, beides braucht nur den Link für Eltern), aber nicht „Eltern dürfen tickern“ (nur Organisator, Spec 024 FR-E18).
20. **Spielmenü „…“**: Das Menü selbst (oben rechts auf der Spielseite eines laufenden Spiels, das ein anderes Handy tickert, mit „Spiel übernehmen“ samt 5-Minuten-Fall) definiert Spec 026 FR-W34, für Eltern und Trainer. Diese Spec ergänzt für Trainer nur den Eintrag „Stand als Text teilen“ und den Satz „Du schaust zu. Eingreifen nur über „…“.“ und legt die Rückfragen nach 025 FR-F35 fest (Festlegung 8). Im Tickern-Blatt gibt es kein „Übernehmen“ (Spec 026).
21. **Freie Spielseite auf Trainer-Handys**: Ein Spiel, das niemand tickert, zeigt auf einem Trainer-Handy „Noch niemand tickert“ ohne den Hauptknopf „Ich tickere dieses Spiel“ (Spec 027); Trainer starten über „Neues Spiel“ bzw. „Heute tickerst du“ (Festlegung 12).
22. **Weg zum Spieltag aus dem Spielbildschirm**: Vom Spielbildschirm eines Trainers geht es zum Spieltag nur über den Start mit „Spiele verfolgen“ („Spiel“ in der Leiste, dann „Spiele verfolgen“). Das Kennzeichen „Live“ in der Kopfzeile führt nicht mehr dorthin (Spec 025 Festlegung F6). Unverändert bleibt die Zeile „andere Spiele“ im Spielbildschirm (Spec 006 US4), die den Spieltag öffnet; Ausnahme von der Regel, weil sie ein bestehender, eigener Weg ist.

### Start-Angebote nach dieser Spec (Spec 018 E3 gewahrt)

| Reihenfolge | Bereich bzw. Knopf | Zustand |
|---|---|---|
| 1 | Kopfzeile „TORTICKER“ | unverändert |
| 2 | **Kopfbereich** (fest hoch): Wappen und „Sportvg Feuerbach“, oder Live-Tafel bei laufendem Spiel eines anderen Handys | neu: Tafel möglich |
| 3 | „Heute tickerst du“ (falls Vormerkungen) | unverändert |
| 4 | „Spiel fortsetzen: <Gegner>“ (falls eigenes offenes Spiel, Hauptknopf) | unverändert |
| 5 | „Neues Spiel“ (Hauptknopf ohne eigenes offenes Spiel) | unverändert |
| 6 | Karte „VON ELTERN GETICKERT“ (falls vorhanden) | unverändert |
| 7 | ~~„<Mannschaft> übernehmen“~~ | **entfällt** (Weg: „Zuschauen“, „…“, „Spiel übernehmen“) |
| 8 | „Spiele verfolgen“ mit Unterzeile, neu mit „· n läuft“ | Unterzeile ergänzt |
| 9 | „Eltern live zuschauen lassen“ | unverändert |
| 10 | Karte „Trainer? …“ (nur ohne Knopf 9), Installationshinweis | unverändert |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Auf dem Start sehen, dass ein Spiel läuft (Priority: P1)

Jonas öffnet den Torticker an der Halle. Statt Wappen und Vereinsname steht dort eine Tafel: „Feuerbach E2 2:1 TSV Musterstadt“, „Paul tickert · gerade aktualisiert“ und der Knopf „Zuschauen“. Alle Knöpfe darunter stehen genau da, wo sie sonst stehen. Läuft nichts, ist es wie immer: Wappen und „Sportvg Feuerbach“.

**Why this priority**: Der Anlass des Programms für Trainer. „E2 übernehmen“ ohne Namen wurde im Turnier nicht verstanden; die Tafel zeigt Stand und Tickernden, ohne etwas zu verschieben (Spec 018 E3).

**Abhängig von**: Spec 026 US1 (Tafel); wird zusammen mit US2 ausgeliefert, nach 026 US1 bis US3 (ein PR).

**Independent Test**: Zwei Handys mit demselben Live-Spieltag. Handy A tickert E2 gegen TSV Musterstadt als „Paul“ (Link für Eltern) bzw. als Trainer. Handy B (Trainer-Link, kein eigenes Spiel) öffnet den Start: Tafel mit Stand und „Paul tickert“; Lage von „Neues Spiel“, „Spiele verfolgen“ und „Eltern live zuschauen lassen“ ist dieselbe wie ohne laufendes Spiel.

**Acceptance Scenarios**:

- **US1-S1** **Given** ein gekoppeltes Trainer-Handy, **And** kein Spiel eines anderen Handys läuft, **When** der Start erscheint, **Then** stehen Wappen und „Sportvg Feuerbach“ wie bisher, und die Knöpfe sind wie in der Tabelle „Start-Angebote nach dieser Spec“.
- **US1-S2** **Given** ein anderes Handy tickert E2 gegen TSV Musterstadt (2:1, 2. Halbzeit, 14. Minute) als „Paul“, **When** der Start erscheint, **Then** steht im Kopfbereich statt Wappen und Vereinsname die Tafel mit der Marke „Live“, „2. Halbzeit · 14'“, „Feuerbach E2“, „2:1“, „TSV Musterstadt“, der Zeile „Paul tickert · gerade aktualisiert“ (Name hervorgehoben wie in Spec 024 FR-E06) und dem Knopf „Zuschauen“ (mindestens 64 pt hoch, ganze Breite der Knopfspalte).
- **US1-S3** **Given** US1-S2, **Then** sind Lage und Größe von „Neues Spiel“, „Spiele verfolgen“ und „Eltern live zuschauen lassen“ identisch zum Zustand ohne laufendes Spiel (Abweichung 0 pt, gemessen auf iPhone SE und iPhone 15), **And** auch beim Wechsel zwischen Wappen und Tafel ohne Neuladen verschiebt sich kein Knopf.
- **US1-S4** **Given** US1-S2 und das Handy darf für E2 senden, **Then** gibt es auf dem Start keinen Knopf „E2 übernehmen“, **And** auch bei 35 Minuten ohne Meldung nicht; dann steht in der Tafel bei laufender Uhr „Paul tickert · Seit 35 Min keine Meldung vom Spielfeld“ (mit Funkloch-Symbol, hervorgehoben, Schrift `rot-text`).
- **US1-S5** **Given** ein Trainer-Handy tickert E2 (Name „Jonas“ unter „Dein Name“), **Then** steht „Trainer Jonas tickert · gerade aktualisiert“ (ohne Namen „Trainer tickert · …“); ohne Namen und ohne Trainer-Kennzeichen (ältere Handys) entfällt die Zeile, die Höhe bleibt.
- **US1-S6** **Given** US1-S2, **When** „Zuschauen“ getippt wird, **Then** öffnet die Spielseite „Zuschauen“ (US2).
- **US1-S7** **Given** zwei Spiele anderer Handys laufen (E1 0:0 gegen FV Zuffenhausen, 6. Minute; E2 2:1 gegen TSV Musterstadt, 14. Minute), **Then** zeigt der Kopfbereich die Sammeltafel (FR-C05): Marke „Live“, „2 Spiele laufen“, zwei Zeilen „Feuerbach E1 0:0 FV Zuffenhausen · 6'“ und „Feuerbach E2 2:1 TSV Musterstadt · 14'“, Knopf „Zum Spieltag“ (mindestens 64 pt); der Knopf öffnet den Spieltag (US3); alle Lagen wie in US1-S3.
- **US1-S8** **Given** drei laufende Spiele, **Then** lautet die Kopfzeile „3 Spiele laufen“ und es stehen zwei Zeilen (Reihenfolge des Spieltags) und „Zum Spieltag“; die Höhe bleibt.
- **US1-S9** **Given** dieses Handy tickert ein eigenes Spiel (z. B. gegen SKV Rutesheim), **And** kein anderes Spiel läuft, **Then** steht das Wappen und „Spiel fortsetzen: SKV Rutesheim“ ist der Hauptknopf wie bisher; **Given** zusätzlich läuft ein Spiel eines anderen Handys, **Then** zeigt die Tafel nur dieses, und „Spiel fortsetzen“ bleibt unverändert.
- **US1-S10** **Given** die Tafel steht, **When** das Spiel endet (Schlusspfiff) oder ein anderes Handy es abgibt, **Then** verschwindet die Tafel ohne Neuladen und ohne Verschiebung (Wappen kehrt zurück, bzw. die Tafel zeigt die übrigen Spiele).
- **US1-S11** **Given** die Tafel steht, **When** das Handy das Netz verliert, **Then** bleibt sie mit der Zeile „Keine Verbindung · Stand von 12:04 Uhr“ (Fläche `rot-hell`) an Stelle der Zeile mit dem Namen stehen, **And** „Zuschauen“ bleibt bedienbar und öffnet den letzten Stand; kehrt das Netz zurück, aktualisiert sie sich ohne Neuladen.
- **US1-S12** **Given** das Handy startet ohne Netz oder hat noch nichts empfangen, **Then** steht das Wappen (keine Tafel aus einem gemerkten Stand von früher); Knöpfe sofort bedienbar (Spec 018 SC-003).
- **US1-S13** **Given** kein Live-Spieltag, nur ein gemerkter Link für Eltern, oder „neu ausgestellt“ (Spec 006 US5-S3), **Then** zeigt der Start nie eine Tafel und baut keine Verbindung auf (Netzwerk-Wächter, Spec 018 SC-005), **And** die Knöpfe sind wie heute.
- **US1-S14** **Given** Systemschrift auf 200 %, **Then** zeigt die einzelne Tafel die Variante „große Schrift“ der Spec 026 US1 (Mannschaft, Stand, Mannschaft untereinander) ohne Phasenzeile, Namen brechen nur zwischen Wörtern („TSV“ / „Musterstadt“), in der Sammeltafel entfallen die Stand-Zeilen (FR-C05), die Lage der Knöpfe ist mit und ohne Tafel identisch (Festlegung 5), und auf dem iPhone SE ist „Neues Spiel“ durch Scrollen erreichbar (schon heute ist es bei 200 % nicht ohne Scrollen sichtbar; Plan 028).
- **US1-S15** **Given** iPhone SE (375 × 667 pt) in Standardschrift, ohne eigenes offenes Spiel und ohne Vormerkung, mit einem laufenden Spiel eines anderen Handys, **Then** sind die Tafel mit „Zuschauen“, „Neues Spiel“, „Spiele verfolgen“ und „Eltern live zuschauen lassen“ ohne Scrollen sichtbar, hell und dunkel (Spec 018 SC-004 gilt weiter).
- **US1-S16** **Given** Screenreader, **Then** ist die Tafel ein Bereich mit der Beschriftung „Läuft gerade“; der Knopf heißt für Screenreader „Zuschauen: Feuerbach E2 gegen TSV Musterstadt“; ändert sich der Stand, sagt der Start nichts an (keine Live-Ansage auf dem Start).
- **US1-S17** **Given** der Start mit Tafel, **Then** bleiben „Heute tickerst du“, die Rückfrage unter „Neues Spiel“ (30-Minuten-Grenze, Spec 006 FR-L22), die Karte „VON ELTERN GETICKERT“, „Eltern live zuschauen lassen“, die Karte „Trainer? …“ und der Installationshinweis unverändert.
- **US1-S18** **Given** der Start mit „Spiele verfolgen“, **Then** lautet die Unterzeile bei laufenden Spielen anderer Handys „Unser Spieltag · E1, E2 · 1 läuft“ (bei zwei „· 2 laufen“), ohne laufendes Spiel „Unser Spieltag · E1, E2“ (Spec 018 US1-S1); bei Handys ohne Empfang auf dem Start (nur gemerkter Link für Eltern) ohne den Zusatz.

---

### User Story 2 - Zuschauen und bewusst übernehmen (Priority: P1)

Jonas tippt auf „Zuschauen“. Die Spielseite zeigt Anzeigetafel, wer tickert und alle Tore, wie bei den Eltern. Darunter steht: „Du schaust zu. Eingreifen nur über „…“.“ Muss er übernehmen, tippt er auf „…“, liest „Paul tickert gerade. Er sieht … und sendet nichts mehr.“ und bestätigt mit Namen.

**Why this priority**: Passiv zuschauen und aktives Eingreifen sind getrennt, mit Namen und ohne Rückkanal („Fehler melden“ gibt es nicht).

**Abhängig von**: Spec 026 US2 (Spielseite „Alle Tore“) und FR-W34 (Menü „…“), Spec 025 FR-F35 (Rückfragen); wird zusammen mit US1 ausgeliefert (ein PR).

**Independent Test**: Handy A (Link für Eltern, „Paul“) tickert E2, 1:0, 12'. Trainer-Handy B tippt auf dem Start „Zuschauen“, dann „…“ und „Spiel übernehmen“, bestätigt, erfasst ein Tor; der Spieltag zeigt 2:0 und „Trainer Jonas tickert“, A zeigt „Trainer Jonas tickert jetzt E2. Hier wird nur noch lokal erfasst.“

**Acceptance Scenarios**:

- **US2-S1** **Given** die Spielseite „Zuschauen“ eines laufenden Spiels, **Then** zeigt sie wie die Eltern-Spielseite aus Spec 026 US2 (Anzeigetafel mit Live-Marke und Phase, Zeile „Paul tickert · gerade aktualisiert“, Torliste mit Minute, Torschütze, Vorlage und Stand, Halbzeitstand als Trenner), in der Leiste links „‹ Start“ und rechts das Menü „…“ nach Spec 026 FR-W34 (Beschriftung für Screenreader „Spielmenü“, mindestens 64 × 64 pt), und statt „Tore kommen von selbst.“ den Satz „Du schaust zu. Eingreifen nur über „…“.“.
- **US2-S2** **Given** die Spielseite wurde vom Start geöffnet, **When** „‹ Start“ getippt wird, **Then** zeigt der Start; **Given** sie wurde vom Spieltag geöffnet, **Then** heißt der Pfeil „‹ Spieltag“ und führt dorthin; die Zurück-Taste des Browsers führt jeweils an dieselbe Stelle.
- **US2-S3** **When** „…“ getippt wird, **Then** öffnet das Menü nach Spec 026 FR-W34 (Titel „E2 gegen TSV Musterstadt“, bei Auswärtsspiel „bei“; „Spiel übernehmen“, „Schließen“), und für Trainer steht zusätzlich der Eintrag „Stand als Text teilen“ mit der Unterzeile „Zwischenstand für WhatsApp“ darüber; alle Einträge mindestens 64 pt hoch, nicht verschachtelt; auf dem iPhone SE ist „Schließen“ ohne Scrollen sichtbar.
- **US2-S4** **Given** US2-S3, **Then** lautet die Beschreibung von „Spiel übernehmen“ (Spec 025 FR-F35, Zeile „Spielmenü Trainer“): „Paul tickert gerade. Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. Für einen falschen Torschützen reicht das Korrigieren nach dem Schlusspfiff.“ (tickert ein Trainer, steht „Trainer Kai tickert gerade.“; ist der Tickernde unbekannt, „Ein anderes Handy tickert gerade. Dort steht danach …“; hat dieses Handy keinen Namen unter „Dein Name“, steht „Trainer tickert jetzt“ ohne Namen).
- **US2-S5** **When** „Stand als Text teilen“ getippt wird, **Then** öffnet das Teilen-Menü mit dem Zwischenstand-Text wie im eigenen Spiel (Spec 001 FR-042, Spec 005 US4: Stand, Minute und Torschützen wie in der Torliste dieser Seite, nichts darüber hinaus); ohne Teilen-Menü wird kopiert und das gemeldet wie bisher. Scheitert das Teilen oder das Kopieren, steht auf der Seite die Meldung „Teilen nicht möglich.“ (wie beim Übernehmen „Das hat nicht geklappt.“).
- **US2-S6** **When** „Spiel übernehmen“ getippt wird, **Then** fragt die App (Spec 025 FR-F35, Zeile „Spielmenü Trainer“) „E2 gegen TSV Musterstadt übernehmen?“ mit „Feuerbach E2 2:1 TSV Musterstadt · 14'. Ab dann sendet nur noch dieses Handy. Paul erfasst nur noch für sich.“ und den Knöpfen „Spiel übernehmen“ und „Abbrechen“ (Festlegung 8).
- **US2-S7** **Given** US2-S6, **When** „Spiel übernehmen“ bestätigt wird, **Then** öffnet der Spielbildschirm das Spiel wie in Spec 006 US6-S2 (Gegner, Heim/Gast, Trikots, Spielzeit, laufende Uhr, Tore mit Torschützen) und sendet ab dann allein; das abgegebene Handy zeigt „Trainer Jonas tickert jetzt E2. Hier wird nur noch lokal erfasst.“ (Spec 024 FR-E12) und ändert den Spieltag nicht mehr.
- **US2-S8** **Given** US2-S6, **When** „Abbrechen“ getippt wird, **Then** schließt die Rückfrage, nichts ändert sich, und die Spielseite bleibt offen.
- **US2-S9** **Given** bei laufender Uhr seit 7 Minuten keine Meldung vom tickernden Handy, **Then** steht in der Zeile unter der Tafel „Paul tickert · Seit 7 Min keine Meldung vom Spielfeld“ (Wortlaut wie Spec 026) und die Beschreibung von „Spiel übernehmen“ beginnt „Von Paul kommt seit 7 Min nichts.“ (Spec 024 FR-E13); der Eintrag heißt weiter „Spiel übernehmen“.
- **US2-S10** **Given** keine Verbindung (Statuszeile „Keine Verbindung · Stand von 12:04 Uhr. Aktualisiert sich von selbst.“ wie Spec 026 auf der Seite), **Then** ist „Spiel übernehmen“ nicht wählbar (für Screenreader „nicht verfügbar“) mit dem Hinweis „Keine Verbindung. Übernehmen geht erst wieder mit Verbindung.“, **And** „Stand als Text teilen“ teilt den letzten Stand. **And** der Satz auf der Seite lautet dann „Du schaust zu.“ (er verspricht kein Eingreifen über „…“, solange „Spiel übernehmen“ gesperrt ist). Solange die eigenen Spiele dieses Handys noch nicht geladen sind, zeigt die Seite weder „…“ noch den Satz.
- **US2-S11** **Given** ein Trainer-Handy, das für die Mannschaft des Spiels nicht senden darf, **Then** enthält das Blatt nur „Stand als Text teilen“, und der Satz auf der Seite lautet „Du schaust zu.“ (Festlegung 17).
- **US2-S12** **Given** ein beendetes Spiel, **Then** zeigt die Spielseite kein „…“ und keinen Satz „Du schaust zu.“ (Festlegung 11).
- **US2-S12a** **Given** ein Spiel, das niemand tickert (Spec 027: „Noch niemand tickert“), auf einem Trainer-Handy geöffnet, **Then** steht dort kein Hauptknopf „Ich tickere dieses Spiel“ (Festlegung 21); Trainer starten über „Neues Spiel“ bzw. „Heute tickerst du“.
- **US2-S13** **Given** das Blatt ist offen, **When** das Spiel endet oder ein anderes Handy übernimmt, **Then** zeigt die Rückfrage bei „Spiel übernehmen“ „Das Spiel ist beendet. Übernehmen geht nicht mehr.“ bzw. den neuen Namen; nimmt gleichzeitig ein zweites Handy das Spiel, gilt der Übergabezähler (Spec 006 FR-L23).
- **US2-S14** **Given** das Spiel gehörte diesem Handy und wurde von einem anderen übernommen, **When** hier „Zuschauen“ und „Spiel übernehmen“ gewählt wird, **Then** holt es das Spiel zurück; der aktuelle Stand ersetzt das lokale Spiel (Spec 018, Randfall „Eigenes Spiel wurde übernommen“).
- **US2-S15** **Given** die Spielseite „Zuschauen“, **Then** gibt es keinen Eintrag „Fehler melden“ und kein Bearbeiten fremder Tore (Torliste nicht antippbar); Korrigieren geht nach dem Schlusspfiff über Spec 017 bzw. nach „Spiel übernehmen“ (FR-C27).
- **US2-S16** **Given** Systemschrift 200 %, **Then** brechen die Einträge des Blatts nur zwischen Wörtern, das Blatt scrollt und „Schließen“ ist erreichbar; die Tafel ist wie in Spec 026 gestapelt.
- **US2-S17** **Given** Screenreader und Tastatur, **Then** ist das Blatt ein Dialog mit dem Titel als Namen, der Fokus liegt beim Öffnen im Dialog und kehrt beim Schließen zum Knopf „Spielmenü“ zurück; die Rückfrage wird beim Öffnen vorgelesen.
- **US2-S18** **Given** neue Tore beim Zuschauen, **Then** gelten Hervorhebung, Tab-Titel und Ansage wie in Spec 020 US3, ohne Vibration und Ton in der App (Spec 020 FR-E27).

---

### User Story 3 - Spiele verfolgen zeigt den Spieltag in der App (Priority: P2)

Jonas tippt auf dem Start auf „Spiele verfolgen“ und sieht denselben Spieltag wie die Eltern (Jetzt, Gleich, Vorbei), in der App mit seiner Leiste „Spiel · Historie · Mehr“. Die Seite heißt „Spieltag“.

**Why this priority**: Trainer sehen, was Eltern sehen (Konzept), und die vier Namen der Sache werden zu einem. Der Start-Weg bleibt, der Inhalt kommt aus Spec 026.

**Abhängig von**: Spec 026 US1 bis US5 (Spieltag mit Abschnitten, Filter, Zustand unter der Woche) und US2 (Spielseite); zweiter PR, nach US1 und US2.

**Independent Test**: Live-Spieltag „Unser Spieltag“ mit E1 und E2, ein Spiel läuft auf einem anderen Handy. Trainer-Handy: „Spiele verfolgen“ zeigt „Spieltag“, Abschnitte nach Spec 026, Leiste mit markiertem „Spiel“, kein „Ton“, keinen Ticker-Knopf; „Alle Tore“ öffnet die Spielseite „Zuschauen“ mit „‹ Spieltag“.

**Acceptance Scenarios**:

- **US3-S1** **Given** der Start, **When** „Spiele verfolgen“ getippt wird, **Then** öffnet der Spieltag in der App mit der Kopfzeile „‹ Start“, dem Seitentitel „Spieltag“ und der Unterzeile mit Datum und Anlass (Spec 026), darunter Filter und die Abschnitte „Jetzt“, „Gleich“, „Spiel nicht dabei? Selbst tickern“ und „Vorbei“ wie in Spec 026; der Text „Spiele verfolgen“ steht nicht als Seitentitel.
- **US3-S2** **Given** US3-S1, **Then** steht unten die Trainer-Leiste „Spiel · Historie · Mehr“ mit markiertem „Spiel“; „Spiel“ führt zurück zum Start (Spec 018 US1-S2); die Kopfzeile hat kein „Ton“, kein „Teilen“ und kein Hilfe-Symbol (Festlegung 12).
- **US3-S3** **Given** ein Spiel der Mannschaft E2 ist noch nicht angepfiffen und niemand tickert, **Then** steht auf dem Trainer-Handy in „Gleich“ kein Knopf „Ich tickere dieses Spiel“.
- **US3-S4** **When** „Spiel nicht dabei? Selbst tickern“ getippt wird, **Then** öffnet „Neues Spiel“ der Trainer-Fassung (Spielplan-Auswahl, Live-Schalter „Live im Spieltag“).
- **US3-S5** **Given** ein Spiel eines anderen Handys, **When** „Alle Tore“ auf dessen Tafel getippt wird, **Then** öffnet die Spielseite „Zuschauen“ (US2) mit „‹ Spieltag“; die Tafel hat keinen Zweitknopf „Spiel übernehmen“ (Festlegung 12).
- **US3-S6** **Given** dieses Handy tickert ein Spiel, **Then** steht dessen Tafel mit der Marke „Du tickerst“ und dem Knopf „Weiter tickern“, der den Spielbildschirm dieses Spiels öffnet (Festlegung 12); „Alle Tore“ gibt es für das eigene Spiel nicht.
- **US3-S7** **Given** keine Verbindung, **Then** zeigt der Spieltag den zuletzt bekannten Stand mit der Statuszeile aus Spec 026 US1-S10 („Keine Verbindung · Stand von <Uhrzeit> Uhr. Aktualisiert sich von selbst.“), alle Zeilen weiter lesbar.
- **US3-S8** **Given** ein Handy mit nur gemerktem Link für Eltern (nicht gekoppelt), **When** „Spiele verfolgen“ getippt wird, **Then** öffnet derselbe Spieltag (Spec 018 US1-S4) und „Alle Tore“ öffnet die Eltern-Spielseite aus Spec 026 ohne „…“ (Festlegung 10).
- **US3-S9** **Given** der Live-Spieltag wurde neu ausgestellt, **Then** fehlt „Spiele verfolgen“ und es erscheint die Karte zum Einfügen des neuen Trainer-Links (Spec 018 US1-S6, unverändert).
- **US3-S10** **Given** unter der Woche und kein Spiel heute, **Then** gilt der Zustand „Heute kein Spiel für E2“ mit „Nächstes Spiel“ aus Spec 026 auch in der App.
- **US3-S11** **Given** große Schrift 200 % und iPhone SE, **Then** gelten die Varianten aus Spec 026 (Tafel gestapelt, Umbruch nur zwischen Wörtern); Leiste und „‹ Start“ bleiben erreichbar.
- **US3-S12** **Given** der Spieltag der App, **Then** bleiben „Letzte Spiele“ bzw. „Vorbei“ (Spec 007 US3, 026) und der Verlauf mit Torschützen („Alle Tore“) wie bei den Eltern; Tab-Titel und Ansage bei Toren gelten (Spec 020 US3).
- **US3-S13** **Given** der Spielbildschirm des eigenen Spiels auf einem Trainer-Handy, **Then** führt das Kennzeichen „Live“ nicht zum Spieltag; der Weg ist „Spiel“ in der Leiste, dann „Spiele verfolgen“ auf dem Start (Festlegung 22, Spec 025 Festlegung F6); die Zeile „andere Spiele“ (Spec 006 US4) bleibt und öffnet den Spieltag.

---

### User Story 4 - Eltern einladen, auch per QR-Code (Priority: P2)

Jonas öffnet „Mehr“ → „Live für Eltern“. Oben steht die Karte „Eltern einladen“ mit dem Hauptknopf „Link für Eltern teilen“ und dem Zweitknopf „QR-Code für die Halle“. Der Code füllt das Blatt, Eltern scannen ihn vom Handy an der Bande.

**Why this priority**: Der Link ging bisher nur über WhatsApp; in der Halle kommen Eltern dazu, die nicht in der Gruppe sind. Der Code funktioniert ohne Netz und ohne Dritte.

**Abhängig von**: keine andere User Story und keine andere Spec (baut auf Spec 020 FR-E13 und Spec 024 auf).

**Independent Test**: Trainer-Handy mit Live-Spieltag öffnet „Live für Eltern“, tippt „QR-Code für die Halle“; die Kamera eines zweiten Handys (im Test: ein Dekodierer) liest die Adresse des Links für Eltern; dasselbe im Flugmodus, ohne Anfrage an Dritte.

**Acceptance Scenarios**:

- **US4-S1** **Given** ein Trainer-Handy mit Live-Spieltag „Unser Spieltag“ und Organisator-Schlüssel, **When** „Mehr“ → „Live für Eltern“ geöffnet wird, **Then** stehen in dieser Reihenfolge: gegebenenfalls der Hinweis „Neue Links ausgestellt“ (Spec 020 FR-E13), der Titel „Unser Spieltag“, die Karte „Eltern einladen“, die Karte „Eltern dürfen tickern“ (US5) und der eingeklappte Bereich „Für Trainer“; „Dashboard ansehen“ gibt es nicht (Festlegung 13).
- **US4-S2** **Given** US4-S1, **Then** zeigt die Karte „Eltern einladen“ (Überschrift im Label-Stil nach `design/README.md`) den Satz „Eltern sehen alle Spiele live. Der Link gilt die ganze Saison.“, den Hauptknopf „Link für Eltern teilen“ (einziger Hauptknopf der Seite, mindestens 64 pt) und darunter den Zweitknopf „QR-Code für die Halle“ mit Symbol (mindestens 64 pt).
- **US4-S3** **When** „Link für Eltern teilen“ getippt wird, **Then** öffnet das Teilen-Menü mit dem Link wie bisher (Spec 020 FR-E04, FR-E13), ohne den Live-Schalter eines Spiels zu ändern.
- **US4-S4** **When** „QR-Code für die Halle“ getippt wird, **Then** öffnet ein Blatt mit dem Titel „Eltern scannen und sind dabei“, dem QR-Code, dem Satz „Handy hochhalten oder an der Bande zeigen. Gleicher Link wie in WhatsApp.“ und „Schließen“; „Schließen“ führt zur Seite zurück.
- **US4-S5** **Given** US4-S4, **Then** kodiert der Code genau die Adresse, die „Link für Eltern teilen“ teilt (nur die Adresse, ohne Begleittext); ein Dekodierer liefert im Test diese Adresse, und die Adresse öffnet den Spieltag der Eltern.
- **US4-S6** **Given** das Handy hat kein Netz (Flugmodus), **Then** öffnet das Blatt und zeigt denselben Code; keine Anfrage verlässt das Gerät (Netzwerk-Wächter, kein Drittanbieter).
- **US4-S7** **Given** dunkles Theme, **Then** hat der Code dunkle Module auf hellem Grund mit einer Ruhezone von mindestens vier Modulen, **And** das Blatt selbst folgt dem Theme.
- **US4-S8** **Given** iPhone SE (375 × 667 pt), **Then** ist der Code mindestens 260 pt breit und quadratisch, und „Schließen“ ist ohne Scrollen sichtbar.
- **US4-S9** **Given** Systemschrift 200 %, **Then** bricht der Text nur zwischen Wörtern, der Code bleibt quadratisch und unbeschnitten, das Blatt scrollt und „Schließen“ ist erreichbar.
- **US4-S10** **Given** Screenreader, **Then** hat der Code die Beschriftung „QR-Code mit dem Link für Eltern“, das Blatt ist ein Dialog mit dem Titel als Namen, und der Fokus kehrt beim Schließen zu „QR-Code für die Halle“ zurück; der Weg ohne Kamera bleibt „Link für Eltern teilen“.
- **US4-S11** **Given** ein Lead-Handy der ersten Version (ohne Trainer-Link), **Then** zeigt „Live für Eltern“ die Karte „Eltern einladen“ mit beiden Knöpfen, aber nicht die Karte „Eltern dürfen tickern“ (Festlegung 19), **And** „Spieltag ansehen“ statt „Dashboard ansehen“.
- **US4-S12** **Given** ein Handy ohne Live-Spieltag, **Then** gilt Spec 020 FR-E15 (Satz, „Link für Eltern teilen“ öffnet das Blatt „Eltern live zuschauen lassen“, „WAS DAS HANDY VERLÄSST“, „Für Trainer“ eingeklappt) ohne QR-Knopf (es gibt noch keinen Link); ein gemerkter Link zeigt „Spieltag „<Titel>“ ansehen“.
- **US4-S13** **Given** ein neu ausgestelltes Handy (Spec 006 US5-S3), **Then** zeigt die Seite keine Karte „Eltern einladen“ und keine Schalter, nur den Hinweis und „Trainer-Link einfügen“ wie bisher.
- **US4-S14** **Given** die Seite, **Then** enthält kein Bedienelement ein anderes (Zeile und Knopf nebeneinander statt ineinander), und alle Bedienelemente sind mindestens 64 pt hoch.

---

### User Story 5 - Ein Schalter je Mannschaft, der den Kader einschließt (Priority: P2)

Jonas sieht direkt unter „Eltern einladen“ die Karte „Eltern dürfen tickern“. Je Mannschaft steht eine Zeile mit Schalter und dem Status „Ticker sehen den Kader (12) · vor 2 Min verteilt“. Er muss nichts mehr aufklappen und keinen Kader über fünf Wege teilen.

**Why this priority**: Der Schalter war unter „Für Trainer“ versteckt, die Kader-Freigabe hing am Teilen des Trainer-Links (Konzept, Befund P2: Kader bereitstellen kostete fünf Tipps).

**Abhängig von**: keine andere User Story; setzt die Karten aus US4 voraus, falls beide gebaut werden (Reihenfolge der Seite, US4-S1); sonst steht die Karte an der Stelle von „Eltern einladen“.

**Independent Test**: Trainer-Handy mit E1 (Kader 12, mit Trainern geteilt) und E2 (kein Kader angelegt). „Live für Eltern“ zeigt die Karte ohne Aufklappen: E1 „Ticker sehen den Kader (12) · vor 2 Min verteilt“, E2 „Kein Kader angelegt. Ticker wählen Torschützen ohne Liste.“; Ausschalten von E1 ändert Zeile und Verhalten wie Spec 024 US4.

**Acceptance Scenarios**:

- **US5-S1** **Given** US4-S1, **Then** steht die Karte „Eltern dürfen tickern“ außerhalb von „Für Trainer“, ohne Aufklappen sichtbar, mit je Mannschaft einer ganzen Zeile als Schalter (Teil von Zeile und Schalter tippbar, mindestens 64 pt hoch, für Screenreader „Schalter, ein/aus“ mit Mannschaftsname), Vorgabe an (Spec 024 FR-E18).
- **US5-S2** **Given** der Schalter für E1 ist an und der Dienst hält eine Kader-Kopie für E1 mit 12 Kindern, die vor 2 Minuten aktualisiert wurde, **Then** lautet der Status der Zeile „Ticker sehen den Kader (12) · vor 2 Min verteilt“.
- **US5-S3** **Given** US5-S2, **Then** lautet die Zeitangabe: unter einer Minute „gerade eben verteilt“, bis 59 Minuten „vor <n> Min verteilt“, später am selben Tag „heute 09:14 Uhr verteilt“, gestern „gestern verteilt“, davor „am 21.11. verteilt“.
- **US5-S4** **Given** der Schalter ist an, aber für die Mannschaft ist auf diesem Handy kein Kader angelegt, **Then** lautet der Status „Kein Kader angelegt. Ticker wählen Torschützen ohne Liste.“
- **US5-S5** **Given** der Schalter ist an und ein Kader (11 Kinder) ist angelegt, aber nicht mit den Trainern geteilt, **Then** lautet der Status „Kader (11) ist nicht geteilt. Ticker wählen Torschützen ohne Liste.“, **And** unter der Zeile steht ein eigener Knopf „Kader verteilen“ (mindestens 64 pt, nicht in der Zeile); er öffnet „Kader mit den Trainern teilen?“ mit dem Kader dieser Mannschaft vorangekreuzt und teilt den Trainer-Link nicht; nach dem Teilen wechselt der Status auf „Kader (11) wird verteilt …“ und dann auf S2.
- **US5-S6** **Given** der Schalter wurde eben eingeschaltet oder der Kader eben geteilt und die Kopie ist noch nicht beim Dienst, **Then** lautet der Status „Kader (12) wird verteilt …“ und wechselt ohne Neuladen auf S2, spätestens nach 10 Sekunden mit Netz.
- **US5-S7** **Given** kein Netz, **When** der Schalter oder der Kader eben geändert wurde, **Then** lautet der Status „Kein Netz. Geht raus, sobald Netz da ist.“, der Schalter bleibt bedienbar, die Änderung geht später raus (Spec 024 FR-E19, Wiederholung wie bei Konfigurationsänderungen); **Given** kein Netz und nichts Offenes, **Then** steht der letzte Status mit dem Zusatz „ · Stand unklar (kein Netz)“, z. B. „Ticker sehen den Kader (12) · vor 2 Min verteilt · Stand unklar (kein Netz)“.
- **US5-S8** **When** der Schalter für E1 ausgeschaltet wird, **Then** erscheint die Meldung „Eltern tickern für E1 nicht mehr.“, der Status der Zeile lautet „Aus. Ticker sehen den Kader nicht.“, und es gilt Spec 024 US4-S2, S3 unverändert (keine Ticker-Knöpfe, Meldungen von Eltern ändern den Spieltag nicht, Kader-Kopie wird entfernt, tickernde Eltern erfassen lokal).
- **US5-S9** **When** der Schalter eingeschaltet wird, **Then** erscheint „Eltern dürfen für E1 tickern.“ und der Status geht über „wird verteilt …“ auf S2 (Kopie wie Spec 024 R-E5).
- **US5-S10** **Given** die Karte, **Then** steht darunter der Satz „Aus: Tore von Eltern erscheinen nicht. Tickernde Eltern sehen dann einen Hinweis.“ und „An: Ticker sehen den Kader der Mannschaft (nur Vornamen und Rückennummern).“
- **US5-S11** **Given** zwei Trainer-Handys, **When** beide den Schalter ändern, **Then** gilt die jüngste Änderung (Spec 024 FR-E18).
- **US5-S12** **Given** das Blatt „Kader mit den Trainern teilen?“, **Then** lautet der Hinweis „Alle mit dem Trainer-Link sehen diese Vornamen und Rückennummern. Eltern sehen sie nur beim Tickern, solange „Eltern dürfen tickern“ für die Mannschaft an ist.“ (Festlegung 15).
- **US5-S13** **Given** Systemschrift 200 %, **Then** brechen Mannschaft und Status nur zwischen Wörtern, der Schalter bleibt rechts sichtbar und die Zeile wächst mit; „Kader verteilen“ bleibt mindestens 64 pt hoch.
- **US5-S14** **Given** „Für Trainer“, **Then** steht dort nicht mehr „ELTERN DÜRFEN TICKERN“; der Bereich bleibt eingeklappt, wird bis zum Neustart aufgeklappt gehalten (Spec 020 FR-E14) und enthält „TRAINER“, „MANNSCHAFTEN“, „SPIELPLAN“ und „VERWALTEN“ unverändert.

---

### User Story 6 - Ein Name für die Sache in Trainer-Texten und Hilfe (Priority: P3)

Wer in der App oder in der Hilfe liest, findet für die Sache nur noch „Spieltag“. „Dashboard“ und „Zuschauer-Link“ kommen in Trainer-Texten und Trainer-Hilfe nicht mehr vor, und „Spiele verfolgen“ ist nur noch der Startknopf.

**Why this priority**: Vier Namen für dieselbe Sache (Konzept, Befund P2). Reine Wortlaut-Änderung mit Hilfe, unabhängig von den anderen Stories testbar.

**Abhängig von**: keine; US6-S6 (Seitentitel „Spieltag“) setzt US3 voraus.

**Independent Test**: Alle Bildschirme der Trainer-Seite und alle Hilfe-Einträge der Trainer-Hilfe werden gerendert bzw. gelesen; die Wörter „Dashboard“ und „Zuschauer-Link“ kommen nicht vor; die Texte der Tabelle in der Ausgangslage stehen im neuen Wortlaut.

**Acceptance Scenarios**:

- **US6-S1** **Given** die Tabelle „Sichtbare Begriffe“ der Ausgangslage, **Then** zeigt jede Fundstelle (außer der Zeile für Spec 026) den neuen Wortlaut, **And** kein sichtbarer Text der Trainer-App enthält „Dashboard“ oder „Zuschauer-Link“ (auch nicht für Screenreader).
- **US6-S2** **Given** der Schalter beim Anlegen, **Then** heißt er „Live im Spieltag“ mit unveränderter Hilfezeile („Eltern sehen das Spiel in „<Titel>“.“ bzw. „Wird nicht gesendet, z. B. Testspiel. …“).
- **US6-S3** **Given** der Startknopf „Spiele verfolgen“ und der Navigationseintrag „Live für Eltern“, **Then** heißen sie unverändert; „Spiele verfolgen“ ist kein Seitentitel mehr (US3-S1).
- **US6-S4** **Given** die Hilfe, **Then** enthalten die Einträge aus der Liste der Ausgangslage (Trainer-Texte) weder „Dashboard“ noch „Zuschauer-Link“ im Text; die Suchbegriffe („keywords“) behalten „dashboard“ und „zuschauer-link“, damit alte Suchen weiter finden (Spec 010 FR-H04).
- **US6-S5** **Given** die Hilfe-Suche nach „Dashboard“, **Then** findet sie den Eintrag `spiele-verfolgen`, ab US3 mit dem Titel „Wie verfolge ich die Spiele eines Spieltags?“ (vorher „Wie verfolge ich die Spiele, wenn ein anderer Trainer tickert?“, Abschnitt „Hilfe“).
- **US6-S6** **Given** der Spieltag der App (US3), **Then** ist der Seitentitel „Spieltag“ (nicht der Titel des Live-Spieltags); der Titel steht als Anlass in der Unterzeile.

---

### Edge Cases

- **Mehrere Handys übernehmen fast gleichzeitig**: Übergabezähler (Spec 006 FR-L23); das zweite Handy bekommt die Rückfrage mit dem neuen Namen (US2-S13).
- **Handy im Hintergrund oder Start lange offen**: Der Empfang ruht im Hintergrund und setzt beim Zurückkehren ein (Spec 018, Randfall); die Tafel bleibt solange stehen und aktualisiert sich ohne Neuladen.
- **Viele Spiele** (bis zu sechs Mannschaften): Tafel zeigt nur die Zählung und zwei Zeilen; der Spieltag zeigt alle (US1-S8).
- **Spiel läuft, aber niemand nennt sich** (ältere Handys): Tafel ohne Namenszeile; „Spiel übernehmen“ nennt „Ein anderes Handy“ (US1-S5, US2-S4).
- **Spiel ohne Anpfiff** (angelegt, noch nicht angepfiffen): keine Tafel (nur laufende Spiele, Spec 018 FR-004); im Spieltag unter „Gleich“; „Spiel übernehmen“ in der Spielseite gilt wie auf den Karten (Spec 024 US2).
- **Spiel vom Vortag ohne Schlusspfiff**: nie in der Tafel (Spec 018 US2-S6).
- **Link für Eltern zu lang für gut lesbaren Code**: Der Link wird nicht gekürzt (kein Dienstumbau); der Code bleibt so grob wie möglich (Festlegung 16). Der Plan prüft die Lesbarkeit auf dem iPhone SE; reicht sie nicht, bleibt „Link für Eltern teilen“ der Hauptweg.
- **QR-Code und Weitergabe**: Wer den Code scannt, hat den Link und darf, solange „Eltern dürfen tickern“ an ist, tickern und die Kader dieser Mannschaften lesen (Spec 024 Edge Case „Link weitergeleitet“). Die Hilfe sagt es; der Schalter begrenzt es.
- **Kader gelöscht oder geändert, während die Karte offen ist**: Der Status folgt ohne Neuladen.
- **Kein eigenes Spiel, keine Mannschaft, nur Trainer-Link**: Tafel, Zuschauen und „Stand als Text teilen“ gehen; kein „Spiel übernehmen“ (Festlegung 17).
- **Dunkles Theme und hoher Kontrast**: Tafel und Blätter mit Tokens aus `design/`; Kontrastmatrix und axe laufen über Start mit Tafel, Spielseite, Menü, „Live für Eltern“ und QR-Blatt.

## Requirements *(mandatory)*

### Functional Requirements

**Start: Live-Tafel (US1)**

- **FR-C01**: Der Start eines gekoppelten Trainer-Handys MUSS im Kopfbereich (Wappen und Vereinsname) bei mindestens einem laufenden Spiel eines anderen Handys die Live-Tafel zeigen (US1-S2); ohne ein solches Spiel Wappen und „Sportvg Feuerbach“ wie heute (US1-S1).
- **FR-C02**: Der Kopfbereich MUSS in allen Zuständen (Wappen, einzelne Tafel, Sammeltafel) auf demselben Handy dieselbe Höhe haben, bei Standardschrift die heutige; die Lage aller Knöpfe darunter MUSS mit und ohne Tafel identisch sein (US1-S3, US1-S14, Festlegung 5, Spec 018 E3).
- **FR-C03**: Die normale Tafel MUSS Live-Marke, Phase und Minute, beide Mannschaften mit Stand, die Zeile „<Name> tickert · <Aktualität>“ und den Knopf „Zuschauen“ (mindestens 64 pt) enthalten; Gestaltung und Varianten (normal, große Schrift gestapelt) sind die gemeinsame Tafel aus Spec 026 US1, hier nicht neu definiert (US1-S2, US1-S14). Die Sammeltafel bei mehreren Spielen definiert FR-C05.
- **FR-C04**: Die Zeile des Tickernden MUSS die Namen wie Spec 024 FR-E06 nennen („Paul“, „Trainer Jonas“, ohne Namen „Trainer“) und die Wortlaute der Tafel aus Spec 026 US1-S13 tragen („· gerade aktualisiert“, „· vor <n> Min aktualisiert“, bei laufender Uhr ab fünf Minuten „· Seit <n> Min keine Meldung vom Spielfeld“); ohne Namen und Kennzeichen steht nur der Teil nach „·“, ohne beides entfällt die Zeile (US1-S4, US1-S5).
- **FR-C05** (Sammeltafel): Ab zwei laufenden Spielen anderer Handys MUSS der Kopfbereich die Sammeltafel zeigen: Marke „Live“, Kopfzeile „<n> Spiele laufen“ (n zählt alle laufenden Spiele anderer Handys), höchstens zwei Stand-Zeilen „<Heim> <Stand> <Gast> · <Minute>“ in der Reihenfolge des Spieltags (Spec 006 FR-L14) und den Knopf „Zum Spieltag“ (mindestens 64 pt), der den Spieltag (US3) öffnet. Sie MUSS in den festen Kopfbereich (FR-C02) passen und darf ihn nie vergrößern. Bei großer Schrift entfallen die Stand-Zeilen (Kopfzeile und Knopf bleiben, Umbruch nur zwischen Wörtern). Offline trägt sie statt der Stand-Zeilen die Zeile „Keine Verbindung · Stand von <Uhrzeit> Uhr“ (US1-S7, US1-S8, US1-S14).
- **FR-C06**: Ein Spiel, das dieses Handy selbst sendet, DARF NICHT in der Tafel erscheinen; „Spiel fortsetzen: <Gegner>“ bleibt (US1-S9).
- **FR-C07**: „<Mannschaft> übernehmen“ MUSS vom Start entfallen, auch bei lange ausbleibenden Meldungen (US1-S4). Alle anderen Angebote des Starts MÜSSEN unverändert bleiben (Tabelle „Start-Angebote nach dieser Spec“, US1-S17).
- **FR-C08**: Die Tafel MUSS verschwinden bzw. wechseln, sobald das Spiel endet oder abgegeben wird, ohne Neuladen und ohne Verschiebung der Knöpfe (US1-S10).
- **FR-C09**: Bei Netzverlust MUSS die Tafel (einzeln wie Sammeltafel) stehen bleiben und „Keine Verbindung · Stand von <Uhrzeit> Uhr“ nennen (Wortlaut wie Spec 026 US1-S10); ohne Netz beim Start MUSS statt der Tafel das Wappen stehen (US1-S11, US1-S12).
- **FR-C10**: Ohne Kopplung (nur gemerkter Link für Eltern, kein Spieltag, neu ausgestellt) MUSS der Start unverändert bleiben und keine Verbindung aufbauen (US1-S13, Spec 018 FR-006).
- **FR-C11**: Der Knopf „Spiele verfolgen“ MUSS bei laufenden Spielen anderer Handys die Unterzeile „<Titel> · <Mannschaften> · <n> läuft“ („laufen“ ab zwei) zeigen, sonst die bisherige Unterzeile (US1-S18).
- **FR-C12**: Die Tafel MUSS barrierefrei sein: Bereich „Läuft gerade“, Name des Knopfs beginnt mit „Zuschauen“, keine Live-Ansage auf dem Start, kein Bedienelement in einem anderen (US1-S16).

**Spielseite „Zuschauen“ und Übernehmen (US2)**

- **FR-C13**: Handys mit Trainer-Link MÜSSEN beim Öffnen eines laufenden oder angelegten, nicht beendeten Spiels eines anderen Handys die Spielseite „Zuschauen“ erhalten: die Eltern-Spielseite aus Spec 026 US2 plus das Menü „…“ nach Spec 026 FR-W34 (mindestens 64 × 64 pt, „Spielmenü“) und statt „Tore kommen von selbst.“ den Satz „Du schaust zu. Eingreifen nur über „…“.“ (bei fehlender Übernahme-Möglichkeit „Du schaust zu.“) (US2-S1, US2-S11).
- **FR-C14**: Der Zurück-Pfeil MUSS dorthin führen, woher die Seite geöffnet wurde, und „‹ Start“ bzw. „‹ Spieltag“ heißen (US2-S2).
- **FR-C15**: Das Menü „…“ definiert Spec 026 FR-W34 (mit „Spiel übernehmen“ und „Schließen“); für Trainer MUSS es zusätzlich „Stand als Text teilen“ (Unterzeile „Zwischenstand für WhatsApp“) enthalten, und die Beschreibung von „Spiel übernehmen“ MUSS der aus US2-S4 entsprechen (US2-S3, US2-S4).
- **FR-C16**: „Stand als Text teilen“ MUSS den Zwischenstand-Text mit Stand, Minute und den Torschützen der Torliste dieser Seite teilen, sonst nichts (US2-S5).
- **FR-C17**: „Spiel übernehmen“ MUSS nur erscheinen, wenn jemand das Spiel tickert, es nicht beendet ist und das Handy für die Mannschaft senden darf (Spec 018 FR-004, Spec 024 FR-E10), und nur mit Netz wählbar sein (US2-S10, US2-S11).
- **FR-C18**: „Spiel übernehmen“ MUSS die namentliche, geschlechtsneutrale Rückfrage aus US2-S6 zeigen (Spec 025 FR-F35, Zeile „Spielmenü Trainer“; ohne Namen „Ein anderes Handy“, nie „Das andere Handy“); Bestätigen folgt Spec 006 US6 (FR-L23, FR-L24) und öffnet den Spielbildschirm; das abgegebene Handy zeigt den Hinweis aus Spec 024 FR-E12 (US2-S6, US2-S7, US2-S8, US2-S13).
- **FR-C19**: Bei fünf und mehr Minuten ohne Meldung MUSS die Beschreibung mit „Von <Name> kommt seit <n> Min nichts.“ beginnen und die Zeile der Tafel „· Seit <n> Min keine Meldung vom Spielfeld“ nennen (US2-S9).
- **FR-C20**: Die Spielseite eines beendeten Spiels DARF kein „…“ und keinen Satz „Du schaust zu.“ zeigen (US2-S12).
- **FR-C20a**: Die Spielseite eines Spiels, das niemand tickert, DARF auf Trainer-Handys keinen Hauptknopf „Ich tickere dieses Spiel“ zeigen (US2-S12a, Festlegung 21).
- **FR-C21**: Das eigene, von einem anderen Handy übernommene Spiel MUSS sich über „Spiel übernehmen“ zurückholen lassen; der aktuelle Stand ersetzt das lokale Spiel (US2-S14).
- **FR-C22**: Die Spielseite DARF keinen Eintrag „Fehler melden“ und kein Bearbeiten fremder Tore enthalten (US2-S15, Konzept „Fehlerkorrektur“).
- **FR-C23**: Handys mit nur gemerktem Link für Eltern MÜSSEN in der App die Eltern-Spielseite aus Spec 026 ohne „…“ erhalten (US3-S8, Festlegung 10).
- **FR-C24**: Tab-Titel, Ansage und Hervorhebung bei Toren MÜSSEN gelten (Spec 020 US3), Vibration und Ton nicht in der App (US2-S18).
- **FR-C25**: Das Blatt MUSS ein Dialog sein (Fokus, Titel als Name), Umbruch nur zwischen Wörtern, „Schließen“ auf dem iPhone SE ohne Scrollen sichtbar und bei 200 % erreichbar (US2-S3, US2-S16, US2-S17).
- **FR-C26**: Der Zwischenstand-Text verlässt das Gerät nur durch die bewusste Aktion „Stand als Text teilen“ (Constitution II); die Spielseite lädt keine Daten außer dem Spieltag-Empfang.
- **FR-C27**: Korrigieren fremder Tore MUSS ausschließlich über zwei Wege gehen: nach dem Schlusspfiff über Spec 017 im eigenen Verlauf (auch für ein Eltern-Spiel nach „In deine Spiele übernehmen?“, Spec 024 US5) oder nach „Spiel übernehmen“ im Spielbildschirm; der Hinweis steht in der Beschreibung von „Spiel übernehmen“ (US2-S4).

**Spieltag in der App (US3)**

- **FR-C28**: „Spiele verfolgen“ MUSS den Spieltag aus Spec 026 in der App öffnen, mit der Kopfzeile „‹ Start“, dem Seitentitel „Spieltag“, der Trainer-Leiste „Spiel · Historie · Mehr“ (Reiter „Spiel“ markiert); ein Reiter „Trainer“ gehört nicht dazu (US3-S1, US3-S2, Konzept „Trainer-Navigation“).
- **FR-C29**: Der Kopf der App-Fassung DARF „Ton“, „Teilen“ und das Hilfe-Symbol nicht zeigen (US3-S2).
- **FR-C30**: Auf Trainer-Handys DARF der Spieltag keine Knöpfe „Ich tickere dieses Spiel“ und keinen Zweitknopf „Spiel übernehmen“ zeigen; „Spiel nicht dabei? Selbst tickern“ MUSS „Neues Spiel“ öffnen (US3-S3, US3-S4, US3-S5).
- **FR-C31**: Das eigene laufende Spiel MUSS als Tafel mit „Du tickerst“ und „Weiter tickern“ erscheinen und den Spielbildschirm öffnen (US3-S6).
- **FR-C32**: Offline, unter der Woche und große Schrift MÜSSEN wie in Spec 026 behandelt werden (US3-S7, US3-S10, US3-S11).
- **FR-C33**: Neu ausgestellte Spieltage und Handys mit nur gemerktem Link MÜSSEN wie in Spec 018 US1-S4 bis S6 behandelt werden (US3-S8, US3-S9). Ein Handy mit nur gemerktem Link sieht im Spieltag der App kein „Spiel nicht dabei? Selbst tickern“ (es sendet nicht in den Live-Spieltag); neu ausgestellt nennt der Spieltag der App auf einem Trainer-Handy den Weg „Füge den neuen Trainer-Link aus eurer Trainergruppe ein (Mehr → Live für Eltern → Für Trainer).“ (Spec 020 FR-E42), mit nur gemerktem Link den Satz der Eltern („Bitte den neuen Link aus der Elterngruppe öffnen.“). Der einmalige Hinweis der Eltern (Spec 026 US7) erscheint in der App nicht; die Fußzeile lautet wie bei den Eltern „Aktualisiert sich von selbst.“ (ersetzt „Tippe auf ein Spiel für Tore und Details.“).
- **FR-C33a**: Vom Spielbildschirm eines Trainers MUSS der Weg zum Spieltag über den Start („Spiele verfolgen“) führen; das Kennzeichen „Live“ führt nicht mehr dorthin (Spec 025 Festlegung F6); die Zeile „andere Spiele“ bleibt (US3-S13, Festlegung 22).
- **FR-C33b**: Die Zeile „andere Spiele“ im Spielbildschirm (Spec 006 US4) MUSS mindestens 64 pt hoch sein, Schrift mindestens 16 px, und am Ende sichtbar „Spieltag ›“ zeigen (wohin sie führt); bei mehreren Spielen bricht sie zwischen den Spielen um statt abzuschneiden. Auf niedrigen Bildschirmen (Höhe bis 700 pt, iPhone SE) ist sie mindestens 44 pt hoch, damit die Tor-Knöpfe mit Statuszeile, Ereignis-Zeile und zwei Zeilen Torliste ohne Scrollen ganz sichtbar bleiben (Spec 006 FR-033, Spec 019 FR-A23, Spec 025 FR-F19, FR-F37) (US3-S13, Design-Check zu PR 3).

**Live für Eltern und QR-Code (US4)**

- **FR-C34**: „Live für Eltern“ MUSS auf Organisator-Handys in dieser Reihenfolge zeigen: Hinweis „Neue Links ausgestellt“ (falls zutreffend), Titel, Karte „Eltern einladen“, Karte „Eltern dürfen tickern“, eingeklappt „Für Trainer“; „Dashboard ansehen“ entfällt (US4-S1).
- **FR-C35**: Die Karte „Eltern einladen“ MUSS den Satz „Eltern sehen alle Spiele live. Der Link gilt die ganze Saison.“, den einzigen Hauptknopf „Link für Eltern teilen“ und den Zweitknopf „QR-Code für die Halle“ enthalten, beide mindestens 64 pt (US4-S2, US4-S3).
- **FR-C36**: „QR-Code für die Halle“ MUSS ein Blatt mit dem Titel „Eltern scannen und sind dabei“, dem Code, dem Satz „Handy hochhalten oder an der Bande zeigen. Gleicher Link wie in WhatsApp.“ und „Schließen“ öffnen (US4-S4).
- **FR-C37**: Der Code MUSS genau die Adresse kodieren, die „Link für Eltern teilen“ teilt, und sich von einem Standard-Dekodierer lesen lassen (US4-S5).
- **FR-C38**: Der Code MUSS ohne Netz angezeigt werden, lokal erzeugt, ohne Anfrage an Dritte; der Erzeuger MUSS nachgeladen werden und das Hauptbundle (< 60 KB gzip) nicht vergrößern (US4-S6, Konzept „QR-Code“).
- **FR-C39**: Der Code MUSS in beiden Themes dunkle Module auf hellem Grund mit Ruhezone von mindestens vier Modulen zeigen und auf dem iPhone SE mindestens 260 pt breit sein (US4-S7, US4-S8).
- **FR-C40**: Das Blatt MUSS bei 200 % erreichbar bleiben, der Code quadratisch und unbeschnitten; der Code hat die Beschriftung „QR-Code mit dem Link für Eltern“ (US4-S9, US4-S10).
- **FR-C41**: Lead-Handys MÜSSEN die Karte „Eltern einladen“ ohne „Eltern dürfen tickern“ erhalten; Handys ohne Live-Spieltag behalten Spec 020 FR-E15 ohne QR-Knopf; neu ausgestellte Handys zeigen keine der Karten (US4-S11 bis S13).
- **FR-C42**: Es DARF weder eine neue Rolle noch ein neuer Link-Typ entstehen; Link für Eltern und Trainer-Link bleiben, wie sie sind (Konzept, Orchestrierung Abschnitt 2).

**Eltern dürfen tickern mit Kader-Status (US5)**

- **FR-C43**: Die Karte „Eltern dürfen tickern“ MUSS außerhalb von „Für Trainer“ stehen, mit je Mannschaft einer ganzen Zeile als Schalter (mindestens 64 pt, Vorgabe an) (US5-S1, US5-S14).
- **FR-C44**: Jede Zeile MUSS den Kader-Status nennen: „Ticker sehen den Kader (<n>) · <Zeit> verteilt“, „Kader (<n>) wird verteilt …“, „Kader (<n>) ist nicht geteilt. Ticker wählen Torschützen ohne Liste.“, „Kein Kader angelegt. Ticker wählen Torschützen ohne Liste.“, „Kein Netz. Geht raus, sobald Netz da ist.“ (offene Änderung) bzw. der letzte Status mit „ · Stand unklar (kein Netz)“, bei „Aus“ „Aus. Ticker sehen den Kader nicht.“ (US5-S2 bis S8).
- **FR-C45**: Die Zeitangaben MÜSSEN lauten „gerade eben“, „vor <n> Min“ (bis 59), „heute <hh:mm> Uhr“, „gestern“, „am <tt.mm.>“, jeweils mit „verteilt“ (US5-S3).
- **FR-C46**: Der Schalter MUSS den Kader für Eltern einschließen: An verteilt die Kopie der bereits geteilten Kader der Mannschaft, Aus entfernt sie (Spec 024 FR-E22, FR-E19); der Schalter DARF keinen noch nicht geteilten Kader stillschweigend teilen (US5-S5, US5-S8, US5-S9).
- **FR-C47**: Bei nicht geteiltem Kader MUSS unter der Zeile ein eigener Knopf „Kader verteilen“ (mindestens 64 pt, nicht in der Zeile) das Blatt „Kader mit den Trainern teilen?“ mit dem Kader der Mannschaft vorangekreuzt öffnen, ohne den Trainer-Link zu teilen (US5-S5).
- **FR-C48**: Der Status MUSS sich ohne Neuladen ändern und mit Netz spätestens 10 Sekunden nach Einschalten oder Teilen „verteilt“ zeigen (US5-S6, SC-028-06).
- **FR-C49**: Das Verhalten beim Ein- und Ausschalten (Meldungen „Eltern dürfen für E1 tickern.“ bzw. „Eltern tickern für E1 nicht mehr.“, keine Ticker-Knöpfe, Verwerfen der Eltern-Stände, tickernde Eltern lokal, jüngste Änderung gilt) MUSS Spec 024 US4 und FR-E18, FR-E19 entsprechen (US5-S8, US5-S9, US5-S11).
- **FR-C50**: Unter der Karte MUSS der Satz „Aus: Tore von Eltern erscheinen nicht. Tickernde Eltern sehen dann einen Hinweis.“ und „An: Ticker sehen den Kader der Mannschaft (nur Vornamen und Rückennummern).“ stehen (US5-S10).
- **FR-C51**: Das Blatt „Kader mit den Trainern teilen?“ MUSS den Hinweis aus US5-S12 tragen (Festlegung 15; Constitution II).
- **FR-C52**: Auch bei 200 % MÜSSEN Mannschaft und Status nur zwischen Wörtern umbrechen und der Schalter sichtbar bleiben (US5-S13).

**Begriffe, Hilfe, Gestaltung (US6, übergreifend)**

- **FR-C53**: Die Texte der Tabelle „Sichtbare Begriffe“ MÜSSEN im neuen Wortlaut erscheinen; kein sichtbarer Text der Trainer-App und kein Trainer-Hilfetext DARF „Dashboard“ oder „Zuschauer-Link“ enthalten (US6-S1, US6-S4).
- **FR-C54**: Der Seitentitel des Spieltags in der App MUSS „Spieltag“ lauten (US6-S6); „Spiele verfolgen“ MUSS Startknopf bleiben, „Live für Eltern“ Navigationseintrag (US6-S3).
- **FR-C55**: Suchbegriffe der Hilfe MÜSSEN die alten Wörter behalten (US6-S4, US6-S5).
- **FR-C56**: Alle neuen Bedienelemente MÜSSEN mindestens 64 pt hoch sein, DÜRFEN NICHT verschachtelt sein, MÜSSEN in beiden Themes die Kontraste der Kontrastmatrix einhalten und Farben, Schriften und Abstände nur aus `design/` nehmen.
- **FR-C57**: Start mit Tafel, Spielseite „Zuschauen“, Menü, Rückfrage, Spieltag der App, „Live für Eltern“ und QR-Blatt MÜSSEN auf dem iPhone SE (375 × 667 pt) und bei 200 % Systemschrift ohne horizontales Scrollen und ohne axe-Verstöße funktionieren.
- **FR-C58**: Es DARF weder der Vermittlungsdienst (`relay/`) noch das Nachrichtenformat geändert werden und keine Anfrage an Dritte entstehen; der Start mit Tafel baut nur mit aktiver Kopplung eine Verbindung auf (Constitution II, Netzwerk-Wächter).

### Key Entities

- **Live-Tafel (Start)**: gemeinsame Tafel aus Spec 026 US1 im Kopfbereich des Starts; abgeleitet aus dem Stand des Spieltags (laufende Spiele anderer Handys), keine neuen gespeicherten Daten.
- **Spielmenü „…“ (Zuschauen)**: Blatt mit „Stand als Text teilen“ und „Spiel übernehmen“; kein neuer Datensatz.
- **QR-Code des Links für Eltern**: aus dem vorhandenen Link für Eltern erzeugte Grafik; wird nicht gespeichert.
- **Kader-Status je Mannschaft**: abgeleitet aus Schalter, Kader des Handys und der Kopie, die der Dienst für Eltern hält (Anzahl, Zeitpunkt); keine neuen gespeicherten Daten.

## Hilfe *(mandatory)*

Einträge in `src/domain/help-entries.ts`; Bezeichnungen wörtlich wie in der App; jede Quelle als „028 US<n>“.

| Eintrag | Änderung | Quelle |
|---|---|---|
| neu `spiel-zuschauen` „Wie schaue ich einem Spiel zu, das ein anderes Handy tickert?“ (Trainer, Thema Live-Spieltag) | Auf dem Start steht statt des Wappens eine Tafel „Paul tickert“ mit „Zuschauen“; bei mehreren Spielen „2 Spiele laufen“ und „Zum Spieltag“. Die Spielseite zeigt Stand und alle Tore; „Du schaust zu. Eingreifen nur über „…“.“; mit „…“ „Stand als Text teilen“. Kein „Fehler melden“: Korrigieren nach dem Schlusspfiff (Spiel korrigieren) oder nach „Spiel übernehmen“. | 028 US1, 028 US2 |
| neu `eltern-qr` „Wie zeige ich Eltern den Link als QR-Code?“ (Trainer, Thema Live-Spieltag) | „Mehr“ → „Live für Eltern“ → „QR-Code für die Halle“; Handy hochhalten, Eltern scannen mit der Kamera; funktioniert ohne Netz; derselbe Link wie in WhatsApp. Wer den Code scannt, hat den Link und kann bei „Eltern dürfen tickern“ tickern und den Kader der Mannschaft sehen; zeige ihn nur dort, wo das passt. | 028 US4 |
| `spiele-verfolgen` | geändert: Titel „Wie verfolge ich die Spiele eines Spieltags?“; „Spiele verfolgen“ auf dem Start zeigt den Spieltag in der App (kein „Dashboard“), Leiste „Spiel · Historie · Mehr“, Unterzeile „· 1 läuft“; Verweis auf `spiel-zuschauen`; Suchbegriffe behalten „dashboard“ | 018 US1, 028 US1, 028 US3 |
| `spiel-uebernehmen` | geändert: Der Start-Knopf „E2 übernehmen“ entfällt. Weg: „Zuschauen“, „…“, „Spiel übernehmen“; Rückfrage mit Namen („Bei Paul steht danach …, von dort kommt nichts mehr“); die Rückfrage unter „Neues Spiel“ bleibt | 006 US6, 018 US2, 024 US2, 028 US2 |
| `eltern-zuschauen` | geändert: Karte „Eltern einladen“ mit „Link für Eltern teilen“ und „QR-Code für die Halle“; Verweis auf `eltern-qr` | 020 US1, 020 US2, 028 US4 |
| `eltern-tickern-aus` | geändert: „Eltern dürfen tickern“ steht direkt auf „Live für Eltern“ (nicht mehr unter „Für Trainer“) mit Kader-Status („Ticker sehen den Kader (12) · vor 2 Min verteilt“, „Kader verteilen“); „Dashboard“ wird „Spieltag“; ein laufendes Spiel holst du über „Zuschauen“, „…“, „Spiel übernehmen“ zurück | 024 US4, 028 US5 |
| `trainer-kader` | geändert: Eltern bekommen den geteilten Kader beim Tickern, solange „Eltern dürfen tickern“ an ist; Status auf „Live für Eltern“; „Kader verteilen“; geänderter Hinweis im Blatt „Kader mit den Trainern teilen?“ | 016 US1, 024 FR-E22, 028 US5 |
| `navigation` | geändert: „Spiel“ nennt „zum Zuschauen oder um die Spiele zu verfolgen“ (statt „zum Übernehmen“) | 018 US1, 028 US1 |
| `andere-spiele` | geändert: „öffnet den Spieltag“ statt „Dashboard“ | 006 US4, 028 US6 |
| `spiel-laeuft-schon`, `tor-nachtragen`, `uhr-korrigieren`, `vorlage-teilen`, `spiel-korrigieren`, `kopplung-beenden`, `spiel-vorabend` | geändert: „Dashboard“ bzw. „Zuschauer-Link“ werden „Spieltag“ bzw. „Link für Eltern“ (nur Wortlaut) | 028 US6 |
| `naechstes-spiel` | geändert: „Live aufs Dashboard“ wird „Live im Spieltag“, „Dashboard“ wird „Spieltag“ | 028 US6 |

Kein Eintrag entfällt. Die Einträge `eltern-home` und `letzte-spiele` (Eltern, „Zuschauer-Link“ bzw. „Dashboard“) ändert Spec 026. Die Hilfe-Abdeckung (Spec 010 FR-H21) erkennt „028 US1“ bis „028 US6“ in den Quellen.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-028-01**: Beim Wechsel zwischen Wappen, einzelner Tafel und Sammeltafel verschiebt sich die Lage jedes Knopfes unter dem Kopfbereich um 0 pt, bei Standardschrift und bei 200 % (E2E-Messung auf iPhone, iPhone SE und Android).
- **SC-028-02**: Vom Start bis zur Spielseite „Zuschauen“ genügt 1 Tipp; bis zum übernommenen Spiel genügen 4 Tipps („Zuschauen“, „…“, „Spiel übernehmen“, „Spiel übernehmen“ in der Rückfrage). Das sind zwei mehr als der Weg „E2 übernehmen“ (Konzept, Entscheidung „Übernehmen nur im Spielmenü“).
- **SC-028-03**: Auf dem iPhone SE sind in Standardschrift Tafel, „Neues Spiel“, „Spiele verfolgen“ und „Eltern live zuschauen lassen“ ohne Scrollen sichtbar; bei 200 % ist „Neues Spiel“ durch Scrollen erreichbar, und die Lage aller Knöpfe ist mit und ohne Tafel identisch.
- **SC-028-04**: Der QR-Code lässt sich im Test mit einem Standard-Dekodierer lesen und liefert exakt die Adresse von „Link für Eltern teilen“; er erscheint im Flugmodus; der Netzwerk-Wächter meldet keinen Request an Dritte.
- **SC-028-05**: Kein sichtbarer Text der Trainer-App und kein Trainer-Hilfetext enthält „Dashboard“ oder „Zuschauer-Link“ (automatischer Textvergleich über die gerenderten Bildschirme und `help-entries.ts`).
- **SC-028-06**: Der Kader-Status steht mit Netz spätestens 10 Sekunden nach dem Einschalten bzw. Teilen auf „verteilt“; in 100 % der Testfälle zeigt er keinen Kader an, der nicht tatsächlich beim Dienst steht.
- **SC-028-07**: Ohne Kopplung bleibt der Start unverändert, und es verlässt keine zusätzliche Anfrage das Gerät (Spec 018 SC-005).
- **SC-028-08**: Alle neuen Bildschirme und Blätter sind hell und dunkel ohne axe-Verstöße, mit Bedienelementen von mindestens 64 pt, und auf dem iPhone SE ohne horizontales Scrollen; das Hauptbundle bleibt unter 60 KB gzip.

## Assumptions

- **Abhängigkeiten und PR-Schnitt**: Diese Spec nutzt die gemeinsame Tafel (Varianten normal und große Schrift gestapelt) aus Spec 026 US1, die Spielseite „Alle Tore“ aus Spec 026 US2 und das Menü „…“ aus Spec 026 FR-W34. PR 1: US1 und US2 zusammen, nach 026 US1 bis US3 und nach 025; PR 2: US4, US5, US6 (unabhängig von 026, sofort startbar); PR 3: US3 und US6-S6, nach 026 PR 3 (Plan 028). Die Sammeltafel gehört dieser Spec. „Dein Spiel“ (Spec 027) ist nicht Voraussetzung (Festlegung 12). Der Wortlaut der namentlichen Rückfrage kommt aus Spec 025; Abweichungen gleicht der Plan an.
- **Betroffene ältere Specs bekommen bei der Umsetzung einen Nachtrag**: Spec 018 (US2 und FR-004 „E2 übernehmen“ am Start entfallen, SC-002; FR-001 Reihenfolge ohne diesen Knopf; E3 bleibt), Spec 020 (FR-E13 „Dashboard ansehen“, FR-E14 Inhalt von „Für Trainer“), Spec 024 (US4-S1 Ort des Schalters, US4-S5 Zweitknopf auf den Karten), Spec 006 (FR-L17 Dashboard heißt „Spieltag“).
- Gekoppelte Trainer-Handys empfangen den Stand auf dem Start wie in Spec 018 (nachgeladen, nur solange der Start sichtbar ist, Hauptbundle im Budget); die Tafel ist dafür keine zusätzliche Verbindung.
- „Laufendes Spiel“ bedeutet wie in Spec 018 FR-004: heute angepfiffen, nicht beendet, live gesendet; die Minute wird wie auf dem Spieltag berechnet (Constitution V).
- Der Dienst hält die Kader-Kopien je Mannschaft (Spec 024 R-E5); der Status ist aus dem Stand abgeleitet, den ein Trainer-Handy ohnehin empfängt (kein neues Nachrichtenformat). Bleibt der Zeitpunkt der Kopie hinter dem tatsächlichen Verteilen zurück, nennt der Status den Zeitpunkt der Kopie.
- Der QR-Code kodiert eine Adresse von rund 350 bis 450 Zeichen; Fehlerkorrektur und Größe ergeben einen dichten Code (Version 12 bis 14, Research 028), der vom iPhone-Bildschirm aus etwa 25 bis 40 cm Abstand lesbar ist: Der Trainer hält das Handy den Eltern hin. Für einen Aushang aus größerer Entfernung reicht das nicht; der Gerätetest in der Halle bestätigt die Reichweite (Konzept, offene Frage 3).
- Fiktive Namen in Tests und Beispielen: Max, Ben, Tom, Leo, Maxi, Paul (Kinder bzw. Eltern); Trainer „Jonas“. Keine Kindernamen in „Getickert von …“-Texten; Kadernamen nur beim Tickern (Konzept „Datenschutz“).
- Nicht im Umfang: Reiter „Trainer“, Push, Änderungen am Vermittlungsdienst oder Nachrichtenformat, neue Rollen oder Link-Typen.
