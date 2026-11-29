# Redesign „Ein Spieltag für alle“: Konzept (Version 3)

**Stand:** 29.11.2026 · **Freigabe:** Atti, 29.11.2026 („Passt, übernimm den angepassten Weg und bau Mockup Version 3“; danach Freigabe der Umsetzung aller Wellen ohne weitere Reviews A/B, siehe `orchestrierung.md`).
**Mockup (klickbar, hell/dunkel, große Schrift):** https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3). Das Mockup gilt als Review B für die Specs 025 bis 028.

Dieses Dokument ist die fachliche Eingabe für die Specs 025 bis 028. Was hier steht, ist entschieden. Lücken füllt der Spec-Schreiber im Sinne des Konzepts und vermerkt sie unter „Festlegungen bei der Spezifikation“.

## Anlass

Hallenturnier (28.11.2026): Eltern, die nur zuschauen wollen, kamen mit dem Dashboard nicht klar (zu viele Knöpfe, unklare Begriffe). Ein Papa wollte tickern, seine Tore kamen bei den anderen nicht an. Trainer erkannten schwer, dass schon ein Spiel läuft, und wie man passiv zuschaut.

## Befunde (Nutzertests 29.11.2026)

Nutzertest der heutigen App mit fünf Personas (Mama, Papa, Trainer, Co-Trainer, Oma mit 200 %): 3 von 5 erreichen ihr Ziel, Usability 23/40. Danach eine Challenge des Konzepts (Version 2); ihre Befunde sind in Version 3 eingearbeitet.

| Prio | Befund | Beleg |
|---|---|---|
| P0 | Start über das App-Symbol, „Neues Spiel“: Tore bleiben nur auf dem Handy, ohne Hinweis. Die iPhone-App vom Home-Bildschirm hat einen eigenen Speicher und kennt den in Safari geöffneten Eltern-Link nicht. | Spec 006 (Befund Gerätetest G-3), nachgestellt in E2E |
| P1 | Ticker-Status „Du tickerst als Paul · live“ bleibt ohne Netz stehen; die anderen sehen einen älteren Stand. | `src/ui/screens/game.tsx` (`parent-as`) |
| P1 | „Gesendet“ heißt nur „vom Dienst gespeichert“. Dashboards verwerfen Eltern-Stände ohne Meldung, wenn „Eltern dürfen tickern“ aus ist. Auf dem Eltern-Handy gibt es dafür schon „Nur noch lokal erfasst“ (Spec 024 US4), aber nur, wenn die Konfiguration dort bekannt und aktuell ist. | `src/platform/live-sender.ts` (publish ok), `src/domain/live-board.ts` (`applySnapshot`, `parentAllowed`) |
| P1 | Trainer-Start zeigt das laufende Spiel als rote Aufgabe „E2 übernehmen“, ohne Namen des Tickernden. | `src/ui/components/start-offers.tsx` |
| P1 | Eltern-Dashboard: 8 bis 9 Bedienelemente, große Ticker-Knöpfe auf jeder Karte, Torschützen erst nach Aufklappen. | `src/ui/screens/live-dashboard.tsx` |
| P2 | Vier Namen für den Spieltag; Kader bereitstellen kostet 5 Tipps; Kader-Knöpfe kleiner als 44 px; bei 200 % brechen Namen mitten im Wort. | Nutzertest |

Was bleiben muss: Ticker-Bildschirm mit zwei großen Tor-Flächen, Schutz vor doppeltem Tickern, Nachsenden nach Netzverlust, „Koppeln und loslegen“ für Co-Trainer, dunkles Theme.

## Entscheidungen (verbindlich)

