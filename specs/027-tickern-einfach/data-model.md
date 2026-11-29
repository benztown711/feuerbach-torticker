# Data Model: Tickern einfach (Spec 027)

Keine neue Tabelle, kein neues Nachrichtenformat. Ein optionales Feld am Tor, drei reine Domain-Funktionen und Zustände der Oberfläche.

## Goal.assistText (neu, optional)

| Feld | Typ | Regel |
|---|---|---|
| `assistText` | `string \| null`, fehlt = keine | Vorname bzw. Kürzel des Vorlagengebers, 1 bis 30 Zeichen (Kader-Kopie höchstens 24); nur an **eigenen** Toren mit Torschützen (Spieler oder Freitext), ohne Elfmeter; nie gleich dem Torschützen (gleicher Text) |

- Entsteht nur auf Eltern-Handys: `setAssist(game, goalId, kaderId)` → `save` → `kaderAsText` setzt `assistText` (Name aus der Kader-Kopie) und lässt `assist` leer.
- `assistLabel(goal, players)` liefert `assistText`, wenn gesetzt, sonst wie bisher den Namen zur Kennung in `assist`.
- Live-Stand: `buildSnapshot` schreibt den Namen in das **bestehende** Feld `assist` (`LiveGoal.assist`). Kein neues Feld.
- Übernahme (`takeoverGame` mit `textScorers`): `assist` aus dem Stand → `assistText`.
- Sicherung (`export.ts`): `assistText` wird nur geprüft, wenn vorhanden (`isStr(x, 1, 30)`). Ältere Sicherungen und ältere App-Versionen bleiben gültig (unbekanntes Feld wird übergangen).
- Migration: keine.

## FreeGameState (`domain/free-game.ts`, rein)

`freeGameState({ plan, game, board, now, timeZone, trainer, online }) → 'free' | 'off' | 'offline' | 'none'`

| Wert | Bedingung (Rangfolge von oben) | Spielseite zeigt |
|---|---|---|
| `none` | kein Planspiel und kein Eintrag, **oder** Spiel nicht heute, **oder** beendet, **oder** Trainer-Handy | weder "Noch niemand tickert" noch Hauptknopf (US1-S8) |
| (jemand tickert) | es gibt einen Stand der Mannschaft/Kennung mit Ticker | keine Lage "frei"; Tickerzeile nach 026 (FR-T05) |
| `off` | Eltern-Tickern für die Mannschaft aus (`parentAllowed` falsch) | "Eltern-Tickern für E1 ist aus. Sprich einen Trainer an." (US1-S6) |
| `offline` | kein Netz bzw. Paket/Konfiguration nicht bekannt (`canTick` falsch) | "Kein Netz. Zum Starten braucht die App kurz Netz, damit nicht zwei Handys dasselbe Spiel tickern." (US1-S7) |
| `free` | alles erfüllt | Block "Noch niemand tickert" und Hauptknopf "Ich tickere dieses Spiel" |

Die Lage gilt **je Spiel**, nicht je Mannschaft (FR-T04).

## StartSheetCase (`domain/free-game.ts`, rein)

`startSheetCase({ allowed, online, busy, planEntryOpen, starting }) → 'form' | 'starting' | 'off' | 'busy' | 'gone' | 'offline'`

| Fall | Zeigt | Knöpfe |
|---|---|---|
| `form` | Titel, Feld (gemerkt oder leer), Kader-Kasten, "Los geht’s" nur mit gültigem Namen (2 bis 20 Zeichen nach dem Kürzen) | "Los geht’s", "Abbrechen" |
| `starting` | "Wird gestartet …", Knopf gesperrt (FR-T38) | , |
| `off` | "Eltern-Tickern für E1 ist aus." + "Sprich einen Trainer an." | "OK" |
| `busy` | "<Name> tickert bereits." (Name hervorgehoben), eingegebener Name bleibt erhalten | "Zuschauen" (Haupt), "Abbrechen", bei "Selbst tickern" "Trotzdem neues Spiel" |
| `gone` | "Dieses Spiel ist nicht mehr frei." (beendet oder abgesagt) | "OK" |
| `offline` | "Los geht’s" nicht wählbar, Zeile unter dem Feld "Kein Netz. …" | "Abbrechen" |

