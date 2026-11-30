# Feature Specification: Stille Tore verhindern (Sofort-Fix)

**Feature Branch**: `025-stille-tore` (Arbeitszweig `claude/charming-hawking-5v3kr9`)

**Created**: 2026-11-29

**Status**: Review A und B durch Freigabe des Programms erlassen (29.11.2026, `docs/redesign-spieltag/orchestrierung.md`). Mockup: https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3, Reiter „Sofort-Fix“, Bildschirme f1 bis f6)

**Input**: `docs/redesign-spieltag/konzept.md` (Version 3), Abschnitt „025 Sofort-Fix: stille Tore verhindern“, die Entscheidungen „Ticker-Rückmeldung“, „Lokale Spiele“ und „Eltern-Link einfügen im Spiel“ sowie die Befunde P0 und P1. Anlass: Hallenturnier am 28.11.2026, ein Papa tickerte, seine Tore kamen bei den anderen nicht an, und niemand hat es gemerkt.

## Ausgangslage

Gesichtet am 29.11.2026 in Specs und Code:

- **P0, lokales Spiel ohne Hinweis**: Wer den Torticker über das Home-Bildschirm-Symbol startet und „Neues Spiel“ wählt, erfasst Tore nur auf dem Handy. Die iPhone-App vom Home-Bildschirm hat einen eigenen Speicher und kennt den in Safari geöffneten Link nicht (Spec 006, Befund Gerätetest G-3). Der Spielbildschirm sieht aus wie beim Live-Tickern; ohne Kopplung zeigt `LivePill` nichts (`src/ui/components/live-pill.tsx`, `useLiveStatus` liefert `null`).
- **P1, Status bleibt stehen**: Auf dem Eltern-Handy steht „Du tickerst als Paul · live“ (`parent-as`, `src/ui/screens/game.tsx`), egal was passiert; ohne Netz ändert sich nichts. Das Kennzeichen `LivePill` der Trainer-Handys kennt „Live“, „Wartet auf Netz“ (nach 30 Sekunden ohne Bestätigung, `WAIT_AFTER_MS`), „Nicht live“ und „Übergeben“, hängt aber nur an der Bestätigung durch den Dienst.
- **P1, „Gesendet“ ist nicht „angekommen“**: `LiveSender` meldet „on“, sobald der Dienst die Meldung gespeichert hat (`src/platform/live-sender.ts`). Jedes Dashboard verwirft Stände von Eltern-Handys für Mannschaften, bei denen „Eltern dürfen tickern“ aus ist, ohne Meldung (`applySnapshot` mit `parentAllowed`, `src/domain/live-board.ts`). Trainer-Handys sind davon nicht betroffen: der Filter gilt nur für Meldungen mit Eltern-Zertifikat. Auf dem Eltern-Handy gibt es für „aus“ den Hinweis „Nur noch lokal erfasst“ (Spec 024 US4-S3), aber nur, wenn das Handy die neue Konfiguration schon kennt.
- **Der Spielbildschirm hört selbst mit**: Solange ein nicht beendetes Spiel offen ist, baut `watchGame` (`src/platform/live-watch.ts`) denselben Stand auf wie jedes Dashboard, inklusive Konfiguration. Das eigene Echo vom Dienst ist damit auswertbar, ohne dass der Dienst sich ändert (Machbarkeit bestätigt der Plan, siehe Annahmen).
- **Übernehmen ohne Namen**: Mehrere Rückfragen sagen „Das andere Handy“: Startbildschirm „E2 übernehmen“ (`src/ui/components/start-offers.tsx`, Spec 018 US2-S2), „Neues Spiel“ (`src/ui/screens/new-game.tsx`, Spec 006 US6-S1), Vormerkung im Spielplan (`src/ui/screens/spielplan.tsx`, Spec 015 US6-S3) und der Hinweis auf dem abgelösten Handy (`src/ui/screens/game.tsx`, Spec 006 US6-S3). Der Name des Tickernden steht im Stand (`tickerLine` in `src/domain/live-parent.ts`).
- **Zuordnung zur Mannschaft**: Der Sender ordnet ein Spiel über den normalisierten Namen der eigenen Mannschaft einer Mannschaft des Spieltags zu (`liveTeamFor`, `src/domain/live-spieltag.ts`). Ein lokal angelegtes Spiel heißt oft nur „Feuerbach“.
- **Eltern-Handy**: Wer über den Link tickert, sendet mit dem Eltern-Paket (Spec 024, `src/platform/parent-ticker.ts`); `Settings.liveTicker` hält die dafür nötigen Daten. Ein Handy mit Trainer-Kopplung tickert immer als Trainer (Spec 024, Edge Case).

## Festlegungen bei der Spezifikation

Review A und B sind erlassen; diese Lücken sind im Sinne des Konzepts gefüllt (kein `/speckit-clarify`, keine Rückfrage an Atti).

