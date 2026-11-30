# Feature Specification: Eltern-Spieltag zum Lesen (Welle 1)

**Feature Branch**: `026-eltern-spieltag` (Arbeitszweig `claude/charming-hawking-5v3kr9`)

**Created**: 2026-11-29

**Status**: Review A und B durch Freigabe des Programms erlassen (29.11.2026, `docs/redesign-spieltag/orchestrierung.md`). Mockup: https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3, Reiter "Mama schaut zu")

**Input**: Konzept `docs/redesign-spieltag/konzept.md`, Abschnitt "026 Welle 1: Eltern-Spieltag zum Lesen", dazu die Entscheidungen "Eltern-Navigation", "Ticker-Einstieg Eltern", "Spiel fehlt", "Bedienung", "Begriffe" und "Datenschutz". Anlass: Hallenturnier am 28.11.2026, Nutzertest 29.11.2026 (Mama und Oma mit 200 % scheitern am heutigen Eltern-Bildschirm: 8 bis 9 Bedienelemente, große Ticker-Knöpfe auf jeder Karte, Torschützen erst nach Aufklappen, vier Namen für dieselbe Sache).

**Nachträge durch Spec 027 (30.11.2026, Inhalt dieser Spec sonst unverändert, siehe 027 FR-T06)**: FR-W21 (der Ticker-Knopf startet nicht mehr den Ablauf aus Spec 024 US1, sondern öffnet die Spielseite des Planspiels mit "Noch niemand tickert" und "Ich tickere dieses Spiel"), US3-S8 (statt "Wie heißt du?" bzw. "Du tickerst … als …" folgen Spielseite und Tickern-Blatt), US3-S10 ("Selbst tickern" öffnet "Neues Spiel" ohne Namensfrage, dann das Blatt), US2-S9 (die Spielseite öffnet auch für ein Planspiel ohne angelegtes Spiel, die Gleich-Zeile selbst bleibt ohne Ziel), FR-W34 (ohne Netz kein Spielmenü, 027 US6-S4) und FR-W23 ("Weiter tickern" als Fuß der Tafel gilt mit 027 PR 2 für "Dein Spiel").

## Ausgangslage

Gesichtet am 29.11.2026 in Specs und Code:

- **Heutiger Eltern-Bildschirm** (Spec 006 US3, FR-L12 bis FR-L18; Spec 020 US3, US4; Spec 024): Der Zuschauer-Link öffnet das "Dashboard" (`src/ui/screens/live-dashboard.tsx`: `ViewerScreen`, `Dashboard`, `Card`). Je Mannschaft eine aufklappbare Karte (Spec 006 FR-L14), darunter "Spielplan" (Spec 015 US7, `DashPlan`), "Letzte Spiele" (Spec 007 US3, `DashRecent`), unten die Fußzeile. Unten eine Leiste "Spieltag · Teilen · Hilfe" (Spec 010 FR-H16, `src/ui/components/viewer-nav.tsx`). Der Schalter "Ton bei Toren" steht unter der Statuszeile (Spec 020 FR-E25, FR-E26).
- **Ticker-Wege der Eltern** (Spec 024): "Ich tickere dieses Spiel" und "Spiel übernehmen" auf jeder Karte, "Spiel fehlt? Selbst tickern" als Textlink unten (`useTicker`). Namens- und Bestätigungsblatt, Rückfragen und der Ablauf dahinter bleiben in dieser Spec unverändert; 027 ersetzt sie.
- **Daten**: Alles, was der Spieltag braucht, liefert die Ansicht schon (`boardView` in `src/domain/live-board.ts`): Stand, Spielverlauf, Tore mit Minute, Torschütze und Vorlage (Vornamen bzw. Kürzel, Spec 006 FR-L10, Spec 009 FR-V08), Planspiele mit Anstoß, Spieler, der Tickernde (`by`, `tr`, Spec 024 R-E4), Konfiguration mit Titel und "Eltern dürfen tickern". **Nicht** vorhanden und deshalb nicht Teil dieser Spec: ein Spielfeld ("Feld 2" im Mockup) und ein Anlass je Spiel (nur je Planspiel der Wettbewerb). Der Dienst `relay/` und das Nachrichtenformat bleiben unverändert.
- **Trainer-Sicht**: Dieselbe Komponente zeigt in der App (`#/live-spieltag/dashboard`, `AppDashboardScreen`, Startknopf "Spiele verfolgen") das Dashboard der Trainer, dort mit "Spiel übernehmen" und ohne Ton, Vibration und Eltern-Leiste (Spec 020 FR-E27). "Für Trainer" liegt auf "Live für Eltern" (`src/ui/screens/live.tsx`), nicht auf dem Dashboard.
- **Betroffene bestehende Tests** (Wortlaut und Aufbau ändern sich auf dem Eltern-Bildschirm): `tests/e2e/live-us3`, `live-einfach-us3`, `live-einfach-us4`, `hilfe-eltern`, `eltern-tickern`, `dienst-us3`, `spielplan-us3`, `spielplan-us7`, `a11y`, die `dashboard-*`-Referenzbilder in `visual.spec.ts`. Sie werden angepasst, nie abgeschwächt (CLAUDE.md).

## Festlegungen bei der Spezifikation

Lücken im Konzept, gefüllt im Sinne des Konzepts (Review A und B erlassen, keine Rückfragen):