| Thema | Entscheidung |
|---|---|
| Reihenfolge | Sofort-Fix (025), Welle 1 Eltern (026), Welle 2 Tickern (027), Welle 3 Trainer (028). |
| Trainer-Start | Bleibt wie Spec 018 (E3, feste Knöpfe). Live-Tafel an der Stelle von Wappen und Vereinsname, gleiche Höhe, damit nichts rutscht. „E2 übernehmen“ verschwindet vom Start. |
| Übernehmen | Nur im Spielmenü „…“ der Spielseite, mit Namen des Tickernden und Satz, was er danach sieht. |
| Eltern-Navigation | Keine Reiterleiste. Kopf mit „Ton“ (Symbol mit Wort, kein Glockensymbol), Teilen, Hilfe. |
| Trainer-Navigation | Bleibt „Spiel · Historie · Mehr“. Ein Reiter „Trainer“ ist nicht Teil dieses Programms (erst nach Gerätetest in der Halle). |
| Ticker-Einstieg Eltern | Auf dem Spieltag nur bei Spielen, die laufen oder in den nächsten 30 Minuten beginnen und für die niemand tickert: eigener Knopf (≥ 64 pt) unter der Spielzeile, kein Textlink, nicht in einem anderen Knopf. Im Spiel als Hauptknopf. |
| Spiel fehlt | „Spiel nicht dabei? Selbst tickern“ mit festem Platz nach „Jetzt“ und „Gleich“, für Eltern und Trainer. |
| Tickern-Blatt | Ein Blatt: Vorname (gemerkt, Hinweis „nicht den deines Kindes“), „Kader <Mannschaft> ist da (<Anzahl>)“ ohne Namen, „Los geht’s“, „Abbrechen“. Ersetzt Namensblatt und Bestätigungsblatt. |
| Torschütze | Zwei kurze Schritte: Torschütze (ganzer Kader, Knöpfe ≥ 64 pt, drei Spalten), dann Vorlage. „Weiß nicht“ bzw. „Keine / weiß nicht“ jeweils gleichwertig. Muss auf 375 × 667 pt passen. |
| Ticker-Rückmeldung | Zwei Stufen: „Gesendet“ (Dienst hat gespeichert), dann „Im Spieltag sichtbar“ (eigenes Echo vom Dienst hat denselben Filter passiert wie bei allen Dashboards). Ohne Netz: „Kein Netz. Im Spieltag steht noch <Stand>“ und „<n> Tor(e) wartet“. Wird verworfen: rot „Deine Tore erscheinen nicht im Spieltag. Eltern-Tickern ist für <Mannschaft> aus.“ Nie „bei allen angekommen“. |
| Lokale Spiele | Jedes Spiel, das nicht live gesendet wird, zeigt dauerhaft „Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.“ und „Eltern-Link einfügen“, auch wenn die App keinen Link kennt. Ausnahme: bewusst „Nur auf diesem Handy lassen“ gewählt, dann klein statt als Band. |
| Eltern-Link einfügen im Spiel | Erkennt den Spieltag und schaltet das laufende lokale Spiel live (Stand, Uhr, Tore). Machbarkeit klärt Plan 025; geht es nicht ohne Änderung am Dienst, nur Hinweis und Weg zum Spieltag (kein Dienst-Umbau in diesem Programm). |
| Kader-Freigabe | Ein Schalter je Mannschaft „Eltern dürfen tickern“, schließt den Kader ein (Spec 024 FR-E22), mit Status „Ticker sehen den Kader (12) · vor 2 Min verteilt“. |
| Fehlerkorrektur | Kein „Fehler melden“ (kein Rückkanal). Korrigieren nach dem Schlusspfiff (Spec 017) oder per „Spiel übernehmen“. |
| QR-Code | Ja, in Welle 3 auf „Live für Eltern“. Abhängigkeit nur mit Begründung in `research.md` oder selbst geschrieben; Bundle-Budget beachten. |
| Bedienung | Alle Aktionen ≥ 64 pt, keine verschachtelten Bedienelemente, Tafel bei großer Schrift untereinander (Mannschaft, Stand, Mannschaft), Umbruch nur zwischen Wörtern. |
| Datenschutz | Kadernamen nur beim Tickern; keine Kindernamen in „Getickert von …“-Texten. |
| Begriffe | Für die Sache überall „Spieltag“. „Dashboard“, „Spiele verfolgen“ (als Seitentitel), „Zuschauer-Link“ verschwinden aus sichtbaren Texten, wo die jeweilige Welle die Oberfläche berührt. Navigationseintrag „Live für Eltern“ und „Spiele verfolgen“ (Startknopf) bleiben. |

## Bildschirme je Welle (aus Mockup Version 3)

### 025 Sofort-Fix: stille Tore verhindern
- **f1 Lokales Spiel:** Band unter der Kopfzeile, Tönung `rot-hell`, Rand `rot-text`: Telefon-Symbol, „**Nur auf diesem Handy.** Eltern sehen dieses Spiel nicht.“, Knopf „Eltern-Link einfügen“ (≥ 64 pt). Jedes Tor in der Liste trägt „nur hier“.
- **f2 Eltern-Link einfügen:** Blatt mit Anleitung (WhatsApp: lange drücken, Kopieren, einfügen), Erkennung „Erkannt: <Titel> (<Mannschaften>). Dieses Spiel geht als <Mannschaft> live, mit Stand <x:y> und Uhr. Alle sehen „<Name> tickert“.“, Hauptknopf „Live schalten“, zweiter Knopf „Nur auf diesem Handy lassen“.
- **f3/f4 Ticker-Status:** Statuszeile unter der Kopfzeile mit Symbol und zwei Zeilen: „Gesendet: 1:0 / wird gleich im Spieltag sichtbar“ bzw. „Im Spieltag sichtbar: 1:0 / du tickerst als Paul · eben bestätigt“. Meldeband nach Tor: „Tor Max, 1:0. Im Spieltag sichtbar.“ mit „Rückgängig“ (≥ 64 × 64 pt). Torliste: Zustand je Tor („gesendet“, „sichtbar“, „wartet“, „nicht sichtbar“).
- **f5 Verworfen:** Statuszeile `rot-hell`, „Deine Tore erscheinen nicht im Spieltag. / Eltern-Tickern ist für E1 aus“, Band „Eltern-Tickern für E1 ist aus. Sprich einen Trainer an.“ mit „Zum Spieltag“.
- **f6 Kein Netz:** Statuszeile `rot-hell`, „Kein Netz. Im Spieltag steht noch 0:0. / 1 Tor wartet, geht automatisch raus“.
- Zusätzlich: Rückfrage „übernehmen“ nennt den Namen des Tickernden statt „Das andere Handy“.
- Gilt für Eltern-Handys (Ticker über Eltern-Link) und Trainer-Handys gleichermaßen, soweit sinnvoll (Trainer haben heute „Wartet auf Netz“).

