# R1 Quer-Review der Specs 025 bis 028: Entscheidungen des Orchestrators (29.11.2026)

Alle Befunde R1-01 bis R1-23 werden behoben. Feste IDs und Wortlaute, damit die vier Specs parallel nachgebessert werden können:

## Festlegungen über Spec-Grenzen
- **Spielmenü „…“ (R1-01):** 026 definiert es als **FR-W34**: Auf der Spielseite eines laufenden Spiels, das ein anderes Handy tickert, hat ein Handy, das für diese Mannschaft tickern darf, oben rechts das Menü „…“ mit „Spiel übernehmen“ (inkl. 5-Minuten-Fall aus 024). Kein Zweitknopf „Spiel übernehmen“ unter der Torliste, kein „Übernehmen“ im Tickern-Blatt. 028 ergänzt im selben Menü „Stand als Text teilen“ (Trainer). 027 verweist nur auf 026 FR-W34. Im Blatt-Fall „<Name> tickert bereits.“ bleiben nur „Zuschauen“, „Abbrechen“ (und ggf. „Trotzdem neues Spiel“). Begründung: Konzept „Übernehmen nur im Spielmenü „…“ der Spielseite“; Eltern dürfen laut 024 übernehmen, also bekommen auch sie das Menü (Präzisierung, kein Konzeptbruch).
- **Rückfragen-Tabelle (R1-03):** 025 **FR-F35** wird eine Tabelle aller Übernehmen-Rückfragen je Kontext (heutige Start-Rückfrage, Spielmenü Eltern, Spielmenü Trainer, Live schalten mit tickerndem Handy), mit Namen und ohne Namen. Rückfall ohne Namen immer „Ein anderes Handy“, nie „Das andere Handy“. Geschlechtsneutral (kein „er/sie“): z. B. „Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr.“ 027 und 028 zitieren die passende Zeile („025 FR-F35, Zeile <Kontext>“).
- **Statuszeile (R1-04):** 025 **FR-F19** ergänzt „bei Standardschrift höchstens 56 pt hoch“. 027 verweist auf 025 FR-F19 (nicht 026).
- **375 × 667 (R1-05):** 027: Tor-Knöpfe bei offenem Feld nebeneinander als eine 64-pt-Leiste; FR-T25 ergänzt „mit Band aus 025 (FR-F27/F30) scrollt das Raster“; Grenze für „ohne Scrollen“ 12 Namen, die der Plan per Prototyp belegt, sonst 9 Namen (Plan entscheidet, Spec nennt beide Werte).
- **64 pt (R1-06):** Alle Bedienelemente ≥ 64 pt (Konzept, design/README.md), auch Kopf- und Filterknöpfe in 026; der Kopf darf zweizeilig werden. 026 Festlegung 5 entsprechend.
- **Tafel-Wortlaute (R1-07):** Es gelten die Wortlaute aus 026 („Seit <n> Min keine Meldung vom Spielfeld“, „Keine Verbindung · Stand von …“). 028 übernimmt sie überall.
- **Sammeltafel (R1-08):** 028 definiert „2 Spiele laufen“ als eigene FR (Inhalt, feste Höhe, große Schrift). 026 FR-W11 nennt für den Trainer-Start nur „normale Tafel; Sammeltafel definiert 028“.
- **Nicht angepfiffen (R1-13):** eine Regel in 026 **FR-W17** (Marke „Beginnt 12:30“, Stand „0:0“ bzw. Darstellung festlegen); 027 verweist darauf.
- **Planspiel-Zeile (R1-10):** 027 FR-T06 ergänzt „Die Gleich-Zeile selbst bleibt ohne Ziel“; 026 US2-S9 streicht den Klammerzusatz; 027 nennt Nachträge zu 026 FR-W21, US3-S8/S10, FR-W23.
- **Trainer und Ticker-Knopf (R1-02):** 027 streicht US6-S1 und den Ticker-Knopf aus FR-T42. 028: freie Spielseite auf Trainer-Handys ohne Hauptknopf „Ich tickere dieses Spiel“ (Trainer starten über „Neues Spiel“).
- **Auslieferbarkeit (R1-11):** Jede Spec nennt je User Story ihre Abhängigkeiten. PR-Schnitt: 028 US1+US2 als ein PR nach 026 US1 bis US3; 027 US1+US2 als ein PR; 025-Szenarien, die US5 brauchen, mit „(ab US5)“ kennzeichnen. 028-Annahme „Spielseite aus 026 US1“ → „026 US2“.
- **Hilfe (R1-09, R1-12):** 026 Eintrag `eltern-dashboard` bekommt Quelle „026 US7“. Keine absoluten Eintragszahlen, nur relative Angaben; einheitlich „Link für Eltern“.
- **Wortlaut je Auslieferungsstand (R1-19):** wo eine Spec einen Wortlaut einer anderen voraussetzt, „vor 026: …, ab 026: …“ angeben.
- **Namen (R1-21):** kein „Atti“ als Trainer in Szenarien; Trainername „Jonas“ (statt „Tom“, um Verwechslung mit dem Torschützen Tom zu vermeiden).
- **Szenario-IDs (R1-23):** einheitlich inline fett am Anfang: „**US1-S1** Given …“ in allen vier Specs.