| # | Festlegung | Begründung |
|---|---|---|
| F1 | **Geltungsbereich**: Diese Spec gilt für die Eltern-Ansicht (Zuschauer-Link). Der Bildschirm der Trainer in der App (Startknopf "Spiele verfolgen") **bleibt bis Spec 028 unverändert**: aufklappbare Karten, "Spiel übernehmen" für Trainer, "Spielplan", "Letzte Spiele", Fußzeile, keine Eltern-Leiste. Dort gelten weiter Tab-Titel und Ansage ohne Ton und Vibration (Spec 020 FR-E27). | Das Konzept ordnet "Spiele verfolgen zeigt den Spieltag in der App" Welle 3 zu. So gehen Trainer-Bedienelemente nicht verloren. Der Plan darf den alten Bildschirm dafür als eigene Komponente einfrieren. |
| F2 | **Erste Auslieferung**: US1, US2 und US3 gehen gemeinsam auf `main` (US3 und US2 gestapelt auf den Zweig von US1). Die Tafel als Baustein darf vorab gemergt werden, sobald US1 steht, damit 028 aufsetzen kann. US4 bis US7 sind danach unabhängig. | Ohne US2 führt "Alle Tore" ins Leere, ohne US3 verlieren Eltern das Tickern aus Spec 024, sobald die Karten verschwinden. |
| F3 | **Übergang zwischen den Stories**: Bis US4 steht der heutige Block "Letzte Spiele" und der "Spielplan" (ohne "Vergangene Spiele") unverändert unter "Vorbei"; bis US6 bleibt der Schalter "Ton bei Toren" unverändert unter dem Kopf; bis US5 zeigt ein Tag ohne Spiel nur den Zustand aus US1-S12. | Jede Story bleibt für sich auslieferbar, ohne dass etwas verschwindet. |
| F4 | **"Alle Tore" ist der Tafel-Fuß** und führt auf die Spielseite (US2). Ein Tipp auf die Tafel selbst tut nichts (kein Riesenknopf, Konzept). | Konzept: "Die Tafel ist kein Riesenknopf mehr". |
| F5 | **Bedienelemente**: Alle Aktionen mit Gewicht (Tafel-Fuß, Ticker-Knopf, "Selbst tickern", "Weiter tickern", Zeilen, "OK", "‹ Spieltag") sind mindestens 64 pt hoch (im Mockup 56 pt beim Tafel-Fuß, hier angehoben). Auch Kopf-Knöpfe ("Ton", Teilen, Hilfe) und Filter-Knöpfe sind mindestens 64 pt hoch und 64 pt breit (im Mockup 56 bzw. 44 pt, hier angehoben); dafür darf der Kopf zweizeilig werden. | Konzept "alle Aktionen ≥ 64 pt" und `design/README.md` (Touch-Ziele mindestens 64 × 64 pt), Quer-Review R1-06. |
| F6 | **Kopf**: Überschrift fest "Spieltag". Untertitel: Wochentag, Tag und Monat ("Sa, 07.11.", ohne Jahr), danach " · " und der Titel des Spieltags, **wenn ihn die Trainer geändert haben** (nicht der Standardtitel "Unser Spieltag"). Die Mannschaftsliste im Kopf entfällt (der Filter zeigt sie). | Das Mockup zeigt "Sa, 07.11. · Hallenturnier"; einen Anlass je Spiel gibt es nicht, der Titel des Spieltags ist die vorhandene Quelle. |
| F7 | **Phase auf der Tafel** ist "Abschnitt · Minute": "2. Halbzeit · 14'" (bei zwei Abschnitten, sonst "<n>. Abschnitt · …"). In der Pause "Halbzeit" bzw. "Pause", sonst "Verlängerung", "Elfmeterschießen", "Uhr angehalten" (statt der Minute). "Feld" aus dem Mockup entfällt (keine Daten, Format bleibt). | Konzept: "Abschnitt und Minute"; Phasen wie Spec 006 FR-L12. |
| F8 | **Name des Tickernden**: Die Zeile heißt "<Name> tickert" (Konzept, Mockup), bei Trainer-Handys "Trainer <Name>", auf dem eigenen Handy "Du tickerst", nach dem Schlusspfiff auf der Spielseite "Getickert von <Name>". Das ersetzt "<Name> tickert bereits" aus Spec 024 FR-E06 auf dem Spieltag; in den Rückfragen (Spec 024 US2-S3, US3-S3) bleibt "… tickert bereits". Der Name ist wie in Spec 024 farbig hervorgehoben. | Konzept und Mockup Version 3 nennen "<Name> tickert"; Rückfragen gehören zu 025 und 027. |
| F9 | **Alter in derselben Zeile**: Die Zeile lautet "<Name> tickert · gerade aktualisiert" bzw. "· vor <n> Min aktualisiert" (Spec 020 FR-E30; das Mockup kürzt bei der E1-Tafel auf "vor 1 Min"), ab 5 Minuten "· Seit <n> Min keine Meldung vom Spielfeld" mit Funkloch-Symbol, hervorgehoben (FR-E31). Ohne bekannten Tickernden (ältere Handys) steht nur der Teil nach "·"; ohne beides entfällt die Zeile. | Spec 020 bleibt der Maßstab, das Konzept verlegt nur den Ort. |
| F10 | **Verbindungsstatus**: Die Statuszeile unter dem Kopf erscheint nur noch, wenn die Verbindung fehlt ("Keine Verbindung · Stand von 10:49 Uhr. Aktualisiert sich von selbst.", hervorgehoben) oder gerade aufgebaut wird ("Verbinde …"). Verbunden steht nur die Fußzeile "Aktualisiert sich von selbst." (Mockup); "Aktualisiert sich automatisch" und "Tippe auf ein Spiel für Tore und Details." entfallen. | Eine Meldung statt zwei; ändert Spec 020 FR-E33 und FR-E65 für die Eltern-Ansicht. |
| F11 | **Zähler "ab zwei laufenden Spielen"** zählt die nach dem Filter sichtbaren laufenden Spiele. | Kompakt dient dem Platz auf dem Bildschirm. |
| F12 | **Tor-Hinweise folgen dem Filter**: Tab-Titel, Ansage, Vibration und Ton bei Toren gelten nur für Spiele der gewählten Mannschaft ("Alle": alle). | Wer E2 wählt, will nicht bei jedem E1-Tor vibrieren. Bei "Alle" bleibt Spec 020 US3 unverändert. |
| F13 | **Vorbei** zeigt alle heute beendeten Spiele und füllt mit früheren Spielen auf **insgesamt 10 Zeilen** (neueste zuerst; heutige immer vollständig). Mit Filter gilt das für die gewählte Mannschaft, ohne Filter für alle zusammen (Spec 007 FR-N13 zeigte bis zu 10 je Mannschaft). | Ein kurzer Bildschirm; für mehr gibt es den Filter. |
| F14 | **Ein Zähler weniger**: Mannschaften ohne Spiel ("E2 · heute noch kein Spiel", Spec 012 FR-S30) und die Beschriftungen "Zuletzt", "Als nächstes" (Spec 015 US3) entfallen auf der Eltern-Ansicht; der Zustand ohne Spiel (US1-S12, US5) ersetzt sie. "Heute außerdem" (Spec 006 FR-L14) steht als Zeilen unter "Vorbei". | Konzept: Abschnitte Jetzt, Gleich, Vorbei. |
| F15 | **Ticker-Knopf "läuft oder beginnt in den nächsten 30 Minuten"** heißt: Planspiel von heute, noch nicht angelegt, nicht abgesagt, Anstoß in höchstens 30 Minuten **oder schon vorbei** (nur nicht angelegt); ohne Anstoßzeit gilt die Bedingung als erfüllt. Je Mannschaft hat nur das früheste solche Spiel den Knopf. Ein laufendes Spiel ohne Ticker (ältere Handys, seit 5 Minuten ohne Meldung) wird über die Spielseite übernommen (US2-S12), nicht über den Spieltag. | Das Konzept nennt nur die Regel; ein überfälliges Spiel ist der Fall, in dem Hilfe am nötigsten ist. |
| F16 | **"Spiel übernehmen"** (Spec 024 US2) wandert von der aufgeklappten Karte in das Spielmenü "…" oben rechts auf der Spielseite (FR-W34, US2-S12); es gibt keinen Zweitknopf unter der Torliste. Der 5-Minuten-Fall (Spec 024 FR-E13) bleibt, der Eintrag heißt aber auch dann "Spiel übernehmen"; die Rückfrage nennt die Stille (025 FR-F35, Zeile "Spielmenü Eltern"). "Weiter tickern" für das eigene Spiel steht auf der Tafel dieses Spiels (US1-S11); 027 ersetzt das durch "Dein Spiel". 028 ergänzt im selben Menü "Stand als Text teilen" für Trainer. | Konzept: "Übernehmen nur im Spielmenü „…“ der Spielseite"; Eltern dürfen laut Spec 024 übernehmen, also bekommen sie dasselbe Menü (Präzisierung, Quer-Review R1-01). Aufklappen entfällt. |
| F17 | **Spielplan** bleibt als zugeklappter Abschnitt "Spielplan" (Spec 015 US7) am Ende (Tage ab morgen, gefiltert); "Vergangene Spiele" darin entfällt, weil "Vorbei" sie zeigt. | Das Konzept streicht ihn nicht; Eltern planen Fahrten. |
| F18 | **Torschützen** bleiben, was sie heute sind: Vorname bzw. Kürzel der eigenen Spieler und Vorlage, Freitext des Gegners mit "(Gegner)" (Spec 006 FR-L10), jetzt immer sichtbar statt nach Aufklappen. "Zuletzt:" nennt nur eigene Spieler, bei Gegentoren den Mannschaftsnamen ohne Gegner-Freitext. Kader gibt es auf dem Spieltag nicht. | Datenschutz: nichts Neues wird sichtbar (Constitution II, III). |
| F19 | **Hinweis beim ersten Öffnen** erscheint auch bei Eltern, die den Link schon kennen (neuer Aufbau), und nur, wenn mindestens eine Tafel zu sehen ist (der Satz verweist auf "Alle Tore"). Er ist ein unten angedocktes Blatt über dem Inhalt (`role="dialog"` mit Name "Hinweis", nicht modal, ohne Ansage) und schiebt nichts nach unten, sodass SC-026-03 auch beim ersten Öffnen gilt. | Der neue Aufbau ist für Bestandsnutzer neu. |
| F20 | **Filter ausgeblendet bei nur einer Mannschaft**; "Vorbei" verhält sich dann wie bei "Alle". | Ein Filter mit einer Wahl ist Rauschen. |
| F21 | **Ton gesperrt** (nach Neuladen, iOS): Der Knopf zeigt ehrlich "Ton aus", solange nichts klingt; die gemerkte Wahl "an" bleibt. Jede Berührung der Seite schaltet frei, danach steht "Ton an". Ein Tipp auf den Knopf selbst schaltet frei und spielt den Probeton. Der bisher gemerkte Zustand von "Ton bei Toren" gilt weiter. | Ersetzt "Ton aus · tippen" (Spec 020 FR-E26) ohne zweites Bedienelement. |
| F22 | **Sichtbare Begriffe**: Auf diesem Bildschirm, in der Eltern-Hilfe und im Fehlerbild des ungültigen Links stehen "Spieltag" und "Link für Eltern", nicht "Dashboard", "Zuschauer-Link" oder "Spiele verfolgen" (als Seitentitel). Trainer-Texte (Hilfe-Einträge für Trainer, "Live für Eltern", Startbildschirm) gleicht Spec 028 an. | Konzept "Begriffe". |

## User Scenarios & Testing *(mandatory)*

Testdaten (fiktiv): Live-Spieltag "Unser Spieltag" mit E1 und E2, "Feuerbach E1", "Feuerbach E2", Gegner "TSV Musterstadt", "FV Zuffenhausen", "SKV Rutesheim", Spieler Max, Ben, Tom, Leo, Tickernde Paul bzw. "Trainer Jonas". Heute ist Samstag, 07.11.2026.

### User Story 1 - Spieltag auf einen Blick: Tafel und Grundgerüst (Priority: P1)

Mama von Ben öffnet den Link aus der Elterngruppe. Statt acht Bedienelementen sieht sie oben "Spieltag" mit Datum, darunter "Jetzt" mit einer Anzeigetafel: "Feuerbach E2", groß "2:1", "TSV Musterstadt", "2. Halbzeit · 14'", "Zuletzt: Tor Max (12'), Vorlage Ben", "Paul tickert · gerade aktualisiert". Darunter "Gleich" und "Vorbei". Sie muss nichts antippen, um den Stand zu wissen.

Die **Tafel** ist der Baustein für drei Orte: den Spieltag (normal und kompakt), "Dein Spiel" (Spec 027, Rahmen, Marke "Du tickerst", Hauptknopf) und den Trainer-Start (Spec 028, normale Tafel mit Knopf "Zuschauen"; die Sammeltafel ab zwei Spielen definiert 028). Sie ist deshalb unabhängig vom Seitenkontext beschrieben (FR-W06 bis FR-W11).

**Why this priority**: Der Kern des Redesigns und die Grundlage für 027 und 028. Ohne sie bleibt der Eltern-Bildschirm unlesbar.

**Abhängig von**: nichts (Grundlage der anderen Stories); geht gemeinsam mit US2 und US3 auf `main` (F2).

**Independent Test**: Live-Spieltag mit E1 und E2: E2 läuft 2:1 (2. Halbzeit, 14', Max 12' mit Vorlage Ben, Paul tickert), E1 beginnt um 12:30 (12:20 Uhr), ein beendetes Spiel E1 gegen TSV Weilimdorf 1:0. Handy M öffnet den Zuschauer-Link und zeigt Kopf, "Jetzt", "Gleich", "Vorbei" wie unten; mit 200 % Schrift und auf 320 pt Breite stehen Mannschaften und Stand untereinander.

**Acceptance Scenarios**:

**US1-S1** Given der Zuschauer-Link, Then zeigt der Kopf das Wappen, die Überschrift "Spieltag" und den Untertitel "Sa, 07.11." (mit Titel, wenn gesetzt: "Sa, 07.11. · Hallenturnier"), rechts die Knöpfe Teilen und Hilfe (US6 ergänzt "Ton"); es gibt **keine** Leiste unten ("Spieltag · Teilen · Hilfe" entfällt).