### 026 Welle 1: Eltern-Spieltag zum Lesen
- **Kopf:** Wappen, „Spieltag“, Datum und Anlass („Sa, 07.11. · Hallenturnier“), Knöpfe „Ton aus/an“ (Symbol mit Wort, Probeton beim Einschalten, gemerkt), Teilen, Hilfe. Keine Reiterleiste.
- **Filter:** „Alle · E1 · E2 …“, gemerkt auf dem Gerät.
- **Jetzt:** je laufendem Spiel eine Tafel: „Live“-Marke, Abschnitt und Minute, Mannschaften mit Stand nebeneinander (bei großer Schrift untereinander), „Zuletzt: Tor Max (12'), Vorlage Ben“, „<Name> tickert · gerade aktualisiert“, darunter ein eigener Knopf „Alle Tore“. Ab zwei laufenden Spielen kompakte Tafeln ohne „Zuletzt“.
- **Gleich:** Zeilen mit Uhrzeit, Mannschaft, Gegner, „in 10 Min“; Ticker-Knopf nach der Regel oben.
- **Spiel nicht dabei? Selbst tickern** (fester Platz).
- **Vorbei:** kompakte Zeilen mit Ergebnis; mit Filter je Mannschaft die letzten 10 (Spec 007).
- **Unter der Woche:** „Heute kein Spiel für E2“ und „Nächstes Spiel: Sa, 14.11. · 10:00“, darunter „Vorbei“.
- **Spielseite „Alle Tore“:** Anzeigetafel, Wer-tickert-Zeile, Torliste mit Minute, Torschütze, Vorlage, Stand; Halbzeitstand als Trenner; „‹ Spieltag“.
- **Erstes Öffnen:** einmaliger Hinweis „Hier siehst du alle Spiele von heute, live. Tippe auf „Alle Tore“ für Torschützen.“ mit „OK“.
- Tab-Titel, Ansage für Screenreader und Vibration bei Toren bleiben (Spec 020 US3).

### 027 Welle 2: Tickern
- Spielseite eines freien Spiels: „Noch niemand tickert“ mit einem Satz und Hauptknopf „Ich tickere dieses Spiel“.
- Ein Tickern-Blatt (siehe Entscheidungen).
- Torschütze und Vorlage in zwei Schritten (siehe Entscheidungen).
- Auf dem Spieltag ganz oben „Dein Spiel“: Tafel mit Rahmen `rot-tief`, Marke „Du tickerst“, Hauptknopf „Weiter tickern“.
- „Spiel läuft schon“ (Spec 023) bleibt der Weg bei laufendem Spiel.
- „Zum Spieltag“ wird ein normaler Zurück-Pfeil „‹ Spieltag“.

### 028 Welle 3: Trainer
- Startbildschirm: Bereich von Wappen und Vereinsname (feste Höhe) zeigt bei laufendem Spiel eines anderen Handys die Live-Tafel mit „<Name> tickert“ und Knopf „Zuschauen“; sonst Wappen wie heute. Knöpfe darunter unverändert (Spec 018 E3). Mehrere laufende Spiele: kompakte Tafel mit „2 Spiele laufen“ und Knopf zum Spieltag (Festlegung in der Spec).
- Spielseite für Trainer („Zuschauen“): wie Eltern, plus „…“ mit „Stand als Text teilen“ und „Spiel übernehmen“; Satz „Du schaust zu. Eingreifen nur über „…“.“
- „Spiele verfolgen“ zeigt den Eltern-Spieltag aus 026 in der App (mit Trainer-Leiste).
- „Live für Eltern“: Karte „Eltern einladen“ mit „Link für Eltern teilen“ und „QR-Code für die Halle“; Karte „Eltern dürfen tickern“ mit einem Schalter je Mannschaft und Kader-Status; „Für Trainer“ bleibt eingeklappt.
- Begriffe in Trainer-Texten und Hilfe angleichen.

## Offene Fragen (Vorgaben bis zur Antwort)

1. Turnier: Hat der Papa über den Link oder das App-Symbol getickert, war „Eltern dürfen tickern“ an? Vorgabe: Sofort-Fix deckt beides ab.
2. Stehen Turnierspiele vorher im Spielplan? Vorgabe: „Selbst tickern“ mit festem, sichtbarem Platz.
3. QR-Code: Vorgabe ja (Welle 3).