| # | Festlegung | Begründung |
|---|---|---|
| F1 | „Gesendet“ heißt: der Dienst hat die Meldung gespeichert. „Im Spieltag sichtbar“ heißt: der Spieltag auf diesem Handy, aufgebaut mit denselben Regeln wie bei jedem Dashboard, enthält den Stand. Beides ist nur eine Aussage über dieses Handy und den Dienst, nie über „alle“. | Konzept „Ticker-Rückmeldung“: nie „bei allen angekommen“. Andere Handys können ältere Konfiguration oder kein Netz haben. |
| F2 | Vor der Bestätigung des Dienstes zeigt die Statuszeile „Wird gesendet: <Stand>“ (neutral, kurz). | „Gesendet“ vor der Bestätigung wäre unehrlich; der Zustand dauert normalerweise nur Sekunden. |
| F3 | Zeitgrenzen: 30 Sekunden ohne Bestätigung des Dienstes bei vorhandenem Netz gelten als „Senden klappt gerade nicht“ (wie `WAIT_AFTER_MS`, Spec 006 FR-L08); 20 Sekunden ohne eigenes Echo trotz Bestätigung ergänzen „noch nicht im Spieltag bestätigt“; „eben bestätigt“ gilt 60 Sekunden. | Klare, testbare Schwellen; der Plan darf sie begründet anpassen, der Wortlaut bleibt. |
| F4 | Die Marke „sichtbar“ trägt nur das jüngste Tor; ältere Tore tragen nur Marken, die eine Abweichung melden („gesendet“, „wartet“, „nicht sichtbar“, „nur hier“). | Der Stand enthält alle früheren Tore; zwölf gleiche Marken wären Lärm, die Torliste bleibt ruhig. |
| F5 | „nicht sichtbar“ gilt, wenn „Eltern dürfen tickern“ für die Mannschaft aus ist (alle Tore, die nicht im Spieltag stehen); „nur hier“ gilt, wenn das Spiel lokal ist. Die Ursache ist der Unterschied. | Zwei verschiedene Ursachen, zwei verschiedene Handlungen (Trainer ansprechen, Link einfügen). |
| F6 | Auf Trainer-Handys ersetzt die Statuszeile das Kennzeichen „Live“ / „Wartet auf Netz“ in der Kopfzeile. Der Tipp auf das Kennzeichen als Weg zum Spieltag (Spec 006 FR-L08, FR-L17) entfällt hier; der Weg vom Trainer-Spielbildschirm zum Spieltag führt über den Start „Spiele verfolgen“ (daneben „Mehr“ → „Live für Eltern“). | Eine Quelle der Wahrheit statt zwei Anzeigen, die sich widersprechen können; Platz auf dem iPhone SE. Der Weg vom Trainer-Spielbildschirm zum Spieltag führt über den Start „Spiele verfolgen“. |
| F7 | „Lokales Spiel“ ist jedes nicht beendete Spiel, das dieses Handy nicht an den Dienst sendet, auch wenn die App keinen Link kennt. Ausgenommen: ein Spiel, das ein anderes Handy übernommen hat (dort gilt der Hinweis „… tickert jetzt …“ aus Spec 024 FR-E12), und auf einem Eltern-Handy ein Spiel, für dessen Mannschaft die Trainer „Eltern dürfen tickern“ ausgeschaltet haben (dort gilt „verworfen“, US4). Trainer-Spiele mit „Nicht live senden“ sind lokal und bewusst lokal (kleine Kennzeichnung, F8). Das Band endet mit dem Schlusspfiff (bei Elfmeterschießen mit dessen Ende). | Nach dem Schlusspfiff kann nichts mehr live gehen (Spec 020, Edge Case „Beendetes Spiel“); ein Band ohne Handlung wäre Rauschen. |
| F8 | „Nur auf diesem Handy lassen“ gilt pro Spiel, nicht pro Handy und nicht dauerhaft. Es bleibt gespeichert, bis das Spiel endet, und lässt sich im Spielmenü zurücknehmen. Das nächste Spiel zeigt wieder das Band. | Der Fehler kann am nächsten Spieltag wieder passieren (P1); die Wahl kostet zwei Tipps, ein vergessenes Handy-weit „Aus“ würde den Schutz abschalten. Als bewusste Wahl gilt auch, was es schon gibt: „Nicht live senden“ (Spec 006 FR-L09) und „Live aufs Dashboard“ aus beim Anlegen (Spec 020 US6). |
| F9 | Band-Knopf je Handy-Art: ohne Kopplung „Eltern-Link einfügen“; auf einem mit einem Spieltag gekoppelten Trainer-Handy, dessen Mannschaft nicht dazugehört, „Live-Link für Eltern“ (der bestehende Weg „Teilen“ → „Live-Link für Eltern“ fügt die Mannschaft hinzu, Spec 020 FR-E05, FR-E60). | Auf einem gekoppelten Trainer-Handy ist ein eingefügter Eltern-Link der falsche Weg (ein Handy hat höchstens einen Spieltag). Der bestehende Weg wird wiederverwendet, kein neuer Ablauf. |
| F10 | Zuordnung zur Mannschaft: automatisch nur bei Namenstreffer (normalisiert, auch Kurzform wie „E1“); sonst Auswahl aus den Mannschaften des Spieltags mit „Eltern dürfen tickern“ an, ohne Vorauswahl. Auch ein Spieltag mit nur einer Mannschaft wird nicht automatisch zugeordnet. | Ein Link eines anderen Vereins ist technisch ein gültiger Link; ohne Namenstreffer darf die App nicht raten. |
| F11 | „Live schalten“ setzt die Mannschaft des Spiels auf die gewählte Mannschaft des Spieltags (der Sender ordnet über den Namen zu) und lässt Stand, Uhr, Tore und Torschützen unverändert. Auf dem Handy bleibt genau ein Spiel. Die Mechanik (dasselbe Spiel weitersenden oder daraus ein Eltern-Spiel anlegen wie bei „Spiel übernehmen“) wählt der Plan. | Spec beschreibt das Ergebnis, nicht die Technik; Datenverlust (zwei Spiele, verlorene Tore) ist ausgeschlossen. |
| F12 | Tickert für die gewählte Mannschaft schon jemand, fragt das Blatt mit Namen und bietet „Zuschauen“, „Trotzdem live schalten“ und „Nur auf diesem Handy lassen“. „Übernehmen“ gibt es hier nicht. | Übernehmen würde das eigene Spiel verwerfen oder verdoppeln; das bleibt „Spiel übernehmen“ am Spieltag bzw. im Spielmenü (028). Drei Knöpfe passen auf das iPhone SE. |
| F13 | Fehlt der Ticker-Name (Eltern, Spec 024 FR-E09), fragt das Blatt „Eltern-Link einfügen“ ihn selbst ab (Feld „Vorname“, 2 bis 20 Zeichen, Hinweis „nicht den deines Kindes“). 027 vereinheitlicht das später im Tickern-Blatt. | Ohne Namen kann niemand „<Name> tickert“ sehen (Konzept f2). |
| F14 | Rückfall-Wortlaut, wenn der Stand keinen Tickernden nennt (ältere App-Version): „Ein anderes Handy“. Trainer ohne hinterlegten Namen heißen „Trainer“ (Spec 024 FR-E06). | `tickerLine` liefert dann `null`; der Dashboard-Sheet sagt dort schon „Ein anderes Handy“. |
| F15 | Nach dem Schlusspfiff läuft die Prüfung weiter, bis der Endstand „sichtbar“ ist (oder „verworfen“, Netz fehlt), solange der Spielbildschirm offen ist. | Heute hört der Spielbildschirm nach dem Schlusspfiff auf zu lauschen; ausgerechnet der Endstand bliebe unbestätigt. |
| F16 | Wiederholungen ohne neuen Inhalt (Herzschlag, erneutes Senden beim Zurückkehren in die App) ändern Statuszeile und Marken nicht. | Sonst flackert die Anzeige alle drei Minuten. |
| F17 | Das Meldeband nach einem Tor lautet „Tor <Torschütze oder Mannschaft>, <Stand>. <Satz>“ und ersetzt „Tor … erfasst“ mit Minute (Spec 019); die Minute steht in der Torliste. | Konzept f4 und Mockup. |
| F18 | Der Text „Die Trainer haben das Tickern für Eltern ausgeschaltet. Hier wird nur noch lokal erfasst.“ (Spec 024 US4-S3) wird durch das Band aus f5 ersetzt; die Information „es wird lokal weiter erfasst“ steht in der Hilfe. | Eine Meldung, ein Wortlaut; Mockup f5. |
| F20 | Design-Check PR #108: Bis US5 zeigt das Band den Zweitknopf „Was kann ich tun?“ (mindestens 64 pt, neben dem Text; bei großer Schrift darunter über die volle Breite), der den Hilfe-Eintrag „Warum steht „Nur auf diesem Handy“ in meinem Spiel?“ öffnet, damit das Band einen Ausweg hat. US5 ersetzt ihn an derselben Stelle durch „Eltern-Link einfügen“ bzw. „Live-Link für Eltern“. Das Band bleibt bei Standardschrift höchstens 88 px hoch (R-08): in eigener Zeile über die volle Breite wären es 128 px, und die bestehenden Layout-Tests auf 375 × 667 (nav, 021 US2) schlügen fehl. | P1 des Design-Checks: eine Warnung ohne Ausweg. Entscheidung des Orchestrators. |
| F21 | Auf Bildschirmen bis 430 pt Breite zeigt die Marke „nur hier“ nur das Telefon-Symbol; das Wort bleibt im zugänglichen Namen („nur auf diesem Handy“) und ab 431 pt auch sichtbar. Das Band („Nur auf diesem Handy.“) und das Meldeband tragen das Wort weiter ausgeschrieben. | CI vom 29.11.2026: Auf dem iPhone SE nahm das Wort in der Torzeile Platz weg, „Moritz (Vorlage: Anton)“ (009 SC-V05) wurde gekürzt. Torschütze und Vorlage gehen vor; das Symbol allein genügt neben Band und Meldeband. |
| F23 | Statuszeile bei Standardschrift höchstens 64 pt hoch (FR-F19, vorher 56 pt); Zeile 1 in 16 px fett, Zeile 2 in 16 px in `ink` (Typo-Skala `t-text`). Bei geringer Höhe einzeilig (FR-F27). | Entscheidung Atti 30.11.2026, Lesbarkeit am Spielfeldrand. |
| F22 | Nachtrag PR 2 (Review #113): Wortlaute, die das Statusmodell offen ließ: Meldeband-Satz bei Rang 4 „Senden klappt gerade nicht.“, bei Rang 1 „Nur auf diesem Handy.“; Rang 4 ohne gespeicherten Stand „… Dieses Spiel ist noch nicht im Spieltag“; Rang 7 ohne Namen „du tickerst“; vorgelesene Marken „wartet, noch nicht gesendet“, „gesendet“, „im Spieltag sichtbar“, „nicht im Spieltag sichtbar“, „nur auf diesem Handy“; Ladehinweis „Elfmeterschießen wird geladen …“ (nachgeladener Teil, R-09), nach einem Fehlschlag mit „Neu laden“ (neuer Versuch unter neuer Adresse, research.md R-13). Mit Netz und noch unbekannter Konfiguration (R-04a) gilt kein „Kein Netz“, sondern Rang 5 bzw. 4 oder 6. Nach dem Schlusspfiff zeigt ein Spiel, dessen Änderung der Sender nicht mehr hinausschickt (Spec 017 FR-C06), keine Statuszeile; die Verbindung endet dann. | Ehrlich bleiben ohne Endlos-„Wird gesendet“; Spec bleibt führend. |
| F19 | Für das Echo gilt: kann der Plan die Prüfung ohne Dienständerung nicht belegen, gilt FR-F25 (nur „Gesendet“, nie „sichtbar“). Kann der Plan „Live schalten“ eines laufenden lokalen Spiels ohne Dienständerung nicht belegen, gilt FR-F17. Dienst und Nachrichtenformat bleiben in beiden Fällen unverändert. | Konzept: kein Dienst-Umbau in diesem Programm. |

**Nachträge in älteren Specs** (Aufgabe der Umsetzung, die Specs bleiben sonst unverändert): 006 FR-L08 und FR-L17 (Kennzeichen), 006 US6-S1 und US6-S3 (Wortlaut ohne „anderes Handy“), 015 US6-S3 (Rückfall-Wortlaut), 018 US2-S2 (Satz in der Rückfrage), 019 (Text des Meldebands), 024 US4-S3 (Hinweis, siehe F18), 024 US2-S3 (Rückfall-Wortlaut).

## Statusmodell

Dieses Modell ist verbindlich; die User Stories und FRs verweisen darauf. Es beschreibt, was die Nutzer sehen, nicht wie es berechnet wird.

### Begriffe

- **Stand**: der Spielstand in Anzeigereihenfolge Heim:Gast („1:0“), wie ihn der Spielbildschirm zeigt.
- **Tor wartet**: erfasst, vom Dienst noch nicht gespeichert.
- **n**: Anzahl der Tore (beider Mannschaften) im Stand dieses Handys, die der zuletzt vom Dienst gespeicherte Stand noch nicht enthält.
- **S**: der Stand, den der Dienst zuletzt gespeichert hat („Im Spieltag steht noch S“). Gibt es noch keinen, ist das Spiel „noch nicht im Spieltag“.
- **Konfiguration bekannt**: dieses Handy hat in der laufenden Sitzung die Konfiguration des Spieltags vom Dienst erhalten (Mannschaften, „Eltern dürfen tickern“). Ohne Netz seit dem Start ist sie **unbekannt**; eine gemerkte ältere Konfiguration gilt nicht als bekannt.
- **Handy-Arten**: **Eltern-Handy** (tickert über den Link für Eltern, Spec 024), **Trainer-Handy** (gekoppelt, sendet für Mannschaften des Spieltags), **Handy ohne Kopplung** (kein Spieltag, auch Home-Bildschirm-App ohne Link).

### Zustand je Tor

| Marke (Symbol und Wort) | Bedeutung | Gilt für |
|---|---|---|
| „wartet“ | Dienst hat das Tor noch nicht gespeichert; es geht automatisch raus, sobald das möglich ist. | Eltern, Trainer |
| „gesendet“ | Dienst hat gespeichert; das eigene Echo ist noch nicht gesehen oder die Konfiguration noch nicht bekannt. | Eltern, Trainer |
| „sichtbar“ | Der Spieltag auf diesem Handy enthält das Tor: Echo gesehen, Filter („Eltern dürfen tickern“) bestanden, Konfiguration bekannt. | Eltern, Trainer |
| „nicht sichtbar“ | „Eltern dürfen tickern“ ist für die Mannschaft aus (Konfiguration bekannt); das Tor steht nicht im Spieltag und kommt auch nicht mehr hinein. | nur Eltern |
| „nur hier“ | Das Spiel ist lokal: das Tor ging nie an den Dienst und geht nicht (mehr) hin. | alle |

Zurückgenommene oder entfernte Tore tragen keine Marke. Nach F4 trägt „sichtbar“ nur das jüngste Tor.

### Ticker-Status (Statuszeile)

Die Statuszeile steht unter der Kopfzeile des Spielbildschirms, mit Symbol und zwei Zeilen. Es gilt die erste zutreffende Zeile von oben:

| Rang | Zustand | Bedingung | Zeile 1 | Zeile 2 | Tönung |
|---|---|---|---|---|---|
| 1 | abgelöst | Ein anderes Handy hat das Spiel übernommen. | „Nur noch lokal erfasst“ | „<Wer> tickert jetzt <Mannschaft>“ | `rot-hell` |
| 2 | verworfen | Eltern-Handy, Konfiguration bekannt, „Eltern dürfen tickern“ für die Mannschaft aus. | „Deine Tore erscheinen nicht im Spieltag.“ | „Eltern-Tickern ist für <Mannschaft> aus“ | `rot-hell` |
| 3 | kein Netz | Das Handy meldet kein Netz und mindestens eine Änderung ist nicht gespeichert (oder das Spiel war nie im Spieltag). | „Kein Netz. Im Spieltag steht noch <S>“ bzw. „Kein Netz. Dieses Spiel ist noch nicht im Spieltag“ | „<n> Tor wartet, geht automatisch raus“ bzw. „<n> Tore warten, gehen automatisch raus“; bei n = 0: „Änderungen warten, gehen automatisch raus“ | `rot-hell` |
| 4 | Dienst antwortet nicht | Netz vorhanden, aber seit 30 Sekunden keine Bestätigung (auch, wenn der Sender die Änderung nicht einreiht). | „Senden klappt gerade nicht. Im Spieltag steht noch <S>“ bzw. „Senden klappt gerade nicht. Dieses Spiel ist noch nicht im Spieltag“ | wie Rang 3 | `rot-hell` |
| 5 | wird gesendet | Änderung ist erfasst, die Bestätigung steht aus (weniger als 30 Sekunden). | „Wird gesendet: <Stand>“ | „noch nicht im Spieltag“ | neutral |
| 6 | gesendet | Dienst hat den neuesten Stand gespeichert, Echo fehlt oder Konfiguration unbekannt. | „Gesendet: <Stand>“ | „wird gleich im Spieltag sichtbar“, nach 20 Sekunden „noch nicht im Spieltag bestätigt“ | neutral |
| 7 | sichtbar | Der Spieltag auf diesem Handy enthält den neuesten Stand. | „Im Spieltag sichtbar: <Stand>“ | Eltern: „du tickerst als Paul · eben bestätigt“ (60 Sekunden, danach ohne „· eben bestätigt“; ohne gespeicherten Namen „du tickerst“); Trainer: „du tickerst als Trainer Jonas“ bzw. „du tickerst als Trainer“ | neutral |

Lokale Spiele haben keine Statuszeile; sie tragen das Band oder die kleine Kennzeichnung (US1). `<Wer>` folgt FR-F34.

### Übergänge

| Ereignis | Wirkung |
|---|---|
| Tor oder andere Änderung erfasst | Neuer Stand; Tor „wartet“; Rang 5 (bei Netz) bzw. Rang 3 (kein Netz). |
| Dienst bestätigt | Tore „gesendet“; Rang 6. |
| Echo gesehen, Konfiguration bekannt, erlaubt | Jüngstes Tor „sichtbar“, ältere Marken verschwinden; Rang 7. |
| Echo gesehen, Konfiguration noch unbekannt | bleibt Rang 6. |
| 20 Sekunden ohne Echo trotz Bestätigung | Rang 6, Zeile 2 „noch nicht im Spieltag bestätigt“; wechselt zu Rang 7, sobald das Echo kommt. |
| Netz weg (Handy meldet es) | Rang 3, sofort; wartende Tore „wartet“. |
| 30 Sekunden ohne Bestätigung bei Netz | Rang 4. |
| Netz oder Dienst zurück | automatisches Nachsenden; der neueste Stand geht einmal raus (nichts doppelt); Rang 5, 6, 7 nacheinander. |
| „Rückgängig“ (Tor) | Stand ohne das Tor, neuer Stand durchläuft die Stufen; n sinkt. Ist nichts mehr unbestätigt, gilt wieder der Rang des bestätigten Stands. |
| „Eltern dürfen tickern“ für die Mannschaft wird ausgeschaltet (Konfiguration kommt an) | Eltern-Handy: Rang 2; das Handy sendet nicht mehr; alle Tore, die nicht im Spieltag stehen, „nicht sichtbar“. Trainer-Handy: keine Wirkung. |
| „Eltern dürfen tickern“ wieder eingeschaltet | Die Anzeige folgt der Wirklichkeit: sendet das Spiel nicht von selbst weiter, ist es lokal (Band, US1); sendet es, gelten die Ränge 3 bis 7. |
| Ein anderes Handy übernimmt | Rang 1; Tore, die nie gesendet wurden, „nur hier“. |
| Schlusspfiff | Endstand durchläuft Rang 5 bis 7 (F15); Zeile 1 nennt weiter den Stand. |
| App wird geschlossen und wieder geöffnet | Die Zeile entsteht neu aus dem, was bestätigt ist; wartende Tore erscheinen sofort wieder als „wartet“. |
| App im Hintergrund oder Handy gesperrt | Senden pausiert, Tore bleiben „wartet“; nach der Rückkehr geht es automatisch weiter (Rang 5 bis 7). |
| Herzschlag, Wiederholung ohne neuen Inhalt | keine Änderung (F16). |

### Handy-Arten und mögliche Zustände

| Zustand | Eltern-Handy | Trainer-Handy | Handy ohne Kopplung |
|---|---|---|---|
| lokal (Band bzw. kleine Kennzeichnung) | ja, bis „Live schalten“ (z. B. nach „aus“, wieder „an“) | ja (Mannschaft nicht im Spieltag, „Nicht live senden“) | immer |
| abgelöst | ja | ja | nein |
| verworfen | ja | nie (Trainer-Tore werden nicht wegen „Eltern dürfen tickern“ verworfen) | nein |
| kein Netz, Dienst antwortet nicht, wird gesendet, gesendet, sichtbar | ja | ja (ersetzt „Wartet auf Netz“) | nein |

## User Scenarios & Testing *(mandatory)*

Alle Namen sind fiktiv (Paul, Max, Ben, Leo). Schreibweise der Stände wie in der App („1:0“).

### User Story 1 - Ein lokales Spiel sagt es laut (Priority: P1)

Paul hat den Torticker über das Home-Bildschirm-Symbol geöffnet, „Neues Spiel“ gewählt und tickert E1 gegen FV Zuffenhausen. Die App kennt keinen Link. Direkt unter der Kopfzeile steht ein auffälliges Band: „Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.“ Jedes Tor trägt „nur hier“. Paul merkt es beim ersten Blick, nicht erst nach dem Spiel.

**Why this priority**: Das ist der P0-Befund vom Turnier. Ohne diese Story kann der Fehler am nächsten Spieltag wieder passieren, und niemand sieht es.

**Abhängig von**: keine; der Knopf „Eltern-Link einfügen“ im Band und die Szenarien mit „(ab US5)“ brauchen US5 (bis dahin zeigte das Band den Zweitknopf „Was kann ich tun?“, F20).

**Independent Test**: Frisch installierte App ohne Kopplung und ohne Link: „Neues Spiel“ (Gegner FV Zuffenhausen), „Weiter zum Anpfiff“, „Anpfiff“, ein Tor. Band, „nur hier“ an Tor und Meldeband sind sichtbar; „Nur auf diesem Handy lassen“ (Blatt aus US5) ersetzt das Band durch die kleine Kennzeichnung. Der Knopf „Eltern-Link einfügen“ im Band und sein Blatt gehören zu US5; bis dahin zeigt das Band nur den Satz, die kleine Kennzeichnung ist dann nur über „Nicht live senden“ prüfbar.

**Acceptance Scenarios**:

- **US1-S1** **Given** ein Handy ohne Kopplung und ohne Link für Eltern, ein angelegtes Spiel vor dem Anpfiff, **When** der Spielbildschirm öffnet, **Then** steht direkt unter der Kopfzeile ein Band mit Telefon-Symbol, dem Text „Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.“ („Nur auf diesem Handy.“ fett) und dem Knopf „Eltern-Link einfügen“ (mindestens 64 pt hoch; bis US5 stand dort der Zweitknopf „Was kann ich tun?“, F20) neben dem Text (bei großer Schrift darunter über die volle Breite); Fläche `rot-hell`, Rand `rot-text`.
- **US1-S2** **Given** Szenario 1, **When** das Spiel angepfiffen, angehalten, in die Pause, in die Verlängerung oder ins Elfmeterschießen geführt wird, **Then** bleibt das Band in jedem dieser Zustände stehen; es gibt kein Schließen, kein Wegwischen und keine Bestätigungsfrage.
- **US1-S3** **Given** Szenario 1, **When** die App beendet und neu geöffnet wird, **Then** steht das Band wieder da (es hängt am Zustand des Spiels, nicht an einer Anzeigedauer).
- **US1-S4** **Given** ein erstes Tor für Feuerbach, **Then** trägt es in der Torliste die Marke „nur hier“ (Telefon-Symbol und Wort) und das Meldeband lautet „Tor Feuerbach, 1:0. Nur auf diesem Handy.“ mit „Rückgängig“ (mindestens 64 × 64 pt).
- **US1-S5** **Given** der Schlusspfiff (bei Elfmeterschießen dessen Ende), **Then** entfällt das Band; „Ergebnis teilen“, „Spieldetails“ und „Nächstes Spiel“ bleiben wie in Spec 021.
- **US1-S6** **Given** ein Trainer-Handy, das mit dem Spieltag „Unser Spieltag“ (E1, E2) gekoppelt ist, und ein Spiel der E3, **Then** zeigt der Spielbildschirm dasselbe Band; der Knopf heißt „Live-Link für Eltern“ und öffnet den bestehenden Weg (Spec 020 FR-E60), der die Mannschaft hinzufügt.
- **US1-S7** **Given** ein Trainer-Handy, dessen Spiel auf „Nicht live senden“ steht (oder bei dem „Live aufs Dashboard“ beim Anlegen aus war), **Then** steht statt des Bands die kleine Kennzeichnung aus Szenario 9 und die Tore tragen kein „nur hier“; „Live senden“ im Spielmenü gilt wie bisher (Spec 006 FR-L09).
- **US1-S8** **Given** ein Handy, das während eines laufenden lokalen Spiels gekoppelt wird (Spec 020 FR-E09), **Then** verschwindet das Band, sobald das Spiel gesendet wird; die Statuszeile (US2) übernimmt.
- **US1-S9** (ab US5) **Given** Szenario 1 und im Blatt „Eltern-Link einfügen“ „Nur auf diesem Handy lassen“ gewählt, **Then** steht an Stelle des Bands eine kleine Kennzeichnung (Telefon-Symbol und „Nur auf diesem Handy“, ohne Knopf, ohne Rand, in `ink-muted`), die Tore tragen kein „nur hier“ und das Meldeband lautet „Tor Feuerbach, 1:0.“.
- **US1-S10** (ab US5) **Given** Szenario 9, **When** das Spielmenü „…“ geöffnet wird, **Then** steht dort „Eltern-Link einfügen“ (öffnet das Blatt aus US5); wird dort „Live schalten“ gewählt, entfällt die Kennzeichnung (US5-S6). „Schließen“ bleibt im Menü auf dem iPhone SE ohne Scrollen sichtbar (Spec 020 FR-E61).
- **US1-S11** (ab US5) **Given** Szenario 9 und das nächste Spiel auf demselben Handy, **Then** zeigt das neue Spiel wieder das Band (die Wahl galt nur für das vorige Spiel).
- **US1-S12** **Given** ein Eltern-Handy, dessen Spiel ein anderes Handy übernommen hat (Spec 024 US2-S5), **Then** zeigt es kein Band „Nur auf diesem Handy …“ (Eltern sehen das Spiel, ein anderes Handy sendet), sondern die Statuszeile „Nur noch lokal erfasst“ (Rang 1).
- **US1-S13** **Given** iPhone SE (375 × 667 pt) mit Band, **Then** sind beide Tor-Flächen, Spielstand und Uhr ohne Scrollen sichtbar, die Tor-Flächen mindestens 64 pt hoch; bei 200 % Schrift stehen Text und Knopf des Bands untereinander, der Umbruch liegt zwischen Wörtern, und nur die Mitte (Torliste) scrollt.
- **US1-S14** **Given** Hell und Dunkel, **Then** erfüllt das Band die Kontrastmatrix (SC-006 der Gestaltung) und axe meldet keine Verstöße; Band und Marken sind mit Symbol und Wort lesbar, nicht allein durch Farbe.
- **US1-S15** **Given** ein Screenreader, **Then** steht der Satz des Bands in der Lesereihenfolge vor dem Spielstand, und „nur hier“ wird als „nur auf diesem Handy“ ausgesprochen.

---

### User Story 2 - Ehrlicher Status in zwei Stufen (Priority: P1)

Paul tickert über den Link für Eltern. Statt „Du tickerst als Paul · live“ steht unter der Kopfzeile, was wirklich ist: erst „Gesendet: 1:0“, dann „Im Spieltag sichtbar: 1:0“. Nach dem Tor erscheint kurz „Tor Max, 1:0. Im Spieltag sichtbar.“ mit „Rückgängig“. Trainer-Handys bekommen dieselbe Anzeige.

**Why this priority**: P1-Befund: „live“ blieb stehen, auch wenn nichts ankam. Die Anzeige ist die Voraussetzung dafür, dass jemand Probleme überhaupt bemerkt.

**Abhängig von**: keine.

**Independent Test**: Eltern-Handy P tickert E1 (Eltern-Tickern an, Netz da), zweites Handy Z zeigt den Spieltag. P tippt ein Tor; die Statuszeile durchläuft „Wird gesendet“, „Gesendet“, „Im Spieltag sichtbar“; Z zeigt 1:0. Mit blockiertem Echo bleibt P bei „Gesendet“.

**Acceptance Scenarios**:

- **US2-S1** **Given** Paul hat „Los geht’s“ getippt (Spec 024 US1-S4), **Then** steht unter der Kopfzeile eine Statuszeile mit Symbol und zwei Zeilen nach dem Statusmodell; sie ersetzt „Du tickerst als Paul · live“.
- **US2-S2** **Given** das erste Tor für E1, **When** es erfasst ist, **Then** zeigt die Statuszeile sofort „Wird gesendet: 1:0“ / „noch nicht im Spieltag“ und das Tor trägt „wartet“.
- **US2-S3** **Given** Szenario 2, **When** der Dienst gespeichert hat, **Then** zeigt sie „Gesendet: 1:0“ / „wird gleich im Spieltag sichtbar“ und das Tor „gesendet“.
- **US2-S4** **Given** Szenario 3, **When** das eigene Echo den Filter passiert hat und die Konfiguration bekannt ist, **Then** zeigt sie „Im Spieltag sichtbar: 1:0“ / „du tickerst als Paul · eben bestätigt“, das Tor „sichtbar“, und das Meldeband „Tor Max, 1:0. Im Spieltag sichtbar.“ mit „Rückgängig“ (mindestens 64 × 64 pt) steht über den Tor-Flächen, solange „Rückgängig“ gilt (10 Sekunden, Spec 019).
- **US2-S5** **Given** Szenario 4 und 60 Sekunden später, **Then** lautet Zeile 2 „du tickerst als Paul“.
- **US2-S6** **Given** Szenario 3, **When** 20 Sekunden lang kein Echo kommt, aber Netz da ist, **Then** bleibt Zeile 1 „Gesendet: 1:0“ und Zeile 2 lautet „noch nicht im Spieltag bestätigt“ (neutral, nicht rot); kommt das Echo später, wechselt die Zeile zu „Im Spieltag sichtbar: 1:0“.
- **US2-S7** **Given** ein Echo vor Eintreffen der Konfiguration (Konfiguration unbekannt), **Then** bleibt die Zeile bei „Gesendet“; „Im Spieltag sichtbar“ erscheint erst, wenn die Konfiguration bekannt ist.
- **US2-S8** **Given** ein zweites Tor 1:1, **Then** trägt nur das jüngste Tor die Marke „sichtbar“; das erste Tor trägt keine Marke mehr.
- **US2-S9** **Given** ein Tor für Feuerbach mit Torschützen-Wahl „Max“, **Then** lautet das Meldeband „Tor Max, 1:0. <Satz>“; ohne Wahl „Tor E1, 1:0. <Satz>“. Der Satz folgt dem Zustand: „Wird gesendet.“, „Gesendet.“, „Im Spieltag sichtbar.“, „Wartet, kein Netz.“, „Nicht im Spieltag.“ bzw. lokal „Nur auf diesem Handy.“
- **US2-S10** **Given** „Rückgängig“ im Meldeband, **Then** steht der Stand ohne das Tor in der Statuszeile („Wird gesendet: 0:0“, dann „Gesendet: 0:0“, „Im Spieltag sichtbar: 0:0“); das zurückgenommene Tor trägt keine Marke.
- **US2-S11** **Given** „Uhr anhalten“, „Pausenpfiff“ oder „Spiel läuft schon“, **Then** durchläuft der neue Stand dieselben Stufen; Zeile 1 nennt den (unveränderten) Stand.
- **US2-S12** **Given** der Herzschlag des Senders (alle 3 Minuten) oder die Rückkehr in die App, **Then** ändern sich Statuszeile und Marken nicht (F16).
- **US2-S13** **Given** der Schlusspfiff bei 3:1, **Then** durchläuft der Endstand die Stufen bis „Im Spieltag sichtbar: 3:1“, auch wenn der Spielbildschirm offen bleibt, ohne dass sonst etwas erfasst wird (F15).
- **US2-S14** **Given** ein Trainer-Handy (gekoppelt, Mannschaft E2 im Spieltag), **When** es tickert, **Then** gelten dieselben Stufen; Zeile 2 lautet „du tickerst als Trainer Jonas · eben bestätigt“ bzw. ohne hinterlegten Namen „du tickerst als Trainer“; das Kennzeichen „Live“ / „Wartet auf Netz“ in der Kopfzeile entfällt (F6).
- **US2-S15** **Given** irgendein Zustand der Statuszeile, Marken und Meldebänder, **Then** enthält kein Text „bei allen“, „angekommen“ oder „alle sehen“ als Zustandsaussage (E2E prüft die Abwesenheit).
- **US2-S16** **Given** ein Screenreader, **Then** ist die Statuszeile eine höfliche Live-Region; Stufenwechsel werden angesagt, höchstens einmal je Stufe und Stand; „verworfen“ (Rang 2) wird als Warnung sofort angesagt.
- **US2-S17** **Given** iPhone SE, 200 % Schrift, Hell und Dunkel, **Then** passt die Statuszeile ohne waagerechtes Scrollen, Umbruch nur zwischen Wörtern, Symbol und Wort statt Farbe allein, beide Tor-Flächen bleiben sichtbar (mindestens 64 pt).

---

### User Story 3 - Hallen-Netz weg: ehrlich sagen (Priority: P1)

In der Halle bricht das Netz weg. Paul tickert weiter, das ist erlaubt. Die Statuszeile wird rot und sagt: „Kein Netz. Im Spieltag steht noch 0:0.“ / „1 Tor wartet, geht automatisch raus“. Kommt das Netz zurück, geht alles von selbst raus, nichts doppelt.

**Why this priority**: P1-Befund: Ohne Netz sah Paul 2:0, Mama sah 1:0, und beide wussten es nicht.

**Abhängig von**: US2 (Statuszeile, Marken, Meldeband).

**Independent Test**: Eltern-Handy P tickert, Handy Z zeigt den Spieltag. Netz an P aus, zwei Tore, Netz wieder an. Statuszeile und Marken folgen dem Modell; Z zeigt am Ende 2:0, nicht 4:0.

**Acceptance Scenarios**:

- **US3-S1** **Given** das Netz fällt aus und ein Tor wird erfasst (Stand vorher 0:0 im Spieltag), **Then** zeigt die Statuszeile (rot-hell) „Kein Netz. Im Spieltag steht noch 0:0“ / „1 Tor wartet, geht automatisch raus“ und das Tor trägt „wartet“. Ein zusätzliches Band gibt es nicht (Design-Check PR #113, Konzept f6): die Statuszeile trägt die Aussage allein.
- **US3-S2** **Given** Szenario 1, **When** ein zweites Tor folgt, **Then** lautet Zeile 2 „2 Tore warten, gehen automatisch raus“ und Zeile 1 weiter „… steht noch 0:0“.
- **US3-S3** **Given** Szenario 2, **When** ein Tor mit „Rückgängig“ zurückgenommen wird, **Then** sinkt n auf 1; sind alle wartenden Tore zurückgenommen und nichts anderes wartet, gilt wieder der Rang des bestätigten Stands.
- **US3-S4** **Given** Szenario 1 und eine Änderung ohne Tor (z. B. „Pausenpfiff“) bei n = 0, **Then** lautet Zeile 2 „Änderungen warten, gehen automatisch raus“.
- **US3-S5** **Given** das Netz kommt zurück, **Then** geht der neueste Stand automatisch raus (in der Reihenfolge der Wiederholungen von Spec 006, höchstens 30 Sekunden nach der Rückkehr), die Zeile wechselt über „Wird gesendet“ und „Gesendet“ zu „Im Spieltag sichtbar: 2:0“, und Handy Z zeigt 2:0 (nicht 4:0, kein Tor doppelt).
- **US3-S6** **Given** das Handy hat Netz, aber der Dienst bestätigt seit 30 Sekunden nicht, **Then** lautet Zeile 1 „Senden klappt gerade nicht. Im Spieltag steht noch <S>“ (Zeile 2 wie in Szenario 1); „Kein Netz“ steht nur, wenn das Handy kein Netz meldet.
- **US3-S7** **Given** ein Spiel, das ohne Netz angelegt wurde und nie gesendet hat, **Then** lautet Zeile 1 „Kein Netz. Dieses Spiel ist noch nicht im Spieltag“ und Zeile 2 nennt n.
- **US3-S8** **Given** Netz weg für weniger als die Wartezeit der ersten Wiederholung (kurzer Aussetzer, die Bestätigung kommt innerhalb von 30 Sekunden), **Then** erscheint kein rotes „Kein Netz“, solange das Handy sein Netz nicht verloren meldet; die Zeile steht bei „Wird gesendet“.
- **US3-S9** **Given** die App wird mit wartenden Toren beendet und neu geöffnet, **Then** bleiben die Tore erhalten, und die Statuszeile zeigt sofort wieder „wartet“ bzw. „Kein Netz …“; sie sendet nach, sobald das möglich ist.
- **US3-S10** **Given** ein Trainer-Handy ohne Netz, **Then** gelten dieselben Texte (n, S, Band); „Wartet auf Netz“ aus Spec 006 FR-L08 entfällt.
- **US3-S11** **Given** Netzverlust, **Then** bleibt Tippen auf die Tor-Flächen jederzeit sofort möglich (ein Tipp, Constitution I); weder Statuszeile noch Band verdecken die Tor-Flächen oder fragen nach.
- **US3-S12** **Given** iPhone SE und 200 %, **Then** passt die Statuszeile (bei geringer Höhe einzeilig, FR-F27) über den Tor-Flächen, beide Tor-Flächen liegen ganz im Bild und sind mindestens 64 pt hoch, der Text bricht nur zwischen Wörtern um.

---

### User Story 4 - Verworfene Tore sichtbar machen (Priority: P1)

Auf dem Turnier war „Eltern dürfen tickern“ aus oder wurde ausgeschaltet. Alle Dashboards verwarfen Pauls Tore, niemand merkte es. Jetzt wird Pauls Statuszeile rot: „Deine Tore erscheinen nicht im Spieltag. Eltern-Tickern ist für E1 aus“, mit einem Band „Eltern-Tickern für E1 ist aus. Sprich einen Trainer an.“ und dem Knopf „Zum Spieltag“. Trainer-Tore werden nie aus diesem Grund verworfen.

**Why this priority**: Zweite Ursache der stillen Tore am Turnier und der Grund, warum „Gesendet“ nicht reicht (P1).

**Abhängig von**: US2; US4-S8 braucht zusätzlich US5.

**Independent Test**: Eltern-Handy P tickert E1, Trainer-Handy T schaltet „Eltern dürfen tickern“ für E1 aus. Binnen 10 Sekunden zeigt P die rote Statuszeile und das Band; Tore tragen „nicht sichtbar“; Spieltag-Handy Z zeigt den letzten Stand von P.

**Acceptance Scenarios**:

- **US4-S1** **Given** Paul tickert E1 (1:0 sichtbar) und „Eltern dürfen tickern“ für E1 wird ausgeschaltet, **When** die Konfiguration auf Pauls Handy ankommt (mit Netz binnen 10 Sekunden, Spec 024 US4-S2), **Then** zeigt die Statuszeile (rot-hell) „Deine Tore erscheinen nicht im Spieltag.“ / „Eltern-Tickern ist für E1 aus“.
- **US4-S2** **Given** Szenario 1, **Then** steht über den Tor-Flächen das Band „Eltern-Tickern für E1 ist aus. Sprich einen Trainer an.“ mit dem Knopf „Zum Spieltag“ (mindestens 64 pt hoch), und es bleibt, solange der Zustand gilt; ein Tor-Meldeband („Rückgängig“) hat in den 10 Sekunden nach einem Tor Vorrang und das Band kehrt danach zurück.
- **US4-S3** **Given** Szenario 1, **When** „Zum Spieltag“ getippt wird, **Then** öffnet der Spieltag (Eltern-Ansicht); das Spiel bleibt auf dem Handy erhalten (Spec 024 FR-E17).
- **US4-S4** **Given** Szenario 1 und ein weiteres Tor, **Then** wird es lokal erfasst (Spec 024 US4-S3), nichts geht mehr raus, und alle Tore, die nicht im Spieltag stehen, tragen „nicht sichtbar“ (nicht „nur hier“, F5); das schon sichtbare Tor behält seinen Platz im Stand.
- **US4-S5** **Given** „aus“ wird gesetzt, während das Eltern-Handy ohne Netz ist, **When** das Netz zurückkommt, **Then** gilt zuerst die neue Konfiguration: wartende Tore gehen nicht mehr raus, Rang 2 erscheint, die Tore tragen „nicht sichtbar“.
- **US4-S6** **Given** ein Eltern-Handy, dessen Konfiguration noch unbekannt ist (App nach Neustart ohne Netz), **Then** erscheint weder „Im Spieltag sichtbar“ noch „verworfen“; es gilt „Kein Netz …“ (Rang 3).
- **US4-S7** **Given** das Handy hat gesendet, während die Konfiguration noch „an“ meldete, und kommt „aus“ erst danach an, **Then** wechselt die Zeile bei Eintreffen der Konfiguration von „Im Spieltag sichtbar“ bzw. „Gesendet“ zu Rang 2 (siehe Edge Case „10-Sekunden-Fenster“).
- **US4-S8** (ab US5) **Given** die Trainer schalten „Eltern dürfen tickern“ für E1 wieder ein, **Then** folgt die Anzeige der Wirklichkeit: sendet das Spiel nicht von selbst weiter (Spec 024 US4-S4), ist es lokal und trägt das Band „Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.“ mit „Eltern-Link einfügen“; das Blatt erkennt den schon bekannten Spieltag (US5-S16), „Live schalten“ setzt das Senden mit allen Toren fort. Sendet es von selbst, gelten die Ränge 3 bis 7.
- **US4-S9** **Given** ein Trainer-Handy tickert E1, während „Eltern dürfen tickern“ für E1 aus ist, **Then** durchläuft sein Spiel die Stufen bis „Im Spieltag sichtbar“; es erscheint nie Rang 2 und nie ein Band „Eltern-Tickern … ist aus“.
- **US4-S10** **Given** „aus“ nur für E2, **When** Paul E1 tickert, **Then** ändert sich auf seinem Handy nichts.
- **US4-S11** **Given** Rang 2 auf dem iPhone SE, 200 %, Hell und Dunkel, **Then** gelten die Layoutregeln aus US2-S17; die rote Tönung wird zusätzlich durch Symbol und Wort getragen.

---

### User Story 5 - Eltern-Link einfügen und live schalten (Priority: P2)

Paul merkt am Band, dass sein Spiel nur auf dem Handy läuft. Er tippt „Eltern-Link einfügen“, kopiert den Link aus der WhatsApp-Elterngruppe, fügt ihn ein. Die App erkennt „Unser Spieltag (E1, E2)“, ordnet das Spiel der E1 zu und schaltet es mit „Live schalten“ live: mit Stand, Uhr und allen Toren. Alle sehen „Paul tickert“. Bewusst kann er auch „Nur auf diesem Handy lassen“.

**Why this priority**: Der Ausweg aus der Sackgasse. P2, weil US1 den stillen Verlust schon verhindert; ohne diese Story bleibt aber der Rest des Spiels für die Eltern unsichtbar. Die Machbarkeit klärt der Plan (FR-F17 als Rückfallweg).

**Abhängig von**: US1 (Band und Kennzeichnung), US2 (Statuszeile nach „Live schalten“).

**Independent Test**: Handy P ohne Kopplung mit laufendem lokalem Spiel E1 gegen FV Zuffenhausen (1:0, 12'); Spieltag „Unser Spieltag“ (E1, E2, Eltern-Tickern an) in der Zwischenablage. „Eltern-Link einfügen“ → „Link einfügen“ → „Live schalten“. Handy Z zeigt binnen 10 Sekunden die Karte „Paul tickert bereits“ (ab 026 „Paul tickert“) mit 1:0; auf P steht genau ein Spiel.

**Acceptance Scenarios**:

- **US5-S1** **Given** das Band (US1-S1), **When** „Eltern-Link einfügen“ getippt wird, **Then** öffnet ein Blatt mit Titel „Eltern-Link einfügen“, dem Text „In der WhatsApp-Elterngruppe den Link lange drücken, „Kopieren“, dann hier einfügen. Die App erkennt ihn.“, dem Knopf „Link einfügen“ (liest die Zwischenablage; Ausweichweg Einfügefeld wie Spec 020 FR-E63) und dem Zweitknopf „Nur auf diesem Handy lassen“, alle Knöpfe mindestens 64 pt hoch.
- **US5-S2** **Given** ein gültiger Link des Spieltags „Unser Spieltag“ mit E1 und E2 und ein Spiel „Feuerbach E1 gegen FV Zuffenhausen“ (1:0), **When** „Link einfügen“ getippt wird, **Then** zeigt das Blatt die Erkannt-Karte „ERKANNT“ mit den Zeilen „Spieltag: Unser Spieltag (E1, E2)“, „Mannschaft: E1“, „Stand: 1:0, mit Uhr“, „Alle sehen: „Paul tickert““ (Wert jeweils fett; Wortlaut ab 026, Darstellung nach Design-Check #118), den Hauptknopf „Live schalten“ (beim Senden „Schalte live …“) und, abgesetzt darunter als ruhiger Textknopf, „Nur auf diesem Handy lassen“.
- **US5-S3** **Given** die Zwischenablage enthält die ganze Nachricht „Unser Spieltag live verfolgen: https://…“ (Text aus „Link für Eltern teilen“, Spec 020 FR-E04), **Then** erkennt die App den Link im Text.
- **US5-S4** **Given** das lokale Spiel heißt nur „Feuerbach“ (kein Namenstreffer), **Then** fragt das Blatt „Für welche Mannschaft?“ mit einem Knopf je Mannschaft des Spieltags mit „Eltern dürfen tickern“ an („E1“, „E2“, mindestens 64 pt, ohne Vorauswahl); erst nach der Wahl erscheint die Erkannt-Karte aus Szenario 2. Das gilt auch bei einem Spieltag mit nur einer Mannschaft.
- **US5-S5** **Given** das Blatt nach „Link einfügen“ und fehlendem Ticker-Namen, **Then** fragt es in der Erkannt-Karte zuerst ein Feld „Vorname“ mit dem Hinweis „nicht den deines Kindes“ ab; „Live schalten“ ist erst mit 2 bis 20 Zeichen wählbar; ein angefangener, zu kurzer Name zeigt am Feld „Bitte mindestens 2 Zeichen.“. Der Name wird gemerkt.
- **US5-S6** **Given** Szenario 2, **When** „Live schalten“ getippt wird, **Then** schließt das Blatt, das Band bzw. die kleine Kennzeichnung entfällt, und die Statuszeile zeigt „Wird gesendet: 1:0“, danach „Gesendet“, „Im Spieltag sichtbar: 1:0“ / „du tickerst als Paul · eben bestätigt“; Stand, Uhr und alle Tore bleiben unverändert (die Restzeit springt um höchstens 1 Sekunde), die bisherigen Tore tragen nicht mehr „nur hier“; Handy Z zeigt binnen 10 Sekunden die Karte mit 1:0 und „Paul tickert bereits“ (ab 026 die Tafel mit „Paul tickert“); auf Pauls Handy gibt es genau dieses eine Spiel.
- **US5-S7** **Given** Szenario 6, **Then** gilt der Spielbildschirm als Eltern-Fassung des Spiels (Spec 024 FR-E15): Statuszeile, „Zum Spieltag“, kein „Nicht live senden“; weitere Tore folgen US2.
- **US5-S8** **Given** Szenario 2 und „Nur auf diesem Handy lassen“, **Then** schließt das Blatt, es erscheint die kleine Kennzeichnung (US1-S9), nichts wird gesendet, das Spiel bleibt unverändert.
- **US5-S9** **Given** ein eingefügter Text, der kein Link ist, **Then** erscheint im Blatt „Das ist kein Link zum Spieltag. Kopiere den Link aus der Elterngruppe noch einmal.“; der Knopf „Link einfügen“ bleibt, nichts ändert sich.
- **US5-S10** **Given** ein Trainer-Link oder Lead-Link, **Then** erscheint „Das ist ein Trainer-Link, kein Link für Eltern. Trainer koppeln auf dem Startbildschirm unter „Eltern live zuschauen lassen“ → „Link einfügen“.“; bei einer Kader-Liste („Kader teilen“) „Das ist eine Kader-Liste, kein Link für Eltern.“; in beiden Fällen wird nicht live geschaltet.
- **US5-S11** **Given** ein Link, den es nicht mehr gibt (Spieltag neu ausgestellt, Spec 006 US5-S3) oder zu dem der Dienst keinen Spieltag kennt, bei vorhandenem Netz, **Then** erscheint „Dieser Link gilt nicht mehr. Frag in der Elterngruppe nach dem neuen Link.“
- **US5-S12** **Given** ein gültiger Link ohne Eltern-Tickern-Fähigkeit (älterer Spieltag ohne Eltern-Paket), **Then** erscheint „Dieser Spieltag erlaubt das Tickern für Eltern noch nicht. Frag einen Trainer.“
- **US5-S13** **Given** der Namenstreffer E1, aber „Eltern dürfen tickern“ ist für E1 aus, **Then** erscheint „Eltern-Tickern ist für E1 aus. Sprich einen Trainer an.“ und nur „Nur auf diesem Handy lassen“; sind alle Mannschaften aus, erscheint „Eltern-Tickern ist ausgeschaltet. Sprich einen Trainer an.“
- **US5-S14** **Given** ein gültiger Link, bei dem keine Mannschaft passt (Link eines anderen Vereins, Mannschaft nicht im Spieltag), **Then** zeigt das Blatt in der Auswahl (Szenario 4) die Mannschaften des Spieltags; „Nur auf diesem Handy lassen“ bleibt als Ausweg, es wird nie automatisch zugeordnet (F10).
- **US5-S15** **Given** für E1 tickert schon jemand („Paul“, 1:0 nach 12 Minuten) und das eigene Spiel steht 2:0, **Then** fragt das Blatt „Paul tickert bereits E1.“ / „Dort steht es 1:0 (12'). Dein Spiel steht 2:0.“ („Paul“ farbig hervorgehoben wie in Spec 024) mit „Zuschauen“ (Hauptknopf, öffnet den Spieltag, das eigene Spiel bleibt lokal), „Trotzdem live schalten“ und „Nur auf diesem Handy lassen“; „Übernehmen“ gibt es hier nicht (F12). Nennt der Stand keinen Namen, steht „Ein anderes Handy tickert bereits E1.“, bei einem Trainer „Trainer Jonas tickert bereits E1.“ bzw. „Trainer tickert bereits E1.“
- **US5-S16** **Given** der Spieltag ist auf diesem Handy schon bekannt (zuletzt als Eltern-Handy getickert, z. B. nach US4-S8), **Then** zeigt das Blatt die Erkannt-Karte sofort für diesen Spieltag mit „Live schalten“ und dem Zweitknopf „Anderen Link einfügen“.
- **US5-S17** **Given** kein Netz, **Then** erscheint im Blatt „Kein Netz. Der Link kann erst mit Netz geprüft werden.“ mit „Noch einmal prüfen“ und „Nur auf diesem Handy lassen“; das Spiel bleibt unverändert und das Band bleibt.
- **US5-S18** **Given** das Blatt prüft den Link, **Then** steht „Prüfe Link …“; antwortet der Dienst nach 5 Sekunden nicht, erscheint „Der Spieltag antwortet nicht. Versuche es noch einmal.“ mit „Noch einmal prüfen“.
- **US5-S19** **Given** ein Handy mit Trainer-Kopplung, **Then** heißt der Knopf im Band „Live-Link für Eltern“ (F9), und das Blatt „Eltern-Link einfügen“ gibt es dort nicht.
- **US5-S20** **Given** ein beendetes Spiel, **Then** gibt es weder Band noch „Eltern-Link einfügen“ (F7).
- **US5-S21** **Given** das Blatt auf dem iPhone SE, **Then** ist der Hauptknopf („Link einfügen“ bzw. „Live schalten“) ohne Scrollen sichtbar; bei 200 % scrollt das Blatt, die Knöpfe stehen untereinander, der Umbruch liegt zwischen Wörtern; Hell und Dunkel ohne axe-Verstöße; keine verschachtelten Bedienelemente.
- **US5-S22** **Given** „Live schalten“ im Offline-Fall (Netz fällt nach der Erkennung aus), **Then** wird das Spiel dem Spieltag zugeordnet und gesendet, sobald Netz da ist; bis dahin zeigt die Statuszeile Rang 3 („Kein Netz. Dieses Spiel ist noch nicht im Spieltag“).

---

### User Story 6 - Die Rückfrage „übernehmen“ nennt den Namen (Priority: P2)

Tickert schon jemand, sagen alle Rückfragen, wer: „Paul erfasst nur noch für sich“ statt „Das andere Handy …“. Ist kein Name bekannt, steht ein klarer Ersatz. Eine Tabelle (FR-F35) legt den Wortlaut je Kontext fest; 026 FR-W34 (Spielmenü der Eltern) und 028 (Spielmenü der Trainer) zitieren ihre Zeile.

**Why this priority**: P1-Befund zur Übernahme (rote Aufgabe ohne Namen); die Wirkung ist klein und die Änderung reiner Wortlaut, daher P2.

**Abhängig von**: keine für die Zeilen 1, 5, 6 und 7 (Start, „Neues Spiel“, Vormerkung, abgelöstes Handy); Zeile 2 braucht 026 FR-W34, Zeile 3 braucht 028, Zeile 4 braucht US5. Bis 026 gilt für Eltern der heutige Zweitknopf „Spiel übernehmen“ auf der Karte (Spec 024) mit dem Wortlaut aus Zeile 2.

**Independent Test**: Eltern-Handy P („Paul“) tickert E2; Trainer-Handy T zeigt auf dem Start „E2 übernehmen“; die Rückfrage enthält „Paul erfasst nur noch für sich.“ und kein „Das andere Handy“. Ohne bekannten Namen steht „Ein anderes Handy erfasst nur noch für sich.“

**Acceptance Scenarios**:

- **US6-S1** **Given** Paul (Eltern) tickert E2 gegen TSV Musterstadt, **When** auf dem Startbildschirm eines Trainer-Handys „E2 übernehmen“ getippt wird, **Then** lautet der Satz in der Rückfrage „<Stand> · <Minute>. Ab dann sendet nur noch dieses Handy. Paul erfasst nur noch für sich.“ (Zeile 1; „Paul“ farbig hervorgehoben wie in Spec 024 FR-E06).
- **US6-S2** **Given** ein Trainer-Handy mit hinterlegtem Namen „Jonas“ tickert, **Then** lautet der Satz „Trainer Jonas erfasst nur noch für sich.“, ohne Namen „Trainer erfasst nur noch für sich.“
- **US6-S3** **Given** der Stand nennt keinen Tickernden (ältere App-Version), **Then** lautet der Satz „Ein anderes Handy erfasst nur noch für sich.“
- **US6-S4** **Given** (ab 026) das Spielmenü „…“ auf der Spielseite eines Spiels, das Paul tickert, auf einem Eltern-Handy („Anna“) mit erlaubtem Tickern, **When** „Spiel übernehmen“ getippt wird, **Then** fragt die App „Paul tickert bereits (1:0, 12'). Übernehmen? Bei Paul steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.“ mit „Übernehmen“ und „Abbrechen“; nach 5 Minuten ohne Meldung beginnt der Text „Von Paul kommt seit 7 Min nichts. Übernehmen? …“; ohne bekannten Namen „Ein anderes Handy tickert bereits (1:0, 12'). Übernehmen? Dort steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.“ (Zeile 2).
- **US6-S5** **Given** (ab 028) das Spielmenü „…“ auf einem Trainer-Handy („Jonas“) und Paul tickert, **Then** lautet die Beschreibung von „Spiel übernehmen“ „Paul tickert gerade. Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr.“; tickert ein Trainer, „Trainer Kai tickert gerade. Bei Trainer Kai steht danach …“; ist der Tickernde unbekannt, „Ein anderes Handy tickert gerade. Dort steht danach …“; hat dieses Handy keinen Namen, steht „Trainer tickert jetzt“; die anschließende Rückfrage lautet wie in Szenario 1 (Zeile 3).
- **US6-S6** **Given** „Neues Spiel“ für E2, während Paul E2 tickert, **Then** lautet der Text im Blatt „E2 läuft schon live“ weiter wie bisher und darunter „Paul tickert bereits das Spiel der E2: <Zusammenfassung>.“ (statt „… überträgt bereits ein anderes Handy: …“); der Hinweis zu den Karten lautet „… bleiben bei Paul.“ statt „… bleiben auf dem anderen Handy.“; ohne Namen „Ein anderes Handy überträgt bereits das Spiel der E2: <Zusammenfassung>.“ und „… bleiben auf dem anderen Handy.“ (Zeile 5).
- **US6-S7** **Given** die Rückfrage im Spielplan („<Name> tickert dieses Spiel. Trotzdem übernehmen?“, Spec 015 US6-S3), **Then** lautet der Satz „<Name> sieht danach, dass du tickerst.“; ohne Namen „Ein anderes Handy sieht danach, dass du tickerst.“ (Zeile 6).
- **US6-S8** **Given** ein Spiel, das ein anderes Handy übernommen hat, **Then** lautet der Hinweis auf dem abgelösten Handy „Anna tickert jetzt E2. Hier wird nur noch lokal erfasst.“ bzw. „Trainer Jonas tickert jetzt E2. …“; ohne Namen „Ein anderes Handy tickert jetzt E2. Hier wird nur noch lokal erfasst.“ (statt „E2 überträgt jetzt ein anderes Handy. …“; Zeile 7).
- **US6-S9** **Given** (ab US5) das Blatt aus US5-S15, **Then** gilt Zeile 4: Name, „Trainer <Name>“, „Trainer“, sonst „Ein anderes Handy“.
- **US6-S10** **Given** alle genannten Stellen, **Then** kommt „Das andere Handy“ in keiner sichtbaren Rückfrage mehr vor und keine Zeile der Tabelle nennt „er“ oder „sie“ für Menschen (E2E sucht die Zeichenfolgen im gesamten Übernehmen-Ablauf).
- **US6-S11** **Given** iPhone SE, 200 % und beide Themes, **Then** bleibt der Hauptknopf der Rückfragen ohne Scrollen sichtbar bzw. erreichbar wie bisher; der Name bricht nie mitten im Wort um.

---

### Edge Cases

- **Home-Bildschirm-App mit eigenem Speicher (Befund G-3)**: Die App kennt keinen Link, das Spiel ist lokal, das Band steht (US1). Ein in Safari gemerkter Link hilft dort nicht; „Eltern-Link einfügen“ ist der Weg.
- **Zwei Spiele am Tag**: Das Band gilt je Spiel; „Nur auf diesem Handy lassen“ gilt nur für das eine Spiel (F8).
- **Spieltag neu ausgestellt (Spec 006 US5-S3)**: Ein Handy, dessen Kopplung nicht mehr gilt, sendet nichts mehr; seine nicht beendeten Spiele sind lokal und tragen das Band.
- **Kopplung während des Spiels**: Wird das Handy gekoppelt (Spec 020 FR-E09) oder ein Spiel auf „Live senden“ gestellt, verschwindet das Band sofort (US1-S8).
- **10-Sekunden-Fenster der Konfiguration**: Schaltet ein Trainer „aus“, kann ein Eltern-Handy bis zu 10 Sekunden (Spec 024 US4-S2) noch mit alter Konfiguration senden. In dieser Zeit kann sein Echo „Im Spieltag sichtbar“ zeigen; die Zeile wechselt zu Rang 2, sobald die Konfiguration ankommt. „Im Spieltag sichtbar“ bleibt eine Aussage über diesen Handy, nie über alle (F1).
- **Echo bleibt aus**: Bei Netz, bestätigtem Senden und ausbleibendem Echo bleibt „Gesendet“ mit „noch nicht im Spieltag bestätigt“ (US2-S6). Die App behauptet nie „sichtbar“ ohne Echo.
- **Handy gesperrt oder App im Hintergrund**: Senden pausiert, Tore bleiben „wartet“ und gehen nach der Rückkehr automatisch raus (Statusmodell, Übergänge). Der Bildschirm bleibt im Spiel an, wo das Gerät es kann (Spec 001).
- **Lokales Spiel nach dem Schlusspfiff**: Kein Band mehr; „Ergebnis teilen“ und die Historie sind unverändert. Ein beendetes lokales Spiel geht nie nachträglich live (Spec 020, Edge Case).
- **„Live schalten“ vor dem Anpfiff**: möglich; das Spiel erscheint als „angelegt“ wie in Spec 024 (FR-E11).
- **Gleichzeitig zwei Handys mit Link**: Rückfrage nach US5-S15; „Trotzdem live schalten“ erzeugt dann zwei Spiele derselben Mannschaft im Spieltag (wie Spec 024 US3-S3 „Trotzdem neues Spiel“).
- **Spiel ohne Kader (Eltern)**: Nach „Live schalten“ werden schon erfasste Torschützen als Namen im Spiel gesendet; neue Torschützen folgen Spec 024 FR-E16.
- **Mannschaft heißt im Spieltag anders als im Spiel**: Nach „Live schalten“ trägt das Spiel den Namen der gewählten Mannschaft (F11); die Torliste und die Historie zeigen ihn.
- **Datenschutz**: Die Statuszeile nennt nur den Ticker-Namen („du tickerst als Paul“), nie Kindernamen; Torschützennamen stehen nur im Meldeband und in der Torliste des eigenen Handys.

## Requirements *(mandatory)*

### Functional Requirements

**Lokale Spiele (US1)**

- **FR-F01**: Ein Spiel MUSS „lokal“ heißen, wenn es nicht beendet ist, dieses Handy es nicht an den Dienst sendet und kein anderes Handy es übernommen hat und, nur auf einem Eltern-Handy, für die Mannschaft „Eltern dürfen tickern“ nicht ausgeschaltet ist (sonst gilt „verworfen“). Ein Trainer-Spiel mit „Nicht live senden“ ist lokal und bewusst lokal (FR-F06). Das gilt auch, wenn die App keinen Link kennt (Handy ohne Kopplung, Home-Bildschirm-App), wenn die Mannschaft nicht zum Spieltag gehört und wenn die Kopplung nicht mehr gilt (US1-S1, US1-S6).
- **FR-F02**: Jedes lokale Spiel, das nicht bewusst lokal ist (FR-F06), MUSS direkt unter der Kopfzeile ein Band zeigen: Telefon-Symbol, „Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.“ („Nur auf diesem Handy.“ fett) und einen Knopf nach FR-F03 neben dem Text (bei großer Schrift darunter über die volle Breite), mindestens 64 pt hoch; Fläche `rot-hell`, Rand `rot-text`, nur Tokens aus `design/` (US1-S1).
- **FR-F03**: Der Knopf im Band MUSS auf einem Handy ohne Trainer-Kopplung (auch auf einem Eltern-Handy) „Eltern-Link einfügen“ heißen (öffnet das Blatt aus US5) und auf einem mit einem Spieltag gekoppelten Trainer-Handy „Live-Link für Eltern“ (derselbe Weg wie „Teilen“ → „Live-Link für Eltern“, Spec 020 FR-E60: teilt den Link für Eltern und fügt die Mannschaft hinzu). Er steht neben dem Text, auf dem iPhone SE bricht sein Text zwischen den Wörtern um, bei großer Schrift steht er darunter über die volle Breite. Der Zweitknopf „Was kann ich tun?“ (F20, bis US5) entfällt; der Hilfe-Eintrag „Warum steht „Nur auf diesem Handy“ in meinem Spiel?“ bleibt über die Hilfe erreichbar (US1-S1, US1-S6).
- **FR-F04**: Das Band MUSS vom Anlegen des Spiels bis zum Schlusspfiff (bei Elfmeterschießen bis dessen Ende) in jedem Zustand stehen (vor dem Anpfiff, laufend, angehalten, Pause, Verlängerung, Elfmeterschießen), nicht schließbar und ohne Bestätigungsfrage sein, einen Neustart überstehen und sofort entfallen, sobald das Spiel gesendet wird, ein anderes Handy es übernimmt oder es bewusst lokal wird (US1-S2, S3, S5, S8, S12).
- **FR-F05**: Jedes Tor eines lokalen Spiels, das nicht bewusst lokal ist, MUSS in der Torliste die Marke „nur hier“ (Telefon-Symbol und Wort) tragen; das Meldeband nach dem Tor MUSS „Tor <Torschütze oder Mannschaft>, <Stand>. Nur auf diesem Handy.“ lauten (US1-S4).
- **FR-F06**: Nach „Nur auf diesem Handy lassen“, „Nicht live senden“ oder ausgeschaltetem „Live aufs Dashboard“ beim Anlegen MUSS ein Spiel als bewusst lokal gelten: kleine Kennzeichnung (Telefon-Symbol und „Nur auf diesem Handy“, ohne Knopf, `ink-muted`) statt Band, kein „nur hier“ an den Toren, Meldeband „Tor <Wer>, <Stand>.“ ohne Satz. Die Wahl MUSS pro Spiel gelten, gespeichert bleiben, sich im Spielmenü über „Eltern-Link einfügen“ (ohne Kopplung) bzw. „Live senden“ (gekoppelt) zurücknehmen lassen und für das nächste Spiel nicht gelten (US1-S7, S9, S10, S11).

**Eltern-Link einfügen (US5)**

- **FR-F07**: Das Blatt „Eltern-Link einfügen“ MUSS die Anleitung „In der WhatsApp-Elterngruppe den Link lange drücken, „Kopieren“, dann hier einfügen. Die App erkennt ihn.“, den Knopf „Link einfügen“ (Zwischenablage, Ausweichweg Einfügefeld, Spec 020 FR-E63) und „Nur auf diesem Handy lassen“ zeigen (US5-S1).
- **FR-F08**: Die App MUSS in eingefügtem Text einen Link des Spieltags erkennen (auch eingebettet in die Nachricht „<Titel> live verfolgen: <Link>“) und als Erkannt-Karte in kurzen Zeilen anzeigen (Wert fett): „Spieltag: <Titel> (<Mannschaften>)“, „Mannschaft: <Mannschaft>“, „Stand: <x:y>, mit Uhr“, „Alle sehen: „<Name> tickert““ (ohne Namen „deinen Vornamen“), mit „Live schalten“ als Hauptknopf (während des Sendens „Schalte live …“) und „Nur auf diesem Handy lassen“ als abgesetztem, ruhigem Textknopf (mindestens 64 pt); Fehlermeldungen im Blatt werden sofort angesagt (US5-S2, S3).
- **FR-F09**: Die Zuordnung zur Mannschaft MUSS automatisch nur bei Namenstreffer erfolgen (normalisiert, auch Kurzform); sonst MUSS „Für welche Mannschaft?“ eine Auswahl der Mannschaften mit „Eltern dürfen tickern“ an zeigen, ohne Vorauswahl, auch bei nur einer Mannschaft (US5-S4, S14).
- **FR-F10**: Fehlt der Ticker-Name, MUSS das Blatt ihn abfragen (Feld „Vorname“, 2 bis 20 Zeichen, Hinweis „nicht den deines Kindes“) und speichern; „Live schalten“ ist erst mit gültigem Namen wählbar (US5-S5).
- **FR-F11**: „Live schalten“ MUSS das laufende lokale Spiel mit Stand, Uhr, Tore und Torschützen unverändert an den Spieltag senden und das Spiel der gewählten Mannschaft zuordnen; auf dem Handy MUSS genau ein Spiel bleiben; danach MUSS der Spielbildschirm die Eltern-Fassung (Spec 024 FR-E15) mit Statuszeile zeigen (US5-S6, S7, S22).
- **FR-F12**: Ungültiger Text, Trainer-, Lead- und Kader-Links, nicht mehr gültige Links, Spieltage ohne Eltern-Tickern, Mannschaft mit „aus“ und „alle aus“ MÜSSEN je eine eigene Meldung mit dem in US5-S9 bis S13 genannten Wortlaut zeigen und dürfen das Spiel nicht verändern (US5-S9 bis S13).
- **FR-F13**: Tickert für die gewählte Mannschaft schon jemand (heute, nicht beendet, letzte Meldung höchstens 30 Minuten alt, Spec 006 FR-L22), MUSS das Blatt mit Namen fragen und „Zuschauen“ (Hauptknopf), „Trotzdem live schalten“ und „Nur auf diesem Handy lassen“ bieten; „Übernehmen“ MUSS fehlen (US5-S15).
- **FR-F14**: „Nur auf diesem Handy lassen“ MUSS das Blatt schließen, das Spiel unverändert lassen und es nach FR-F06 als bewusst lokal führen (US5-S8).
- **FR-F15**: Die Prüfung des Links MUSS offline „Kein Netz. Der Link kann erst mit Netz geprüft werden.“ mit „Noch einmal prüfen“ melden, nach höchstens 5 Sekunden ohne Antwort „Der Spieltag antwortet nicht. Versuche es noch einmal.“, und währenddessen „Prüfe Link …“ zeigen (US5-S17, S18).
- **FR-F16**: Ist der Spieltag auf diesem Handy schon bekannt (zuletzt als Eltern-Handy getickert), MUSS das Blatt ihn sofort erkennen, mit „Anderen Link einfügen“ als Zweitknopf (US5-S16).
- **FR-F17** *(gilt, falls Plan 025 die Machbarkeit verneint, ein laufendes lokales Spiel ohne Änderung am Dienst live zu schalten)*: Statt „Live schalten“ MUSS die Erkannt-Karte lauten „Erkannt: <Titel> (<Mannschaften>). Dieses Spiel lässt sich nicht nachträglich live schalten. Eltern sehen es nicht.“ mit dem Hauptknopf „Zum Spieltag“ (öffnet den Spieltag, das Spiel bleibt lokal und unverändert) und „Nur auf diesem Handy lassen“; darunter der Satz „Dein Spiel steht <Stand>, <Abschnitt>, noch <Restzeit>. Tickere ab hier über den Spieltag: „Spiel fehlt? Selbst tickern“ (ab 026 „Spiel nicht dabei? Selbst tickern“) und „Spiel läuft schon“.“ Der Dienst und das Nachrichtenformat bleiben unverändert; alle übrigen FRs gelten weiter.

**Ticker-Status in zwei Stufen (US2)**

- **FR-F18**: „Gesendet“ MUSS heißen: der Dienst hat gespeichert; „Im Spieltag sichtbar“ MUSS heißen: der Spieltag auf diesem Handy enthält den Stand nach denselben Filterregeln wie jedes Dashboard (Echo gesehen, Konfiguration bekannt). Kein Text DARF „bei allen“, „angekommen“ oder „alle sehen“ als Zustandsaussage verwenden (US2-S4, S15).
- **FR-F19**: Die Statuszeile MUSS unter der Kopfzeile jedes gesendeten Spiels stehen (Symbol und zwei Zeilen), die Zustände und Wortlaute des Statusmodells zeigen und die Anzeige „Du tickerst als Paul · live“ sowie auf Trainer-Handys „Live“ / „Wartet auf Netz“ ersetzen; sie MUSS bei Standardschrift höchstens 64 pt hoch (Entscheidung Atti 30.11.2026, vorher 56 pt) sein (bei großer Schrift wächst sie mit dem Text), damit beide Tor-Flächen sichtbar bleiben (US2-S1, S14, S17).
- **FR-F20**: Es MUSS die erste zutreffende Zeile des Statusmodells nach Rang gelten; Zeitgrenzen 30 Sekunden (Dienst antwortet nicht), 20 Sekunden (Echo fehlt), 60 Sekunden („eben bestätigt“); „Stand“ in Anzeigereihenfolge Heim:Gast (US2-S2 bis S7).
- **FR-F21**: Jedes Tor MUSS die Marke nach dem Statusmodell tragen („wartet“, „gesendet“, „sichtbar“, „nicht sichtbar“, „nur hier“; Symbol und Wort); „sichtbar“ nur am jüngsten Tor; zurückgenommene Tore ohne Marke; Marken MÜSSEN sich bei jeder Änderung von Dienst-Bestätigung, Echo, Konfiguration oder Netz neu bestimmen (US2-S2 bis S8, US4-S4).
- **FR-F22**: Nach jedem Tor MUSS ein Meldeband „Tor <Torschütze oder Mannschaft>, <Stand>. <Satz>“ mit „Rückgängig“ (mindestens 64 × 64 pt) über den Tor-Flächen stehen, solange „Rückgängig“ gilt (10 Sekunden); Sätze: „Wird gesendet.“, „Gesendet.“, „Im Spieltag sichtbar.“, „Wartet, kein Netz.“ (Rang 3), „Senden klappt gerade nicht.“ (Rang 4), „Nicht im Spieltag.“, lokal und abgelöst (Rang 1) „Nur auf diesem Handy.“; der Satz folgt dem Zustand während der Anzeige (US2-S4, S9, S10).
- **FR-F23**: Trainer-Handys MÜSSEN dieselben Stufen, Marken und Meldebänder zeigen; Zeile 2 MUSS „du tickerst als Trainer <Name>“ bzw. „du tickerst als Trainer“ lauten (US2-S14).
- **FR-F24**: Die Prüfung MUSS nach dem Schlusspfiff weiterlaufen, bis der Endstand „sichtbar“ ist (solange der Spielbildschirm offen ist); Wiederholungen ohne neuen Inhalt MÜSSEN die Anzeige unverändert lassen; nach einem Neustart MUSS die Zeile aus dem Bestätigten neu entstehen (US2-S12, S13, US3-S9).
- **FR-F25** *(gilt, falls Plan 025 die Echo-Prüfung ohne Dienständerung verneint)*: Die Statuszeile MUSS nur „Gesendet: <Stand>“ / „Der Dienst hat den Stand gespeichert“ zeigen und nie „Im Spieltag sichtbar“; „verworfen“ (Rang 2) MUSS weiter aus der bekannten Konfiguration folgen; Marken „sichtbar“ entfallen. Alle übrigen FRs gelten weiter.

**Ohne Netz (US3)**

- **FR-F26**: Meldet das Handy kein Netz und ist etwas nicht gespeichert, MUSS Rang 3 gelten („Kein Netz. Im Spieltag steht noch <S>“ bzw. „… Dieses Spiel ist noch nicht im Spieltag“; „<n> Tor wartet, geht automatisch raus“ / „<n> Tore warten, gehen automatisch raus“ / „Änderungen warten, gehen automatisch raus“). Bei Netz ohne Bestätigung nach 30 Sekunden MUSS Rang 4 gelten („Senden klappt gerade nicht …“) (US3-S1 bis S4, S6, S7).
- **FR-F27**: Wartende Tore MUSS allein die Statuszeile melden (Rang 3 bzw. 4 mit „<n> Tor wartet, geht automatisch raus“); ein zusätzliches Band über den Tor-Flächen gibt es dafür nicht (Design-Check PR #113, Konzept f6). Bei geringer Bildschirmhöhe (höchstens 700 pt, z. B. iPhone SE) MUSS die Statuszeile einzeilig sein: Zeile 1 und ein kurzer Zusatz, bei Rang 3 und 4 „· 1 Tor wartet“, „· <n> Tore warten“ bzw. „· Änderungen warten“, bei Rang 2 „· Eltern-Tickern aus“, sonst ohne Zusatz; die Tor-Flächen füllen den Rest und bleiben mindestens 64 pt hoch und ganz im Bild. Tippen auf die Tor-Flächen MUSS nie blockiert sein (US3-S1, S2, S6, S11, S12).
- **FR-F28**: Nach Netz- oder Dienstrückkehr MUSS der neueste Stand automatisch, höchstens 30 Sekunden später, und genau einmal ausgeliefert werden (kein Tor doppelt); wartende Tore MÜSSEN ihre Reihenfolge behalten; Handys mit Trainer-Kopplung MÜSSEN „Wartet auf Netz“ nicht mehr zeigen (US3-S5, S10).

**Verworfen (US4)**

- **FR-F29**: Ist auf einem Eltern-Handy die Konfiguration bekannt und „Eltern dürfen tickern“ für die Mannschaft aus, MUSS Rang 2 gelten und das Handy MUSS nicht mehr senden; Tore, die nicht im Spieltag stehen, MÜSSEN „nicht sichtbar“ tragen (US4-S1, S4).
- **FR-F30**: Dazu MUSS das Band „Eltern-Tickern für <Mannschaft> ist aus. Sprich einen Trainer an.“ mit „Zum Spieltag“ (mindestens 64 pt) stehen; es ersetzt den Hinweis „Die Trainer haben das Tickern für Eltern ausgeschaltet. Hier wird nur noch lokal erfasst.“ (Spec 024 US4-S3); die Erfassung geht lokal weiter (US4-S2, S3).
- **FR-F31**: Bei unbekannter Konfiguration DARF weder „Im Spieltag sichtbar“ noch „verworfen“ erscheinen; kommt die Konfiguration später an, MUSS die Anzeige entsprechend wechseln, auch von „gesendet“ oder „sichtbar“ zu Rang 2 (US4-S5 bis S7).
- **FR-F32**: Wird „Eltern dürfen tickern“ wieder eingeschaltet, MUSS die Anzeige der Wirklichkeit folgen (lokal mit Band, oder Ränge 3 bis 7); ein wieder tickendes Spiel MUSS über „Eltern-Link einfügen“ („Live schalten“, Spieltag schon bekannt) fortsetzbar sein (US4-S8).
- **FR-F33**: Tore von Trainer-Handys DÜRFEN nie wegen „Eltern dürfen tickern“ verworfen werden; Trainer-Handys DÜRFEN nie Rang 2 oder das zugehörige Band zeigen (US4-S9).

**Name in Rückfragen (US6)**

- **FR-F34**: `<Wer>` MUSS lauten: der Name bei Eltern; „Trainer <Name>“ bei Trainern mit hinterlegtem Namen; „Trainer“ ohne Namen; „Ein anderes Handy“, wenn der Stand keinen Tickernden nennt. Der Name steht farbig hervorgehoben wie in Spec 024 FR-E06 (US6-S1 bis S3).
- **FR-F35**: Alle Rückfragen und Hinweise zum Übernehmen MÜSSEN den Wortlaut der folgenden Tabelle haben (`<Wer>` nach FR-F34; geschlechtsneutral, kein „er“ oder „sie“; Rückfall ohne Namen „Ein anderes Handy“, nie „Das andere Handy“). 026 FR-W34, 027 und 028 zitieren die Zeile als „025 FR-F35, Zeile <Nr>“ (US6-S1 bis S10).

| Nr | Kontext | Mit Name | Ohne Name (Rückfall) |
|---|---|---|---|
| 1 | Start-Rückfrage „E2 übernehmen“ (Spec 018 US2-S2; heute am Start, 028 nimmt sie vom Start und führt sie im Spielmenü weiter) | Titel „E2 gegen TSV Musterstadt übernehmen?“, Text „<Stand> · <Minute>. Ab dann sendet nur noch dieses Handy. Paul erfasst nur noch für sich.“; bei Trainern „Trainer Jonas erfasst …“, ohne hinterlegten Namen „Trainer erfasst …“ | „… Ein anderes Handy erfasst nur noch für sich.“ |
| 2 | Spielmenü „…“ auf der Spielseite bei Eltern, „Spiel übernehmen“ (026 FR-W34, Spec 024 US2-S3; bis 026 der Zweitknopf auf der Karte) | „Paul tickert bereits (1:0, 12'). Übernehmen? Bei Paul steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.“; bei Trainern „Trainer Jonas tickert bereits … Bei Trainer Jonas steht danach …“; nach 5 Minuten ohne Meldung „Von Paul kommt seit 7 Min nichts. Übernehmen? Bei Paul steht danach …“ | „Ein anderes Handy tickert bereits (1:0, 12'). Übernehmen? Dort steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.“; „Von einem anderen Handy kommt seit 7 Min nichts. Übernehmen? Dort steht danach …“ |
| 3 | Spielmenü „…“ bei Trainern, „Spiel übernehmen“ (028 US2-S4, S6) | Beschreibung „Paul tickert gerade. Bei Paul steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. Für einen falschen Torschützen reicht das Korrigieren nach dem Schlusspfiff.“; tickert ein Trainer „Trainer Kai tickert gerade. Bei Trainer Kai steht danach …“; nach 5 Minuten „Von Paul kommt seit 7 Min nichts. …“; hat dieses Handy keinen Namen „… „Trainer tickert jetzt“ …“; Rückfrage wie Zeile 1 | „Ein anderes Handy tickert gerade. Dort steht danach „Trainer Jonas tickert jetzt“, von dort kommt nichts mehr. …“; „Von einem anderen Handy kommt seit 7 Min nichts. …“; Rückfrage „… Ein anderes Handy erfasst nur noch für sich.“ |
| 4 | „Live schalten“, während ein anderes Handy tickert (F12, US5-S15; ab US5) | Titel „Paul tickert bereits E1.“, Text „Dort steht es 1:0 (12'). Dein Spiel steht 2:0.“; bei Trainern „Trainer Jonas tickert bereits E1.“, ohne Namen „Trainer tickert bereits E1.“ | „Ein anderes Handy tickert bereits E1.“, Text wie links |
| 5 | „Neues Spiel“ (Spec 006 US6-S1) | „Paul tickert bereits das Spiel der E2: <Zusammenfassung>.“ und „… bleiben bei Paul.“ | „Ein anderes Handy überträgt bereits das Spiel der E2: <Zusammenfassung>.“ und „… bleiben auf dem anderen Handy.“ |
| 6 | Vormerkung im Spielplan (Spec 015 US6-S3) | „<Name> sieht danach, dass du tickerst.“ | „Ein anderes Handy sieht danach, dass du tickerst.“ |
| 7 | Hinweis auf dem abgelösten Handy (Spec 006 US6-S3, Spec 024 FR-E12) | „Anna tickert jetzt E2. Hier wird nur noch lokal erfasst.“; „Trainer Jonas tickert jetzt E2. …“ | „Ein anderes Handy tickert jetzt E2. Hier wird nur noch lokal erfasst.“ |

Der Name steht farbig hervorgehoben wie in Spec 024 FR-E06. „Anna“ steht für den Ticker-Namen des übernehmenden Handys (bei Trainern „Trainer Jonas“, ohne Namen „Trainer“).

**Darstellung und Bedienung**

- **FR-F36**: Alle Bedienelemente (Knöpfe in Band, Blatt und Rückfrage) MÜSSEN mindestens 64 pt hoch sein, „Rückgängig“ mindestens 64 × 64 pt; es DARF keine verschachtelten Bedienelemente geben; Umbruch nur zwischen Wörtern (US1-S1, US2-S4, US5-S21).
- **FR-F37**: Auf dem iPhone SE (375 × 667 pt) MÜSSEN beide Tor-Flächen (mindestens 64 pt hoch), Spielstand und Uhr auch bei gleichzeitiger Statuszeile und Band ohne Scrollen sichtbar sein, bei geschlossener Torschützen-Auswahl (Spec 021 FR-W10); bei 200 % Schrift darf nur die Mitte (Torliste) scrollen; Band, Statuszeile und Blätter MÜSSEN untereinander umbrechen statt abzuschneiden (US1-S13, US2-S17, US3-S12).
- **FR-F38**: Hell und Dunkel MÜSSEN die Kontrastmatrix bestehen und axe-frei bleiben; Zustände MÜSSEN durch Symbol und Wort getragen werden, nicht durch Farbe allein; die Statuszeile MUSS eine höfliche Live-Region sein, „verworfen“ MUSS als Warnung sofort angesagt werden; nur Tokens aus `design/` (US1-S14, S15, US2-S16).

**Datenschutz und Grundsätze**

- **FR-F39**: Statuszeile, Meldebänder und Marken DÜRFEN keine Kindernamen in „Getickert von“- oder Status-Texten zeigen; „du tickerst als <Name>“ nennt nur den Ticker-Namen. „Live schalten“ MUSS eine bewusste Aktion des Nutzers sein (Constitution II); es gibt keine Änderung am Dienst und am Nachrichtenformat und keine neue Laufzeit-Abhängigkeit.
- **FR-F40**: Die Hilfe MUSS im selben Pull Request die neuen und geänderten Einträge der Tabelle „Hilfe“ enthalten (Constitution IX).

### Key Entities

- **Lokales Spiel**: ein nicht beendetes Spiel, das dieses Handy nicht sendet; entweder *unbewusst* (Band, „nur hier“) oder *bewusst* (kleine Kennzeichnung, gespeichert je Spiel).
- **Ticker-Status**: die Statuszeile mit Rang, Zeile 1, Zeile 2 und Tönung; berechnet aus Netz, Bestätigung des Dienstes, eigenem Echo, Konfiguration und Übernahme (Statusmodell).
- **Zustand je Tor**: „wartet“, „gesendet“, „sichtbar“, „nicht sichtbar“, „nur hier“; abgeleitet, nicht gespeichert.
- **Erkannter Spieltag**: Titel, Mannschaften (mit „Eltern dürfen tickern“), gewählte Mannschaft und Ticker-Name; Ergebnis der Prüfung eines eingefügten Links, noch nicht gespeichert, bis „Live schalten“.
- **Meldeband**: die Leiste über den Tor-Flächen nach einem Tor oder bei wartenden bzw. verworfenen Toren.

## Hilfe *(mandatory)*

Einträge in `src/domain/help-entries.ts`; Bezeichnungen wörtlich wie in der App.

| Eintrag | Änderung | Quelle |
|---|---|---|
| neu `nur-auf-diesem-handy` „Warum steht „Nur auf diesem Handy“ in meinem Spiel?“ (Thema Live-Spieltag) | Das Spiel wird nicht an den Spieltag gesendet, Eltern sehen es nicht; Ursachen (kein Link auf diesem Handy, auch die App vom Home-Bildschirm hat einen eigenen Speicher; Mannschaft nicht im Spieltag; „Nicht live senden“); Tore tragen „nur hier“; „Eltern-Link einfügen“ bzw. „Live-Link für Eltern“ als Weg; „Nur auf diesem Handy lassen“ gilt nur für das eine Spiel, zurück über „…“ → „Eltern-Link einfügen“ | 025 US1, US5 |
| neu `eltern-link-einfuegen` „Wie schalte ich ein Spiel live, das nur auf meinem Handy läuft?“ (Thema Live-Spieltag) | Auf „Eltern-Link einfügen“ tippen, Link aus der WhatsApp-Elterngruppe lange drücken, „Kopieren“, „Link einfügen“; die App erkennt den Spieltag; „Live schalten“ übernimmt Stand, Uhr und Tore; Fragen der App (Mannschaft, Vorname, „Paul tickert bereits“) und was bei „Dieser Link gilt nicht mehr“ oder ohne Netz zu tun ist | 025 US5 |
| neu `ticker-status` „Was bedeuten „Gesendet“ und „Im Spieltag sichtbar“?“ (Thema Live-Spieltag, auch für Eltern) | Zwei Stufen: „Gesendet“ = der Dienst hat gespeichert, „Im Spieltag sichtbar“ = dein Spieltag zeigt den Stand; „Wird gesendet“; „Kein Netz“ mit „<n> Tor wartet“ (geht automatisch raus, weiter tickern ist ok); „Deine Tore erscheinen nicht im Spieltag“ (Eltern-Tickern aus, Trainer ansprechen); Marken „wartet“, „gesendet“, „sichtbar“, „nicht sichtbar“, „nur hier“; die Anzeige sagt nie, dass es bei allen angekommen ist | 025 US2, US3, US4 |
| `live-senden` | geändert: statt „Oben im Spiel steht „Live““ die Statuszeile mit den zwei Stufen und „Kein Netz …“; „Wartet auf Netz“ entfällt; Verweis auf `ticker-status` und `nur-auf-diesem-handy` | 006 US2, 025 US2, US3 |
| `eltern-tickern` | geändert: nach „Los geht's“ zeigt die Statuszeile „Gesendet“ und „Im Spieltag sichtbar“; Verweis auf `ticker-status`; „Eltern-Tickern ist für <Mannschaft> aus“ | 024 US1, 025 US2, US4 |
| `eltern-tickern-aus` | geändert: ergänzt, was Eltern sehen („Deine Tore erscheinen nicht im Spieltag.“, „Eltern-Tickern für E1 ist aus. Sprich einen Trainer an.“), dass Trainer-Tore nie verworfen werden und dass die Erfassung lokal weitergeht | 024 US4, 025 US4 |
| `spiel-uebernehmen`, `wer-tickert` | geändert: die Rückfrage nennt den Namen („Paul erfasst nur noch für sich“); ohne Namen „Ein anderes Handy“; „Trainer Jonas“ bei Trainern | 006 US6, 018 US2, 024 US2, 025 US6 |
| `eltern-home` | geändert: ergänzt „Wer ein Spiel in der App vom Home-Bildschirm startet, ohne den Link zu kennen, sieht „Nur auf diesem Handy“; „Eltern-Link einfügen“ schaltet es live.“; „Zuschauer-Link“ wird zu „Link für Eltern“ | 006 US3, 025 US1, US5 |
| `eltern-dashboard` | geändert: Verweis auf `ticker-status` für Eltern, die tickern; „Zuschauer-Link“ wird zu „Link für Eltern“ | 006 US3, 025 US2 |

Kein Eintrag entfällt. Die Eltern-Hilfe wächst um `ticker-status`; `nur-auf-diesem-handy` und `eltern-link-einfuegen` stehen in der Trainer-Hilfe, weil die Home-Bildschirm-App die Trainer-Oberfläche zeigt.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-025-01**: Nachgestellter Fall vom Hallenturnier (Home-Bildschirm-App ohne Link, „Neues Spiel“): Das Band steht beim Öffnen des Spiels vor dem Anpfiff; bis zum Blatt „Eltern-Link einfügen“ ist es höchstens 1 Tipp. In 100 % der Testfälle (Handy ohne Kopplung, fremde Mannschaft, Kopplung erloschen) trägt jedes nicht beendete, nicht bewusst lokale Spiel das Band.
- **SC-025-02**: Kein Zustand zeigt „Im Spieltag sichtbar“ ohne Echo und bekannte Konfiguration (E2E mit blockiertem Echo und mit unbekannter Konfiguration); kein Text enthält „bei allen“ oder „angekommen“ als Zustandsaussage.
- **SC-025-03**: Nach dem Ausschalten von „Eltern dürfen tickern“ zeigt ein Eltern-Handy mit Netz binnen 10 Sekunden Rang 2 und das Band; kein Tor eines Eltern-Handys wird ohne sichtbare Warnung verworfen (E2E auch mit zunächst veralteter Konfiguration: Warnung spätestens beim Eintreffen der Konfiguration).
- **SC-025-04**: Nach Netzverlust steht „Kein Netz …“ binnen 1 Sekunde nach dem Netz-Ereignis des Handys; nach Rückkehr sind alle wartenden Tore binnen 30 Sekunden im Spieltag, kein Tor doppelt (Zielwert, der Plan bestätigt ihn gegen die Wiederholungszeiten aus Spec 006).
- **SC-025-05**: Von „Eltern-Link einfügen“ bis „Live schalten“ sind es höchstens 3 Tipps (Link einfügen, bei Bedarf Mannschaft, Live schalten) plus Vorname beim ersten Mal; das Spiel erscheint binnen 10 Sekunden auf einem zweiten Handy; Stand, Uhr (Abweichung höchstens 1 Sekunde) und alle Tore stimmen überein; auf dem Handy bleibt genau ein Spiel.
- **SC-025-06**: Alle neuen Bänder, Zeilen und Blätter funktionieren auf dem iPhone SE (375 × 667 pt) ohne Scrollen bis zu beiden Tor-Flächen bzw. dem Hauptknopf, bei 200 % Schrift ohne waagerechtes Scrollen und ohne Umbruch mitten im Wort, in Hell und Dunkel, ohne axe-Verstöße, alle Bedienelemente mindestens 64 pt.
- **SC-025-07**: Die Zeichenfolge „Das andere Handy“ kommt in keiner sichtbaren Rückfrage mehr vor; der Name des Tickernden steht in 100 % der Rückfragen, in denen der Stand ihn nennt.
- **SC-025-08**: Jedes Akzeptanzszenario dieser Spec ist ein E2E-Test mit seiner ID im Namen (`US<n>-S<m>`); Tests für Zeitgrenzen laufen mit gefälschter Zeit, nicht mit Wartezeiten.

## Assumptions

- **Plan-Aufträge (Machbarkeit, ohne Dienständerung)**: (1) Der Plan belegt, dass das eigene Echo vom Dienst im Spielbildschirm auswertbar ist (`watchGame`, Konfiguration, Eltern-Filter) und dass der Spielbildschirm nach dem Schlusspfiff weiter lauschen kann; sonst gilt FR-F25. (2) Der Plan belegt, dass ein laufendes lokales Spiel ohne Änderung am Dienst live geschaltet werden kann (Zuordnung der Mannschaft über den Namen, Eltern-Paket und Konfiguration aus dem Link, `parent-ticker`), und wählt die Mechanik (F11); sonst gilt FR-F17. (3) Der Plan prüft, dass „Live schalten“ im Dashboard keine doppelte Karte neben dem Planspiel ergibt, wenn kein Planspiel zugeordnet wird. (4) Der Plan prüft, ob „wartet“-Tore einen Neustart überstehen (Spec 006 US2) und wie der Netzzustand erkannt wird.
- Der Dienst liefert dem sendenden Handy den eigenen Stand wie jedem anderen Zuhörer; die Konfiguration kommt beim Verbinden und bei Änderungen (Spec 024 US4-S2, höchstens 10 Sekunden).
- Zeitgrenzen (30, 20, 60 Sekunden) und das Wiederholungsschema (Spec 006) sind Ausgangswerte; ändert der Plan sie begründet, bleiben Wortlaut und Zustände gleich.
- „Heute“, „nicht beendet“ und „läuft bei einem anderen Handy“ bestimmen sich wie in Spec 006 FR-L16 und FR-L22.
- Constitution I (ein Tipp je Tor) und V (Zeit ist eine Berechnung) bleiben unberührt: Statuszeile und Bänder blockieren nie das Tickern, „Live schalten“ übernimmt Zeitstempel statt eines Zählers.
- Keine neue Laufzeit-Abhängigkeit, keine Änderung an `relay/` und am Nachrichtenformat, keine neuen Rollen oder Links, kein Reiter „Trainer“, keine Push-Benachrichtigung.
- **Abhängigkeiten zu den anderen Specs des Programms**: 026 ersetzt den Spieltag-Bildschirm (Tafel, „Zum Spieltag“ bleibt bis dahin der Wortlaut des Zurückknopfs); 027 ersetzt Namens- und Bestätigungsblatt durch das Tickern-Blatt und macht aus „Zum Spieltag“ den Pfeil „‹ Spieltag“, die Statuszeile bleibt unter der Kopfzeile; 028 verlegt den Einstieg „Spiel übernehmen“ ins Spielmenü und übernimmt den Wortlaut aus US6 sowie die Weg-Änderung aus F6. Der Name im Tickern-Blatt (027) ersetzt die Namensabfrage in US5 (F13).
- Fiktive Namen in Tests und Beispielen: Max, Ben, Tom, Leo, Maxi, Paul.