**US1-S2** Given E2 läuft (Heim, 2:1, 2. Halbzeit, 14', letztes Tor Max in der 12. Minute mit Vorlage Ben, Paul tickert, letzte Meldung vor 20 Sekunden), Then steht unter der Überschrift "Jetzt" eine Tafel mit: Marke "Live" (mit Punkt und Wort), "2. Halbzeit · 14'", "Feuerbach E2", groß "2:1", "TSV Musterstadt", "Zuletzt: Tor Max (12'), Vorlage Ben", "Paul tickert · gerade aktualisiert" (Name hervorgehoben) und darunter dem Knopf "Alle Tore" (mindestens 64 pt hoch, eigenes Element, nicht die ganze Tafel).

**US1-S3** Given ein Auswärtsspiel von E2 (1:2), Then steht die Heimmannschaft zuerst: "TSV Musterstadt", "1:2", "Feuerbach E2" (Stand Heim:Gast, Spec 006 FR-L12); die Trikotfarben erscheinen als kleine Farbmarken neben den Namen.

**US1-S4** Given normale Schriftgröße auf dem iPhone SE (375 × 667 pt), Then stehen Mannschaft, Stand und Mannschaft nebeneinander in einer Zeile, der Stand in der großen Ergebnisschrift.

**US1-S5** Given Browser-Schriftgröße 200 % bzw. eine Breite von 320 pt, Then stehen Mannschaft, Stand und Mannschaft untereinander und zentriert, ohne waagrechtes Scrollen; ein Name wie "FV Zuffenhausen II" bricht nur zwischen Wörtern um; der Kopf behält alle Knöpfe (er darf zweizeilig werden, nichts verschwindet); jede Aktion bleibt mindestens 64 pt hoch.

**US1-S6** Given zwei laufende Spiele (E2 2:1, 14', Paul tickert; E1 0:0, 6', Trainer Jonas tickert, letzte Meldung vor 1 Minute), Then sind beide Tafeln kompakt: kleinerer Stand, **kein** "Zuletzt:"; Marke, Phase, Mannschaften, "Paul tickert · gerade aktualisiert" bzw. "Trainer Jonas tickert · vor 1 Min aktualisiert" und "Alle Tore" bleiben; auf dem iPhone SE sind die Überschrift "Gleich" und die erste Zeile darunter ohne Scrollen sichtbar. Mit nur einem laufenden Spiel ist die Tafel normal.

**US1-S7** Given E1 beginnt um 12:30 (12:20 Uhr) und E2 um 13:15, Then steht unter "Gleich" je Spiel eine Zeile: Uhrzeit links, "Feuerbach E1" als Titel, darunter "gegen FV Zuffenhausen · in 10 Min" (bzw. "bei …" bei Auswärtsspielen); bei mehr als 59 Minuten bis zum Anpfiff steht nur "gegen SKV Rutesheim". Reihenfolge nach Anstoß; Spiele ohne Anstoßzeit am Ende mit "–:–". Ist das Spiel schon angelegt (noch nicht angepfiffen), steht stattdessen "<Name> tickert" hinter dem Gegner; ein abgesagtes Spiel zeigt "abgesagt" statt der Zeitangabe und hat keinen Ticker-Knopf.

**US1-S8** Given heute beendete Spiele (E1 gegen TSV Weilimdorf 1:0, Anpfiff 10:45; E2 gegen SV Zuffenhausen 3:3, Anpfiff 10:00), Then stehen unter "Vorbei" kompakte Zeilen, neueste zuerst: Anpfiffzeit, "Feuerbach E1", "gegen TSV Weilimdorf · Ende", rechts das Ergebnis "1:0" aus Sicht der Mannschaft ("Ende n. V." bzw. "Ende i. E. 4:3" wie in Spec 006 FR-L12).

**US1-S9** Given kein laufendes Spiel, Then fehlt die Überschrift "Jetzt" (leere Abschnitte werden nicht gezeigt); ebenso "Gleich" ohne Spiel und "Vorbei" ohne beendetes Spiel.

**US1-S10** Given Spiele auf dem Bildschirm und eine bestehende Verbindung, Then steht keine Statuszeile unter dem Kopf, in der Fußzeile "Aktualisiert sich von selbst." Given Verbindungsaufbau, Then steht "Verbinde …"; Given fehlende Verbindung, Then steht hervorgehoben mit Funkloch-Symbol "Keine Verbindung · Stand von 12:20 Uhr. Aktualisiert sich von selbst."; die Tafeln zeigen dann weder Alter noch "Seit <n> Min keine Meldung vom Spielfeld" (Spec 020 FR-E64), die Minute läuft weiter (Spec 006 FR-L13).

**US1-S11** Given das Spiel gehört diesem Handy (Spec 024), Then steht in der Zeile "Du tickerst" (kein Alter) und der Tafel-Fuß zeigt statt "Alle Tore" den Hauptknopf "Weiter tickern" (mindestens 64 pt, `rot-tief`); er führt wie in Spec 024 US1-S6 zurück ins Spiel.

**US1-S12** Given weder heute noch später ein Spiel im Spieltag (leerer Spieltag), Then steht unter dem Kopf "Heute kein Spiel" mit dem Satz "Sobald ein Trainer ein Spiel von E1 oder E2 anlegt, erscheint es hier."; "Spiel nicht dabei? Selbst tickern" (US3) bleibt sichtbar. Gibt es dagegen schon etwas darunter (Zeilen unter "Vorbei" oder Tage im "Spielplan", auch nur abgesagte oder vergangene Einträge), steht stattdessen "Kein weiteres Spiel im Spielplan." (US5-S2), damit der Satz dem Rest der Seite nicht widerspricht.

**US1-S13** Given die Zeile "<Name> tickert" und eine Stille: letzte Meldung vor 3 Minuten, Then steht "· vor 3 Min aktualisiert"; vor 7 Minuten bei laufender Uhr "· Seit 7 Min keine Meldung vom Spielfeld" mit Funkloch-Symbol, hervorgehoben (als Text lesbar, Symbol nur Schmuck); in Halbzeit, Pause und nach dem Spiel weder Alter noch Warnung (Spec 020 FR-E32). Ohne bekannten Tickernden (ältere Handys) steht nur der Teil nach "·".

**US1-S14** Given ein Tor in einem Spiel, Then hebt die Tafel den Stand 5 Sekunden hervor (ohne Ton; bei `prefers-reduced-motion` ohne Bewegung); der Tab-Titel wird "Tor! Feuerbach E2 3:1", ein Screenreader sagt "Tor für E2, Feuerbach E2 zu TSV Musterstadt, Max" an, und Android-Handys vibrieren kurz (Spec 020 FR-E22 bis FR-E24, bleiben). Das gilt auch auf der Spielseite (US2) und bei geöffneter Hilfe.

**US1-S15** Given "Teilen" im Kopf, When getippt, Then öffnet das Teilen-Menü mit dem Link und dem kurzen Text (Spec 010 FR-H17); ohne Teilen-Menü kopiert die App den Link und zeigt "Link kopiert.", bei Fehlschlag "Teilen hat nicht geklappt.".

**US1-S16** Given "Hilfe" im Kopf, When getippt, Then öffnet die Eltern-Hilfe (nur Einträge für Eltern, mit Suche, Spec 010 FR-H16) mit dem Zurück-Pfeil "‹ Spieltag" oben links (mindestens 64 pt); die Verbindung bleibt bestehen, "‹ Spieltag" kehrt ohne Neuladen und mit derselben Bildschirmposition zurück.

**US1-S17** Given ein Spiel ohne übertragenen Torschützen, Then lautet die Zeile "Zuletzt: Tor Feuerbach E2 (12')"; bei einem Gegentor "Zuletzt: Tor TSV Musterstadt (9')"; bei Elfmeter "Tor Max (12', Elfmeter)", bei Eigentor "Eigentor (12')"; bei einem Tor vor Tickerbeginn (Spec 023) "Tor Max (vor Tickerbeginn)"; ohne Tore fehlt die Zeile.

**US1-S18** Given der Link wurde neu ausgestellt (Spec 006 US5-S3), Then steht hervorgehoben "„Unser Spieltag“ wurde neu ausgestellt. Bitte den neuen Link aus der Elterngruppe öffnen." Ein ungültiger Link zeigt "Dieser Link für Eltern ist nicht gültig. Bitte den ganzen Link aus der Elterngruppe öffnen."

**US1-S19** Given der ganze Bildschirm, Then enthält kein sichtbarer Text "Dashboard", "Zuschauer-Link" oder "Spiele verfolgen"; die Seite hat genau eine Überschrift erster Ordnung ("Spieltag"), "Jetzt", "Gleich" und "Vorbei" sind Überschriften zweiter Ordnung, Tafeln sind für Screenreader als Bereich mit Mannschaften, Stand und Phase in dieser Reihenfolge lesbar (Stand als Text, die großen Ziffern nicht doppelt).

**US1-S20** Given die Tafel als Baustein (Komponententest), Then lassen sich Marke (z. B. "Du tickerst"), Rahmenhervorhebung (`rot-tief`, 3 px), Tafel-Fuß (Zweitknopf-Zeile oder Hauptknopf mit frei wählbarer Beschriftung, z. B. "Alle Tore", "Weiter tickern", "Zuschauen") sowie "Zuletzt" und die Zeile "<Name> tickert" einzeln setzen und weglassen, ohne dass sich das Layout der übrigen Teile ändert; die Kompaktform hat ohne diese optionalen Teile bei einzeiligen Namen eine Höhe, die sich nur aus Phasenzeile und Mannschafts-Stand-Zeile ergibt.

---

### User Story 2 - "Alle Tore": die Spielseite (Priority: P1)

Mama tippt auf "Alle Tore". Eine eigene Seite zeigt oben die Anzeigetafel, darunter wer tickert und alle Tore mit Minute, Torschütze, Vorlage und Stand; die Halbzeit steht als Trenner dazwischen. Oben links führt "‹ Spieltag" zurück.

**Why this priority**: Torschützen waren bisher hinter dem Aufklappen versteckt; ohne die Spielseite hat der Knopf "Alle Tore" kein Ziel (Auslieferung gemeinsam mit US1, F2).

**Abhängig von**: US1 (Tafel, Spieltag). Der Zweitpunkt "Übernehmen" nutzt 025 FR-F35 für die Rückfrage.

**Independent Test**: Spiel E2 gegen TSV Musterstadt, 2:1, Halbzeit 1:0; Tore: 4' Tom (Vorlage Leo), 9' Gegentor, 12' Max (Vorlage Ben). Auf dem Spieltag "Alle Tore" tippen: Seite mit Tafel, Zeile "Paul tickert · gerade aktualisiert", Torliste neueste zuerst mit Trenner "Halbzeit 1:0"; "‹ Spieltag" führt zurück.

**Acceptance Scenarios**:

**US2-S1** Given "Alle Tore" auf einer Tafel, Then öffnet die Spielseite dieses Spiels; oben links steht "‹ Spieltag" (Pfeil und Wort, mindestens 64 pt hoch), darunter die Anzeigetafel (Marke "Live", Phase, Mannschaften, Stand wie US1, ohne "Zuletzt" und ohne Fuß), darunter die Zeile "Paul tickert · gerade aktualisiert".

**US2-S2** Given die Tore 4' Tom (Vorlage Leo) 1:0, 9' TSV Musterstadt 1:1, 12' Max (Vorlage Ben) 2:1, Then steht die Torliste neueste zuerst: "12'", "Max", "Vorlage Ben", "2:1"; "9'", "TSV Musterstadt", "1:1"; Trenner "Halbzeit 1:0"; "4'", "Tom", "Vorlage Leo", "1:0". Minute, Name und Stand stehen in festen Spalten.

**US2-S3** Given ein Gegentor mit eingetragenem Torschützen, Then steht "<Name> (Gegner)"; ein Eigentor "Eigentor", ein Elfmeter "(Elfmeter)" hinter dem Namen; ein Tor vor Tickerbeginn "–" statt der Minute und "vor Tickerbeginn" (Spec 023 FR-J12); ohne Torschütze steht der Mannschaftsname; nach einem Elfmeterschießen steht dessen Ergebnis wie in Spec 006 FR-L12 unter der Liste.

**US2-S4** Given ein Spiel in der ersten Halbzeit, Then gibt es keinen Trenner; Given ein Spiel mit mehr als zwei Abschnitten, Then steht der Trenner je abgeschlossenem Abschnitt als "Abschnitt <n> <Stand>" (nur bei Spielen mit zwei Abschnitten "Halbzeit").

**US2-S5** Given noch kein Tor, Then steht "Noch keine Tore."; bei einem laufenden Spiel darunter "Tore kommen von selbst.".

**US2-S6** Given die Spielseite ist offen und ein Tor fällt, Then erscheint es oben in der Liste, der Stand der Tafel ändert sich und wird 5 Sekunden hervorgehoben, ohne Neuladen; Tab-Titel, Ansage und Vibration gelten wie US1-S14.

**US2-S7** Given ein beendetes Spiel, Then zeigt die Tafel statt "Live" die Marke "Ende" (bzw. "Ende n. V.", "Ende i. E."), ohne Punkt; die Zeile lautet "Getickert von Paul" bzw. "Getickert von Trainer Jonas" (Name hervorgehoben) und entfällt ohne bekannten Tickernden; "Tore kommen von selbst." entfällt.

**US2-S8** Given ein Spiel, das noch nicht angepfiffen ist, Then gilt die Regel aus FR-W17: die Tafel zeigt statt "Live" die Marke "Beginnt 12:30 · in 10 Min", den Stand "–:–", keine Phasenzeile, kein "Zuletzt" und die Zeile "Paul tickert".

**US2-S9** Given die Zeile "Vorbei" auf dem Spieltag, When getippt, Then öffnet sie die Spielseite des beendeten Spiels; eine "Gleich"-Zeile mit angelegtem Spiel öffnet ebenfalls die Spielseite, eine "Gleich"-Zeile eines nicht angelegten Planspiels ist kein Knopf.

**US2-S10** Given "‹ Spieltag" oder die Zurück-Geste des Browsers, Then kehrt die App zum Spieltag zurück, der Filter und die Bildschirmposition bleiben; ein Neuladen auf der Spielseite zeigt dieselbe Spielseite, sobald die Verbindung steht.

**US2-S11** Given das Spiel wurde vom Tickernden entfernt ("Nicht live senden", Spec 006 FR-L09) oder der Link neu ausgestellt, Then steht auf der Spielseite "Dieses Spiel wird nicht mehr angezeigt." mit dem Knopf "‹ Spieltag".

**US2-S12** Given ein Handy, das für diese Mannschaft tickern darf (Spec 024 FR-E03), und ein laufendes Spiel, das ein anderes Handy sendet (Paul), Then steht oben rechts auf der Spielseite das Spielmenü "…" (mindestens 64 × 64 pt, Name "Spielmenü") mit dem Eintrag "Spiel übernehmen"; When der Eintrag getippt wird, Then erscheint die Rückfrage nach 025 FR-F35, Zeile "Spielmenü Eltern" (mit dem Namen des Tickernden, ohne Namen "Ein anderes Handy"), und nach "Übernehmen" gilt der Ablauf aus Spec 024 US2-S4 und S5 (Stand, Uhr, Tore, das abgelöste Handy sendet nichts mehr).

**US2-S13** Given 200 % Schrift und 320 pt Breite, Then stehen Mannschaften und Stand der Tafel untereinander, die Torliste bricht Namen nur zwischen Wörtern um, es gibt kein waagrechtes Scrollen; auf dem iPhone SE ist bei einem Spiel mit drei Toren die ganze Liste ohne Scrollen sichtbar.

**US2-S14** Given die Spielseite, Then gibt es keine Leiste unten, keinen Ausgang in die Trainer-App und kein Aufklappen; die Verbindungsstatus-Regeln aus US1-S10 gelten auch hier.

**US2-S15** Given das Menü aus S12 und seit mindestens 5 Minuten keine Meldung des tickernden Handys bei laufender Uhr (Spec 024 FR-E13), Then heißt der Eintrag weiterhin "Spiel übernehmen"; die Rückfrage nennt die Stille (025 FR-F35, Zeile "Spielmenü Eltern", Fall ab 5 Minuten, z. B. "Von Paul kommt seit 7 Min nichts.").

**US2-S16** Given ein Trainer-Handy, oder "Eltern dürfen tickern" für die Mannschaft ist aus, oder das Spiel gehört diesem Handy, oder es ist beendet bzw. noch nicht angepfiffen, Then hat die Spielseite kein Menü "…" und keinen Zweitknopf "Spiel übernehmen" unter der Torliste (eigenes Spiel: Hauptknopf "Weiter tickern" wie US1-S11).

---

### User Story 3 - Ticker-Knopf und "Spiel nicht dabei? Selbst tickern" (Priority: P1)

Papa steht in der Halle, um 12:30 beginnt E1, niemand tickert. Direkt unter der Zeile "Feuerbach E1" steht ein eigener Knopf "Ich tickere dieses Spiel". Fehlt das Spiel im Plan, hat "Spiel nicht dabei? Selbst tickern" einen festen Platz nach "Jetzt" und "Gleich", für jedes Spiel und jeden Tag.

**Why this priority**: Die großen Ticker-Knöpfe verschwinden mit den Karten (US1); ohne diese Story können Eltern nicht mehr tickern (Spec 024). Auslieferung gemeinsam mit US1 (F2).

**Abhängig von**: US1 ("Gleich"-Zeilen, Platz vor "Vorbei"); geht gemeinsam mit US1 live (F2).

**Independent Test**: E1 um 12:30 (12:20 Uhr), niemand tickert, "Eltern dürfen tickern" an, Netz da: Unter der Zeile steht der Knopf; Tipp führt in den heutigen Ablauf (Namensblatt, Bestätigung, Spiel). Um 12:00 Uhr steht kein Knopf. "Spiel nicht dabei? Selbst tickern" öffnet "Neues Spiel" der Eltern-Fassung.

**Acceptance Scenarios**:

**US3-S1** Given E1 beginnt um 12:30 Uhr, es ist 12:20 Uhr, das Spiel ist nicht angelegt, E1 darf von Eltern getickert werden, das Handy ist kein Trainer-Handy und hat Verbindung, Then steht unter der Zeile "Feuerbach E1" ein eigener Knopf "Ich tickere dieses Spiel" mit der Unterzeile "bin in der Halle" (mindestens 64 pt hoch, volle Breite); Zeile und Knopf sind getrennte Bedienelemente (nicht ineinander verschachtelt) und gehören sichtbar zusammen (eine Karte), die Zeile nennt "in 10 Min · niemand tickert".

**US3-S2** Given es ist 11:59 Uhr (Anstoß 12:30, also 31 Minuten), Then steht kein Knopf und kein "niemand tickert"; um 12:00 Uhr (genau 30 Minuten) steht er.

**US3-S3** Given der Anstoß war um 12:30 Uhr, es ist 12:40 Uhr und niemand hat das Spiel angelegt, Then steht der Knopf, die Zeile nennt "Anstoß vor 10 Min · niemand tickert".

**US3-S4** Given ein Planspiel ohne Anstoßzeit, Then steht der Knopf (Bedingung gilt als erfüllt).

**US3-S5** Given zwei Planspiele derselben Mannschaft in der Zeit, Then hat nur das früheste den Knopf.

**US3-S6** Given "Eltern dürfen tickern" für E1 ist aus, oder das Handy ist ein Trainer-Handy, oder es hat keine Verbindung, oder das Spiel ist angelegt (z. B. "Paul tickert"), oder abgesagt, Then steht kein Knopf (Spec 024 FR-E03, FR-E05, Edge Cases).

**US3-S7** Given laufende Spiele (Tafeln), Then tragen sie keinen Ticker-Knopf; der einzige Weg, ein laufendes fremdes Spiel zu übernehmen, ist das Spielmenü "…" der Spielseite (US2-S12). Keine Zeile unter "Vorbei" hat einen Ticker-Knopf.

**US3-S8** When "Ich tickere dieses Spiel" getippt wird, Then beginnt der heutige Ablauf aus Spec 024 unverändert: ohne gemerkten Namen das Blatt "Wie heißt du?", mit Namen "Du tickerst E1 gegen FV Zuffenhausen als Paul." mit "Los geht's", "Name ändern", "Abbrechen"; bei laufender Übertragung der Mannschaft die Frage aus Spec 024 US2-S6.

**US3-S9** Given mindestens eine Mannschaft mit erlaubtem Tickern, ein Handy ohne Trainer-Kennung, Then steht nach dem letzten der Abschnitte "Jetzt" und "Gleich" (und vor "Vorbei"), auch wenn beide fehlen, ein fester Platz "Spiel nicht dabei? Selbst tickern" mit der Unterzeile "z. B. Turnierspiel, das nicht im Spielplan steht" (gestrichelter Rand, mindestens 64 pt hoch, volle Breite, kein Textlink).

**US3-S10** When "Spiel nicht dabei? Selbst tickern" getippt wird, Then beginnt der heutige Ablauf aus Spec 024 US3 unverändert (Namensfrage falls nötig, dann "Neues Spiel" in der Eltern-Fassung); schlägt der Start fehl, erscheint die Meldung wie heute unter dem Platz.

**US3-S11** Given keine Mannschaft erlaubt Tickern oder das Handy ist ein Trainer-Handy, Then fehlt der Platz (Trainer-Handys bekommen ihn mit Spec 028).

**US3-S12** Given 200 % Schrift und 320 pt Breite, Then brechen Knopf-Texte nur zwischen Wörtern um, die Knöpfe wachsen in der Höhe mit, ohne waagrechtes Scrollen; auf dem iPhone SE sind bei einem Spiel in 10 Minuten Zeile, Knopf und Überschrift "Gleich" ohne Scrollen sichtbar.

---

### User Story 4 - Filter je Mannschaft (Priority: P2)

Mama tippt einmal auf "E2". Der Spieltag zeigt nur noch E2; beim nächsten Öffnen steht E2 schon da.

**Why this priority**: Der Filter macht den Bildschirm an Turniertagen mit vielen Mannschaften kurz, ist aber nicht Voraussetzung für das Lesen.

**Abhängig von**: US1 (Abschnitte und Tafel); wirkt auch auf US3 ("Gleich"), US5 und US6, die ohne US4 den Filter nicht kennen.

**Independent Test**: Spieltag mit E1 und E2 und Spielen beider: "E2" tippen, nur E2-Spiele in allen Abschnitten; Seite neu laden: E2 bleibt gewählt.

**Acceptance Scenarios**:

**US4-S1** Given ein Spieltag mit mindestens zwei Mannschaften, Then steht unter dem Kopf (und dem Hinweis, US7) die Leiste "Alle · E1 · E2" (eine Gruppe "Mannschaft", Knöpfe mindestens 64 pt hoch und breit, gewählter Knopf mit "gedrückt" für Screenreader und deutlich anders gefüllt); Vorgabe "Alle"; Reihenfolge der Mannschaften wie im Spieltag.

**US4-S2** When "E2" getippt wird, Then zeigen "Jetzt", "Gleich", "Vorbei", "Nächstes Spiel" und "Spielplan" nur Spiele von E2; "Spiel nicht dabei? Selbst tickern" bleibt; "E2" steht als gewählt.

**US4-S3** Given "E2" gewählt, When die Seite neu geladen oder später erneut geöffnet wird, Then ist "E2" gewählt (gemerkt auf dem Gerät, ohne Konto und ohne Dienst); ohne nutzbaren Speicher (privates Surfen) gilt die Wahl bis zum Neuladen.

**US4-S4** Given die gemerkte Mannschaft gehört nicht mehr zum Spieltag, Then gilt "Alle".

**US4-S5** Given ein Spieltag mit genau einer Mannschaft, Then fehlt die Leiste.

**US4-S6** Given "E2" gewählt und läuft nur E2, Then ist die Tafel normal, auch wenn E1 gleichzeitig läuft (F11); Tab-Titel, Ansage, Vibration und Ton bei Toren melden dann nur E2-Tore, bei "Alle" alle (F12); ist die Spielseite eines Spiels einer anderen Mannschaft offen, meldet dieses Spiel trotzdem (FR-W25).

**US4-S7** Given 200 % Schrift, Then umbricht die Leiste auf mehrere Zeilen, kein Knopf verschwindet, kein waagrechtes Scrollen.

---

### User Story 5 - Unter der Woche, "Nächstes Spiel" und frühere Spiele (Priority: P2)

Mittwoch, kein Spiel. Statt leerer Abschnitte steht dort "Heute kein Spiel für E2", "Nächstes Spiel: Sa, 14.11. · 10:00" und darunter die letzten Ergebnisse.

**Why this priority**: Eltern öffnen den Link auch unter der Woche; der Zustand ohne Spiel ist der häufigste.

**Abhängig von**: US1 (Abschnitte, Zustand ohne Spiel); Szenarien mit Filter gelten ab US4, Zeilen öffnen die Spielseite ab US2.

**Independent Test**: Mittwoch 11.11.2026, Spielplan mit E2 gegen SKV Rutesheim (Heim) am Sa 14.11., 10:00, drei beendete E2-Spiele vom 07.11., Filter "E2": Block und "Vorbei · E2 · letzte 10" wie unten.

**Acceptance Scenarios**:

**US5-S1** Given (ab US4) Mittwoch, 11.11.2026, Filter "E2", kein E2-Spiel heute, Then steht unter dem Filter (statt "Jetzt" und "Gleich") ein Block: "Heute kein Spiel für E2", "Nächstes Spiel: Sa, 14.11. · 10:00", "Feuerbach E2 gegen SKV Rutesheim · Heimspiel"; der Untertitel des Kopfs lautet "Mi, 11.11.".

**US5-S2** Given das Spiel ist auswärts, Then steht "Feuerbach E2 bei SKV Rutesheim · Auswärtsspiel"; ohne Anstoßzeit "Nächstes Spiel: Sa, 14.11."; ohne weiteres Spiel im Plan "Kein weiteres Spiel im Spielplan."

**US5-S3** Given Filter "Alle" und kein Spiel heute, Then steht "Heute kein Spiel" und das früheste nächste Spiel aller Mannschaften wie S1.

**US5-S4** Given heute haben E2-Spiele stattgefunden, alle beendet, Then steht "Heute kein weiteres Spiel für E2" (bei "Alle" "Heute kein weiteres Spiel") mit "Nächstes Spiel: …" und darunter "Vorbei" mit den heutigen Spielen.

**US5-S5** Given Spiele früherer Tage, Then nennt "Vorbei" (ab US4 bei Filter "Vorbei · E2 · letzte 10") sie mit Datum links ("07.11."), Titel "gegen SKV Rutesheim" (bei Filter) bzw. "Feuerbach E2" mit Unterzeile "gegen SKV Rutesheim · Ende" (bei "Alle"), Ergebnis rechts "2:2"; neueste zuerst; Tippen öffnet die Spielseite (US2-S9).

**US5-S6** Given zwölf frühere E2-Spiele und zwei heutige, Then stehen unter "Vorbei · E2 · letzte 10" die zwei heutigen und die acht neuesten früheren (insgesamt 10, heutige immer vollständig); bei "Alle" gilt dasselbe für alle Mannschaften zusammen (F13).

**US5-S7** Given Spiele ab morgen im Plan, Then steht am Ende ein zugeklappter Abschnitt "Spielplan" mit den Tagen (Spec 015 US7, "abgesagt" wie Spec 015 FR-P29), gefiltert; "Vergangene Spiele" gibt es dort nicht mehr; fehlt der Plan, fehlt der Abschnitt.

**US5-S8** Given der Zustand ohne Spiel, Then gibt es weder "Heute noch kein Spiel live", noch "ZULETZT", noch Zeilen "<Mannschaft> · heute noch kein Spiel" (F14); "Spiel nicht dabei? Selbst tickern" steht nach dem Block.

**US5-S9** Given jeder Wochentag im Datum, Then lautet er "Mo", "Di", "Mi", "Do", "Fr", "Sa", "So" gefolgt von Komma, Tag.Monat (ohne Jahr), immer deutsch, unabhängig von der Telefonsprache.

**US5-S10** Given ein Planspiel eines früheren Tages ohne angelegtes Spiel (Spec 015 FR-P30: eingetragenes Ergebnis oder "abgesagt"), Then steht es wie frühere Spiele unter "Vorbei" (Datum, Mannschaft bzw. "gegen/bei <Gegner>" bei Filter, "Ende" bzw. "abgesagt", Ergebnis aus Sicht der Mannschaft bzw. "–"), neueste zuerst gemeinsam mit den früheren Spielen und mitgezählt in den 10 Zeilen (F13); die Zeile hat keinen Pfeil und keine Spielseite. Planspiele ohne Ergebnis, mit angelegtem oder entferntem Spiel stehen dort nicht.

---

### User Story 6 - "Ton": Symbol mit Wort statt Schalter (Priority: P2)

Papa will bei Toren einen Ton. Oben im Kopf steht "Ton aus" mit Lautsprecher-Symbol. Ein Tipp schaltet "Ton an" und spielt einmal den Signalton zur Probe.

**Why this priority**: Der bisherige Schalter "Ton bei Toren" kostete eine Zeile und eine Zusatzzeile "Ton aus · tippen"; die Funktion selbst bleibt.

**Abhängig von**: US1 (Kopf); Szenarien mit Filter (US6-S3) gelten ab US4.

**Independent Test**: Spieltag öffnen: Kopf zeigt "Ton aus". Tippen: Probeton, "Ton an"; Neuladen: weiter "Ton an"; Tor: Signalton einmal.

**Acceptance Scenarios**:

**US6-S1** Given der Kopf, Then steht dort ein Knopf mit Lautsprecher-Symbol und dem Wort "Ton aus" (Vorgabe) bzw. "Ton an", mindestens 64 pt hoch und breit, kein Glockensymbol; der Schalter "Ton bei Toren" und der Knopf "Ton aus · tippen" gibt es nicht mehr.

**US6-S2** When "Ton aus" getippt wird, Then spielt der gewählte Signalton (Vorgabe Pfiff, Spec 008 FR-K03) einmal zur Probe, der Knopf zeigt "Ton an" und der Ton ist freigeschaltet (Spec 020 FR-E25).

**US6-S3** Given "Ton an", When ein Tor fällt, Then spielt der Signalton einmal je Meldung (Spec 020 FR-E25), ab US4 nur für Spiele der gewählten Mannschaft (F12).

**US6-S4** Given "Ton an", When der Knopf getippt wird, Then zeigt er "Ton aus" und es klingt nichts mehr.

**US6-S5** Given die Wahl wurde auf dem Gerät gemerkt, When die Seite neu geladen wird, Then gilt sie weiter; hatte jemand vorher "Ton bei Toren" eingeschaltet, startet er mit "Ton an" (F21). Ohne nutzbaren Speicher gilt "Ton aus" nach dem Neuladen.

**US6-S6** Given gemerkt "an", aber der Browser hat den Ton gesperrt (nach Neuladen, iOS), Then zeigt der Knopf "Ton aus"; When irgendwo auf die Seite getippt wird, Then schaltet das den Ton frei und der Knopf zeigt sofort "Ton an" (ohne Probeton); When stattdessen der Knopf getippt wird, Then schaltet er frei, spielt den Probeton und zeigt "Ton an" (er schaltet nicht aus).

**US6-S7** Given ein Screenreader, Then ist der Knopf als Schalter erkennbar, sein Name enthält das sichtbare Wort ("Ton"), und der Zustand wird einmal angesagt ("an" bzw. "aus", nicht "Ton an, gedrückt").

**US6-S8** Given 200 % Schrift, Then bleibt der Knopf im Kopf sichtbar und vollständig lesbar (der Kopf darf zweizeilig werden).

**US6-S9** Given Vibration und Tab-Titel, Then gelten sie unabhängig von "Ton" wie bisher (Spec 020 FR-E22, FR-E24); in der App-Ansicht der Trainer gibt es weiter keinen Ton (F1).

---

### User Story 7 - Einmaliger Hinweis beim ersten Öffnen (Priority: P3)

Beim ersten Öffnen steht oben ein Satz: "Hier siehst du alle Spiele von heute, live. Tippe auf „Alle Tore“ für Torschützen." mit "OK".

**Why this priority**: Hilft Neulingen, ist aber nicht nötig, um den Spieltag zu lesen.

**Abhängig von**: US1 (Tafel) und US2 ("Alle Tore" als Ziel des Hinweises); Reihenfolge im Bild vor dem Filter ab US4.

**Independent Test**: Frischer Browser, Spieltag mit laufendem Spiel: Hinweis sichtbar, "OK" tippen: weg, nach Neuladen weg.

**Acceptance Scenarios**:

**US7-S1** Given ein Gerät, das den Hinweis noch nie bestätigt hat, und mindestens eine Tafel auf dem Bildschirm, Then steht ein Hinweis mit dem Text "Hier siehst du alle Spiele von heute, live. Tippe auf „Alle Tore“ für Torschützen." und dem Knopf "OK" (mindestens 64 pt). Er ist ein unten angedocktes Blatt über dem Inhalt und schiebt nichts nach unten (SC-026-03 gilt auch beim ersten Öffnen); im Quelltext steht er zwischen Kopf und Filter.

**US7-S2** When "OK" getippt wird, oder wenn "Alle Tore" getippt wird, Then verschwindet der Hinweis und kommt auf diesem Gerät nicht wieder (gemerkt, ohne Konto und ohne Dienst); ohne nutzbaren Speicher erscheint er nach dem Neuladen wieder.

**US7-S3** Given ein Bildschirm ohne Tafel (nichts läuft), Then steht der Hinweis nicht; er erscheint beim ersten Öffnen mit Tafel.

**US7-S4** Given der Hinweis, Then ist er für Screenreader in der Lesereihenfolge vor dem Filter, ist keine Warnung (`role="dialog"` mit Name "Hinweis", nicht modal, kein Alarm, keine Ansage) und bei 200 % Schrift vollständig lesbar.

---

### Edge Cases

- **Mehr als zwei laufende Spiele**: alle Tafeln kompakt, Reihenfolge der Mannschaften des Spieltags (Spec 006 FR-L14); "Gleich" kommt nach dem Scrollen.
- **Zwei Handys derselben Mannschaft** (Spec 006 US5-S5): jedes laufende Spiel hat seine Tafel; beide zeigen ihren Tickernden.
- **Spiel läuft über Mitternacht oder wurde gestern angelegt**: Zuordnung "heute" wie Spec 006 FR-L16 (ein am Vortag angelegtes, noch nicht angepfiffenes Spiel zählt zu heute; ein angepfiffenes Spiel vom Vortag ist "Vorbei").
- **Planspiel mit Anstoß in der Vergangenheit und angelegtes Spiel** (Spec 015 FR-P15): eine Zeile, nie zwei.
- **Nur ein Planspiel, kein Netz**: "Gleich" zeigt die Zeile (Daten sind lokal bekannt), aber keinen Ticker-Knopf (US3-S6).
- **Lange Namen** ("FV Zuffenhausen II", "SG Stuttgart-Ost Jugend"): umbrechen nur zwischen Wörtern und Bindestrichen, solange kein einzelnes Wort breiter als die Zeile ist (Spec 006 FR-L18).
- **Link wurde im WhatsApp-Browser geöffnet und geschlossen**: der Eigene-Spiel-Fall aus Spec 024 (Edge Case "WhatsApp-Browser geschlossen") zeigt "Du tickerst" mit "Weiter tickern" an derselben Stelle wie US1-S11.
- **Trainer-Handy öffnet den Zuschauer-Link**: zeigt dieselbe Eltern-Ansicht ohne Ticker-Wege (Spec 024 Edge Case "Handy ist Trainer- und Zuschauer-Handy").
- **Hilfe offen, Tor fällt**: Ansage und Tab-Titel laufen weiter (US1-S14); der Spieltag bleibt verbunden (Spec 010).
- **Kein Spiel, kein Plan, nur frühere Spiele**: US5-S3 mit "Vorbei" nach dem Block.
- **Bildschirm bleibt an**: Wie bisher kein Wake Lock auf Eltern-Seite (Spec 020 Annahmen).
- **Tests und Namen**: Alle Fixtures, Screenshots und Mockups verwenden nur Max, Ben, Tom, Leo, Maxi, Paul; Trainer heißt Jonas.

## Requirements *(mandatory)*

### Functional Requirements

**Aufbau und Navigation**

- **FR-W01**: Die Eltern-Ansicht MUSS aus Kopf, optionalem Hinweis, optionalem Filter, den Abschnitten "Jetzt", "Gleich", "Vorbei" (leere Abschnitte ausgeblendet), dem festen Platz "Spiel nicht dabei? Selbst tickern" (vor "Vorbei"), dem Abschnitt "Spielplan" und der Fußzeile "Aktualisiert sich von selbst." bestehen (US1-S1, US1-S9, US3-S9, F3, F17).
- **FR-W02**: Die Leiste "Spieltag · Teilen · Hilfe" unten MUSS entfallen; Teilen und Hilfe stehen im Kopf, die Hilfe öffnet mit dem Zurück-Pfeil "‹ Spieltag" und hält die Verbindung (US1-S1, US1-S15, US1-S16).
- **FR-W03**: Der Kopf MUSS Wappen, "Spieltag", Datum mit Wochentag ("Sa, 07.11.") und gesetzten Titel zeigen sowie Teilen und Hilfe als Knöpfe (mindestens 64 × 64 pt); US6 ergänzt "Ton". Der Kopf darf zweizeilig werden, nichts verschwindet (US1-S1, US1-S5, F6).
- **FR-W04**: Der Spieltag MUSS "Jetzt" für laufende Spiele (Minute läuft, Uhr angehalten, Pause, Verlängerung, Elfmeterschießen), "Gleich" für heutige Spiele vor dem Anpfiff (Planspiele und angelegte Spiele) und "Vorbei" für beendete Spiele zeigen, nach Mannschaftsreihenfolge bzw. Anstoß bzw. neuestes zuerst (US1-S2, US1-S7, US1-S8).
- **FR-W05**: Auf dem Spieltag DÜRFEN keine Karten zum Aufklappen, keine großen Ticker-Knöpfe an Tafeln und Zeilen und keine Leiste mehr stehen; "Alle Tore" ist ein eigener Knopf je Tafel, kein Bedienelement um die Tafel (US1-S2, US3-S7, F4).

**Tafel**

- **FR-W06**: Die Tafel MUSS zeigen: Marke ("Live" mit Punkt, später auch andere Beschriftung), Phase ("Abschnitt · Minute", F7), Heimmannschaft, Stand, Gastmannschaft (Namen und Trikotfarbmarken wie Spec 006 FR-L12), optional "Zuletzt: …", optional die Zeile "<Name> tickert · <Alter>", optional einen Fuß mit einem Knopf frei wählbarer Beschriftung (US1-S2, US1-S3).
- **FR-W07**: Die Tafel MUSS bei normaler Schrift Mannschaft, Stand und Mannschaft nebeneinander zeigen (Stand in der Ergebnisschrift `ergebnis`, tabellarische Ziffern) und bei großer Schrift (200 % bzw. 320 pt Breite) Mannschaft, Stand und Mannschaft untereinander, zentriert, ohne waagrechtes Scrollen; Namen brechen nur zwischen Wörtern um (US1-S4, US1-S5).
- **FR-W08**: Die Tafel MUSS eine Kompaktform haben (kleinerer Stand, ohne "Zuletzt"), die der Spieltag ab zwei sichtbaren laufenden Spielen für alle Tafeln einsetzt (US1-S6, F11).
- **FR-W09**: "Zuletzt" MUSS das neueste Tor nennen: "Tor <Spieler> (<Minute>'), Vorlage <Spieler>" bzw. mit Zusatz Elfmeter, "Eigentor", "vor Tickerbeginn"; bei Gegentoren den Mannschaftsnamen; ohne Torschützen den Mannschaftsnamen; ohne Tore keine Zeile (US1-S17, F18).
- **FR-W10**: Die Zeile "<Name> tickert · <Alter>" MUSS Name bzw. "Trainer <Name>" farbig hervorgehoben zeigen (Markierung `rot-hell`, Schrift `ink`, fett), das Alter und die Warnung nach Spec 020 FR-E30 bis FR-E32, ohne Verbindung ohne Alter (Spec 020 FR-E64); auf dem eigenen Handy "Du tickerst" (US1-S2, US1-S10, US1-S11, US1-S13, F8, F9).
- **FR-W11**: Die Tafel MUSS als eigenständiger Baustein für drei Orte taugen: den Spieltag, "Dein Spiel" (Spec 027: Marke "Du tickerst", Rahmen `rot-tief` 3 px, Fuß als Hauptknopf "Weiter tickern") und den Trainer-Start (Spec 028: normale Tafel mit Fuß "Zuschauen"; die Sammeltafel ab zwei Spielen definiert 028). Marke, Rahmen, Fuß, "Zuletzt" und Tickerzeile MÜSSEN einzeln setzbar und weglassbar sein (US1-S20).
- **FR-W12**: Ein neues Tor MUSS die Tafel 5 Sekunden hervorheben, ohne Ton und bei `prefers-reduced-motion` ohne Bewegung (Spec 006 FR-L15) (US1-S14).
- **FR-W13**: Farben, Rahmen und Schriften der Tafel MÜSSEN aus `design/` stammen (Karte `card`, Rand `ink` 2 px, `radius-md`, Marke "Live" in `rot-tief` mit `on-rot`), hell und dunkel mit Kontrast nach SC-006 aus Spec 001; keine Emojis, Symbole als Linien-Icons.

**Gleich und Vorbei**

- **FR-W14**: Eine "Gleich"-Zeile MUSS Uhrzeit, Mannschaft und "gegen/bei <Gegner>" zeigen, bis 59 Minuten vor dem Anstoß "in <n> Min", bei bereits erreichtem Anstoß "Anstoß vor <n> Min", bei angelegtem Spiel "<Name> tickert" statt "niemand tickert", bei Absage "abgesagt" (US1-S7, US3-S1, US3-S3).
- **FR-W15**: Eine "Vorbei"-Zeile MUSS Anpfiffzeit (heute) bzw. Datum "07.11." (früher), Mannschaft bzw. "gegen/bei <Gegner>", "Ende" (auch "n. V.", "i. E.") und das Ergebnis aus Sicht der Mannschaft zeigen; sie ist ein Knopf zur Spielseite (US1-S8, US2-S9, US5-S5).
- **FR-W16**: "Vorbei" MUSS alle heute beendeten Spiele zeigen und mit früheren Spielen auf 10 Zeilen auffüllen, auch mit nur im Spielplan eingetragenen Ergebnissen und Absagen früherer Tage (US5-S10); mit Filter betrifft das nur die gewählte Mannschaft, die Überschrift lautet dann "Vorbei · <Mannschaft> · letzte 10" (US5-S5, US5-S6, F13).

**Spielseite**

- **FR-W17**: Jedes Spiel mit Stand MUSS eine Spielseite "Alle Tore" haben mit "‹ Spieltag" (mindestens 64 pt), Anzeigetafel (Marke je nach Zustand), Tickerzeile ("<Name> tickert · <Alter>" bzw. "Getickert von <Name>") und Torliste neueste zuerst mit Minute, Torschütze, Vorlage, Stand (US2-S1 bis S3, S7, S8). **Ein noch nicht angepfiffenes Spiel** MUSS auf der Tafel in jedem Kontext (Spielseite, "Dein Spiel" in Spec 027) und auf der Spielseite so erscheinen: Marke "Beginnt 12:30" (bei weniger als 60 Minuten bis zum Anpfiff "Beginnt 12:30 · in 10 Min"; ohne Planzeit "Noch nicht angepfiffen"), ohne Punkt und ohne "Live"; Stand "–:–" (nicht "0:0", es ist noch nichts gespielt); keine Phasenzeile, kein "Zuletzt", kein Alter (Spec 020 FR-E32); die Zeile "<Name> tickert" steht, wenn das Spiel angelegt ist. Spec 027 verweist auf diese Regel.
- **FR-W18**: Die Torliste MUSS bei Spielen mit zwei Abschnitten nach dem ersten Abschnitt den Trenner "Halbzeit <Stand>" zeigen, bei mehr Abschnitten "Abschnitt <n> <Stand>", ein Elfmeterschießen mit Ergebnis (US2-S2 bis S4).
- **FR-W19**: Die Spielseite MUSS sich ohne Neuladen aktualisieren (neues Tor oben, Hervorhebung), dieselbe Verbindungsanzeige wie der Spieltag haben und keinen Ausgang in die Trainer-App bieten (US2-S6, US2-S14).
- **FR-W20**: Die Spielseite DARF keinen Zweitknopf "Spiel übernehmen" oder "Weiter tickern" unter der Torliste haben; das Übernehmen steht im Spielmenü (FR-W34, US2-S12, US2-S16, F16).

**Ticker-Wege**

- **FR-W21**: Der Ticker-Knopf "Ich tickere dieses Spiel" MUSS unter der "Gleich"-Zeile stehen, wenn die Regel aus F15 und die Bedingungen aus Spec 024 FR-E03, FR-E05 erfüllt sind (Mannschaft erlaubt, kein Trainer-Handy, Verbindung); er ist mindestens 64 pt hoch, ein eigenes Bedienelement und startet den Ablauf aus Spec 024 US1 unverändert (US3-S1 bis S8).
- **FR-W22**: Der feste Platz "Spiel nicht dabei? Selbst tickern" MUSS nach "Jetzt" und "Gleich" und vor "Vorbei" stehen, solange mindestens eine Mannschaft Tickern erlaubt und das Handy kein Trainer-Handy ist; er startet den Ablauf aus Spec 024 US3 unverändert (US3-S9 bis S11).
- **FR-W23**: "Weiter tickern" für das eigene laufende Spiel MUSS der Fuß der Tafel dieses Spiels sein (Hauptknopf) (US1-S11).

**Filter, Zustand, Ton, Hinweis**

- **FR-W24**: Der Filter "Alle · E1 · E2 …" MUSS erscheinen, wenn der Spieltag mindestens zwei Mannschaften hat, auf dem Gerät gemerkt werden, auf alle Abschnitte, "Nächstes Spiel" und "Spielplan" wirken und bei unbekannter Mannschaft auf "Alle" fallen (US4-S1 bis S5).
- **FR-W25**: Tab-Titel, Ansage, Vibration und Ton bei Toren MÜSSEN weiter gelten (Spec 020 FR-E22 bis FR-E24), auch auf der Spielseite und bei offener Hilfe, und dem Filter folgen (US1-S14, US4-S6, F12).
- **FR-W26**: Ohne Spiel heute MUSS der Spieltag "Heute kein Spiel [für <Mannschaft>]" bzw. "Heute kein weiteres Spiel [für <Mannschaft>]" und "Nächstes Spiel: <Wochentag>, <Tag.Monat.> · <Uhrzeit>" mit "<Mannschaft> gegen/bei <Gegner> · Heimspiel/Auswärtsspiel" zeigen, nicht die Abschnitte "Jetzt" und "Gleich" (US1-S12, US5-S1 bis S4).
- **FR-W27**: Der Knopf "Ton" MUSS Symbol und Wort ("Ton aus", "Ton an") zeigen, beim Einschalten den Signalton einmal zur Probe spielen und freischalten, die Wahl auf dem Gerät merken (Vorgabe aus; ein bisher gemerktes "Ton bei Toren" gilt weiter) und den Ton bei Toren nach Spec 020 FR-E25 steuern; "Ton bei Toren" und "Ton aus · tippen" entfallen (US6-S1 bis S7, F21).
- **FR-W28**: Der Hinweis "Hier siehst du alle Spiele von heute, live. Tippe auf „Alle Tore“ für Torschützen." MUSS beim ersten Öffnen mit mindestens einer Tafel erscheinen, mit "OK" (mindestens 64 pt) oder Tipp auf "Alle Tore" verschwinden und auf dem Gerät gemerkt werden (US7-S1 bis S3, F19).

**Querschnitt**

- **FR-W29**: Alle Aktionen mit Gewicht MÜSSEN mindestens 64 pt hoch sein, Kopf- und Filterknöpfe mindestens 64 × 64 pt (der Kopf darf zweizeilig werden), kein Bedienelement darf in einem anderen liegen; alles ohne waagrechtes Scrollen ab 320 pt, bei 200 % Schrift und auf dem iPhone SE (375 × 667 pt), hell und dunkel (F5).
- **FR-W30**: Sichtbare Texte dieser Ansicht MÜSSEN "Spieltag" und "Link für Eltern" statt "Dashboard", "Zuschauer-Link", "Spiele verfolgen" verwenden; Bezeichnungen wörtlich wie hier (F22, US1-S19).
- **FR-W31**: Die Ansicht DARF keine neuen Daten abrufen oder senden: gleiche Verbindung, gleiche Nachrichten, keine Anfrage an Dritte; Namen der Tickernden sind Vornamen bzw. "Trainer <Name>", Kindernamen erscheinen nur als Torschützen und Vorlagen wie heute (Constitution II, III; F18).
- **FR-W32**: Der Bildschirm der Trainer in der App (Startknopf "Spiele verfolgen") MUSS bis Spec 028 in Aufbau und Bedienelementen unverändert bleiben (F1).
- **FR-W33**: Der Spieltag und die Spielseite MÜSSEN offline zumindest den zuletzt bekannten Stand zeigen und beim Wiederverbinden von selbst aktualisieren; das Hauptpaket der App bleibt unter 60 KB gzip (der Spieltag wird wie heute nachgeladen).
- **FR-W34**: Die Spielseite eines **laufenden** Spiels, das ein anderes Handy sendet, MUSS oben rechts ein Spielmenü "…" (mindestens 64 × 64 pt) haben, **nur** auf Handys, die für diese Mannschaft tickern dürfen (kein Trainer-Handy, "Eltern dürfen tickern" an, Spec 024 FR-E03). Eintrag: "Spiel übernehmen", auch im 5-Minuten-Fall aus Spec 024 FR-E13 (kein Eintrag "Weiter tickern"). Die Rückfrage richtet sich nach 025 FR-F35, Zeile "Spielmenü Eltern"; danach gilt der Ablauf aus Spec 024 US2. Ohne diese Bedingungen gibt es kein Menü. Spec 027 verweist auf diese Anforderung, Spec 028 ergänzt im selben Menü "Stand als Text teilen" für Trainer (US2-S12, US2-S15, US2-S16, F16).

### Key Entities

- **Spieltag**: Die Ansicht der Eltern über den Link: Kopf, Abschnitte, Filter. Quelle ist die vorhandene Ansicht des Live-Spieltags (Spiele, Planspiele, Konfiguration), nichts Neues im Dienst.
- **Tafel**: Anzeigeeinheit eines Spiels (Marke, Phase, Mannschaften, Stand, optional "Zuletzt", Tickerzeile, Fuß), Baustein für Spieltag, "Dein Spiel" (027) und Trainer-Start (028).
- **Zeile** ("Gleich", "Vorbei"): kompakte Darstellung eines Spiels ohne Stand bzw. mit Endergebnis.
- **Spielseite**: "Alle Tore" eines Spiels mit Tafel, Tickerzeile und Torliste.
- **Filter-Wahl**: gewählte Mannschaft oder "Alle", gemerkt auf dem Gerät.
- **Ton-Wahl**: an/aus, gemerkt auf dem Gerät (ersetzt "Ton bei Toren").
- **Hinweis-Quittung**: auf dem Gerät gemerkt, dass der erste Hinweis bestätigt wurde.

## Hilfe *(mandatory)*

Einträge in `src/domain/help-entries.ts`; Bezeichnungen wörtlich wie in der App, nur fiktive Namen. Neu hinzu kommen `alle-tore` und `eltern-filter` für Eltern. Trainer-Einträge mit "Dashboard" (z. B. `spiele-verfolgen`, `andere-spiele`) gleicht Spec 028 an.

| Eintrag | Änderung | Quelle |
|---|---|---|
| `eltern-dashboard` "Wie verfolge ich die Spiele als Elternteil?" (für Eltern) | geändert: beschreibt "Jetzt", "Gleich", "Vorbei", die Tafel (Stand, "Zuletzt", "<Name> tickert · gerade aktualisiert"), "Alle Tore", "Spiel nicht dabei? Selbst tickern", "Nächstes Spiel" und den "Spielplan"; der einmalige Hinweis beim ersten Öffnen mit „OK“; kein "Dashboard", keine Karten zum Aufklappen, keine Leiste; Verweise auf `eltern-tickern`, `alle-tore`, `eltern-filter` | 026 US1, 026 US5, 026 US7 |
| neu `alle-tore` "Wo sehe ich Torschützen und Torverlauf?" (für Eltern, Thema Live-Spieltag) | Auf der Tafel auf „Alle Tore“ tippen (oder auf eine Zeile unter „Vorbei“); die Seite zeigt Tore mit Minute, Torschütze, Vorlage und Stand, die Halbzeit als Trenner; „‹ Spieltag“ führt zurück; Tore kommen von selbst | 026 US2 |
| neu `eltern-filter` "Wie sehe ich nur die Spiele einer Mannschaft?" (für Eltern) | Oben „Alle“, „E1“, „E2“ tippen; das Handy merkt die Wahl; Hinweise bei Toren gelten dann nur für diese Mannschaft; „Spiel nicht dabei? Selbst tickern“ bleibt | 026 US4 |
| `letzte-spiele` "Wo sehe ich frühere Ergebnisse?" | geändert: Es gibt keinen Block „Letzte Spiele“ mehr; „Vorbei“ zeigt die heutigen Spiele und bis zu 10 Zeilen; mit Filter („Vorbei · E2 · letzte 10“) die letzten 10 der Mannschaft; Tippen öffnet „Alle Tore“ | 007 US3, 026 US5 |
| `eltern-tickern` "Wie tickere ich ein Spiel als Elternteil?" | geändert: Beginnt ein Spiel bald und tickert niemand, steht unter der Zeile „Ich tickere dieses Spiel“ (bis 30 Minuten vor Anstoß); fehlt das Spiel, „Spiel nicht dabei? Selbst tickern“ nach „Jetzt“ und „Gleich“; „Weiter tickern“ auf der Tafel des eigenen Spiels; sonst unverändert (Name nur Vorname, „Los geht's“) | 024 US1, 024 US3, 026 US3 |
| `wer-tickert` "Wie sehe ich, ob schon jemand tickert?" | geändert: Auf der Tafel steht „Paul tickert · gerade aktualisiert“ bzw. „Trainer Jonas tickert“, auf deinem Handy „Du tickerst“, nach dem Spiel auf der Spielseite „Getickert von Paul“; „Spiel übernehmen“ steht im Menü „…“ oben rechts auf der Spielseite („Alle Tore“), auch wenn seit 5 Minuten nichts kam | 024 US2, 026 US2 |
| `tor-hinweis` "Merke ich, wenn ein Tor fällt?" | geändert: Oben im Kopf „Ton aus“ bzw. „Ton an“ statt des Schalters „Ton bei Toren“; Tippen spielt den Ton zur Probe; Berührung irgendwo schaltet einen gesperrten Ton frei; Hinweise gelten für die gewählte Mannschaft | 020 US3, 026 US4, 026 US6 |
| `keine-meldung`, `keine-verbindung` | geändert: Wortlaut „vor 2 Min aktualisiert“ und „Seit 7 Min keine Meldung vom Spielfeld“ stehen in der Zeile „<Name> tickert“ der Tafel; „Keine Verbindung“ steht als Zeile unter dem Kopf, sonst keine Statuszeile | 020 US4, 026 US1 |
| `eltern-teilen` "Wie teile ich den Spieltag mit Familie und Freunden?" | geändert: „Teilen“ steht oben im Kopf (Symbol), nicht mehr unten; „Link für Eltern“ statt „Zuschauer-Link“ | 010 US2, 026 US1 |
| `eltern-home` "Wie lege ich den Spieltag auf den Home-Bildschirm?" | geändert: „Link für Eltern“ statt „Zuschauer-Link“, sonst unverändert | 006 US3, 026 US1 |
| `vorlage` | geändert: „im Spieltag für Eltern“ statt „im Dashboard für Eltern“ | 009 US1, 026 US2 |

Kein Eintrag entfällt. Für den einmaligen Hinweis (US7) gibt es keinen eigenen Eintrag; er steht in `eltern-dashboard` (Quelle 026 US7).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-026-01**: Eine Mutter ohne Vorwissen nennt den Stand des laufenden Spiels ihrer Mannschaft ohne einen Tipp (eine Mannschaft) bzw. mit höchstens einem Tipp (Filter, einmalig bei mehreren Mannschaften) und findet die Torschützen mit genau einem Tipp ("Alle Tore").
- **SC-026-02**: Mit den Testdaten aus US1 (E2 läuft, E1 beginnt in 10 Minuten ohne Ticker, "Eltern dürfen tickern" an, Netz da, ein beendetes Spiel) hat der Eltern-Bildschirm genau diese 10 Bedienelemente: Teilen, Hilfe, Ton, Filter "Alle", "E1", "E2", "Alle Tore" (E2), "Ich tickere dieses Spiel" (E1), "Spiel nicht dabei? Selbst tickern", die Zeile unter "Vorbei"; keinen Knopf je Karte, keine Leiste, nichts zum Aufklappen (bisher 8 bis 9 Bedienelemente plus Ticker-Knöpfe je Karte, ohne die Torschützen zu zeigen). Ohne Filter (eine Mannschaft) und ohne Ticker-Regel sind es 6. Der einmalige Hinweis (US7) zählt nicht mit: Er ist ein Blatt über dem Inhalt, das nach "OK" bzw. "Alle Tore" nie wiederkommt; solange er steht, ist "OK" ein zusätzliches Bedienelement (11 bzw. 7). Gezählt wird erst, wenn die Spiele geladen sind.
- **SC-026-03**: Auf dem iPhone SE (375 × 667 pt) sind bei einem laufenden Spiel Überschrift "Gleich" und erste Zeile ohne Scrollen sichtbar, ebenso bei zwei laufenden Spielen (kompakt) die Überschrift "Gleich".
- **SC-026-04**: Bei 200 % Schrift und 320 pt Breite entsteht auf Spieltag und Spielseite kein waagrechtes Scrollen, kein Name bricht mitten im Wort, kein Bedienelement verschwindet.
- **SC-026-05**: Alle Aktionen mit Gewicht sind mindestens 64 pt hoch, Kopf- und Filterknöpfe mindestens 64 × 64 pt; kein Bedienelement liegt in einem anderen (axe ohne Verstöße, hell und dunkel, Kontrastmatrix SC-006).
- **SC-026-06**: Die Tafel erscheint in einem Komponententest in den drei Kontexten (Spieltag normal und kompakt, Rahmen mit Marke "Du tickerst" und Hauptknopf, normale Tafel mit Fuß "Zuschauen") mit unverändertem Layout der übrigen Teile (Grundlage für 027 und 028).
- **SC-026-07**: Eltern-Tickern aus Spec 024 bleibt vollständig erreichbar: Jeder Test aus `eltern-tickern.spec.ts` besteht nach Anpassung der Einstiege, ohne dass ein Test übersprungen oder abgeschwächt wurde.
- **SC-026-08**: Der Netzwerk-Wächter bleibt grün (keine neuen Anfragen), `relay/` und das Nachrichtenformat sind unverändert; das Hauptpaket bleibt unter 60 KB gzip.
- **SC-026-09**: In sichtbaren Texten der Eltern-Ansicht und der Eltern-Hilfe kommt "Dashboard", "Zuschauer-Link" und "Spiele verfolgen" nicht mehr vor (automatische Prüfung der Texte).

## Assumptions

- Eltern öffnen den Link meist im Browser aus WhatsApp, oft ohne Installation (Spec 024); die Seite bleibt eine Seite ohne Konto.
- "Heute", "beendet", "läuft" und die Reihenfolge der Mannschaften bestimmen sich wie in Spec 006 FR-L14, FR-L16 und Spec 015 FR-P12; der Dienst hält je Mannschaft die letzten Spiele vor (Spec 007 FR-N03), woraus "Vorbei" früher Spiele schöpft.
- Der Signalton ist der gewählte aus Spec 008 (Vorgabe Pfiff); Eltern haben keine Einstellungen, es gilt also der Pfiff.
- Spec 025 (Sofort-Fix) ändert das Eltern-Handy im Spiel, nicht den Spieltag; die Wortlaute der Rückfragen ("… tickert bereits") gehören 025 und 027.
- Spec 027 ersetzt Namens- und Bestätigungsblatt, ergänzt "Dein Spiel" über "Jetzt", macht die "Gleich"-Zeile eines freien Spiels zur Spielseite "Noch niemand tickert" und ersetzt "Spiel übernehmen" auf der Spielseite; Spec 028 setzt die Tafel auf den Trainer-Start und in die App-Ansicht. Diese Spec liefert dafür nur den Baustein und die Plätze (Marke, Rahmen, Fuß).
- Die Torliste zeigt nur, was der Dienst schon überträgt; Spielfeld und Anlass je Spiel gibt es nicht (Dienst bleibt unverändert).
- Der Plan entscheidet, ob die Eltern-Ansicht und der eingefrorene App-Bildschirm getrennte Komponenten werden (F1) und wie die Reihenfolge der PRs (F2) umgesetzt wird.