Rangfolge bei mehreren zutreffenden Fällen: `starting` > `gone` > `off` > `busy` > `offline` > `form`. Die Fälle können nach dem Öffnen eintreten (Empfang von Konfiguration bzw. Stand). Name im Feld bleibt über alle Fälle erhalten, wird aber erst mit "Los geht’s" gespeichert (FR-T09).

## ForeignStart (`domain/free-game.ts`, rein)

`foreignStart({ board, team, gameId, me, startedAt, serverNow }) → BoardEntry | null`

Ein fremder Start liegt vor, wenn es einen Stand der Mannschaft gibt (gleiche Kennung oder laufend, nicht beendet, heute), dessen Ticker nicht dieses Handy ist (`by !== me` oder `tr === 1`) und dessen Dienst-Ankunft nicht später als `startedAt` plus 2 Sekunden liegt (research R-T5). Ergebnis: der Eintrag des Gewinners (für den Namen im Blatt) oder `null`.

## OwnGame (`domain/own-games.ts`, rein)

`ownGames(games, sends, board, me) → OwnGame[]` (die 026-Funktion `spieltagView(board, serverNow, { own })` bekommt dieselben Kennungen, damit eigene Spiele nicht zusätzlich unter "Jetzt"/"Gleich" stehen, FR-T31), neuestes zuerst (`createdAt`)

| Variante | Quelle | Bedingung |
|---|---|---|
| `local` | `Game` in der Datenbank | `status !== 'finished'` (Elfmeterschießen nicht fertig zählt als laufend), nicht `liveHandedOver`, `sends(game)` (Eltern-Handy: `live === true`) |
| `lost` | Board-Eintrag | gemerkter Name `me`, `snap.by === me`, `tr !== 1`, laufend oder angelegt, **kein** lokales Spiel mit dieser Kennung (FR-T34, Spec 024 FR-E14) |

`ownTafel(game, players, me, now) → TafelData` (026 `data-model.md`): `tafelOf(buildSnapshot(…), { at: snap.sentAt, serverNow: now, own: true })`, Stand und Phase vom Handy; die Oberfläche setzt Marke "Du tickerst" (`mark` custom), Rahmen (`framed`) und Fuß "Weiter tickern"; ohne "Zuletzt" und ohne "Alle Tore" (FR-T30).

Der Filter des Spieltags (026) blendet "Dein Spiel" nie aus; Spiele aus `ownGames` stehen nicht zusätzlich unter "Jetzt" oder "Gleich" (FR-T31).

## Auswahl-Schritt (Oberfläche, kein neues Datenfeld)

Der Schritt steht in `EditStep` (`goal-steps.ts`): `{ kind: 'scorer' | 'assist', goalId, until? }`. `until` gesetzt = angedocktes Feld mit Countdown; fehlt = Blatt aus der Torliste (FR-T28). Das Feld gehört zu genau einem Tor; ein neues Tor ersetzt den Schritt (US3-S8).

| Zustand | Auslöser | Wirkung |
|---|---|---|
| Schritt 1 offen | Feuerbach-Tor mit Kader | Raster aller aktiven Kinder; Countdown 8 s |
| Schritt 2 offen | Name gewählt (Vorlage immer an auf Eltern-Handys) | Raster ohne Torschützen; Countdown 5 s |
| geschlossen | "Weiß nicht", Name in Schritt 2, "Keine / weiß nicht", "Eigentor Gegner", Ablauf, neues Tor | Rückgängig-Fenster beginnt neu (R-T6) |

## Zustände der Spielseite (026) mit 027-Erweiterungen

`Noch niemand tickert` (Lage `free`/`off`/`offline`) → `<Name> tickert · <Alter>` (sobald ein Stand ankommt, innerhalb von 10 Sekunden, FR-T05) → `Getickert von …` (beendet, nur 026). Das Blatt ist ein Überlagerungs-Dialog der Spielseite; die Spielseite bleibt dahinter sichtbar (US1-S4).
