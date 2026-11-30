# Data Model: Stille Tore verhindern (Spec 025)

Ergänzt `specs/006-live-spieltag/data-model.md` und `specs/024-eltern-tickern/data-model.md`. Nachrichtenformat und Dienst bleiben unverändert (research.md R-01, R-02).

## Gespeichert

| Ort | Feld | Typ | Bedeutung | PR |
|---|---|---|---|---|
| `Game` (`src/domain/types.ts`) | `localOnly?` | `true` | „Nur auf diesem Handy lassen“ (F8, FR-F06, FR-F14): bewusst lokal, gilt nur für dieses Spiel; fällt bei „Live schalten“ weg. Optional, ältere Sicherungen ohne Feld bleiben gültig; `isGame` in `src/domain/export.ts` prüft `v.localOnly === undefined \|\| v.localOnly === true`. Der Sender sendet ein Spiel mit `localOnly` nie (wie `livePrivate`). | 3 |
| `Settings.liveTicker.config` | (besteht) | `SignedData` | wird zusätzlich von `adoptTickerConfig` auf eine jüngere, Mannschaften ausschaltende Konfiguration gesetzt (R-06) und von „Live schalten“ auf die aktuelle (R-02). | 2, 3 |
| `Settings.tickerName` | (besteht) | `string` | von FR-F10 im Blatt gesetzt (2 bis 20 Zeichen, `checkTickerName`). | 3 |
| `localStorage` `torticker-ack:<gameId>` | `AckRecord` (JSON) | siehe unten | Bestätigungs-Eintrag des Senders je Spiel (R-03, R-05); Fehler beim Schreiben werden ignoriert (privates Surfen), dann fehlt nach einem Neustart nur S. | 2 |

### AckRecord

| Feld | Typ | Regel |
|---|---|---|
| `key` | `string` | Inhaltsschlüssel des zuletzt bestätigten Live-Stands (`tickerKey`): `JSON.stringify` des Stands ohne `sentAt` und ohne Namen, dazu die Verweise auf Torschützen und Vorlagen (Namen liest der Sender aus dem Kader, der sich ohne neue Sendung ändern kann). |
| `firstAt` | `number` | Sendezeit (`snap.sentAt`) der ersten Bestätigung dieses Inhalts; ändert sich nicht bei Herzschlag oder Wiederholung (F16). |
| `ackAt` | `number` | lokale Zeit dieser ersten Bestätigung (Start der 20-Sekunden-Grenze). |
| `goals` | `string[]` | Kennungen der nicht entfernten Tore im bestätigten Stand (Reihenfolge wie im Spiel). |
| `score` | `[number, number]` | bestätigter Stand Heim:Gast (S). |
| `seenGoals` | `string[]` | Tor-Kennungen des zuletzt im Spieltag gesehenen Stands (für „sichtbar“ an früheren Toren, F4). |
| `seenAt` | `number \| null` | lokale Zeit des ersten Echos des aktuellen Inhalts (Start der 60-Sekunden-Grenze „eben bestätigt“). |
| `at` | `number` | letzte Änderung; Einträge älter als 48 Stunden oder ohne Spiel löscht der Senderstart. |

## Abgeleitet (nicht gespeichert, `src/domain/ticker-status.ts` bzw. nachgeladen `src/domain/ticker-view.ts` für `tickerView` (Bundle-Budget, R-09), 100 % Branch-Coverage)

### Eingabe `TickerInput`

| Feld | Typ | Herkunft |
|---|---|---|
| `game` | `Game` | Spielbildschirm |
| `device` | `'parent' \| 'trainer' \| 'none'` | `Settings.live` → trainer; sonst `Settings.liveTicker` → parent (gleich welche Route); sonst none |
| `sending` | `boolean` | `liveSender()?.covers(game)` und `game.live !== false` und nicht `localOnly` |
| `team` | `string \| null` | Kurzlabel der Mannschaft über `config.m` bzw. `Settings.live.teams` (auch für ausgeschaltete Mannschaften) |
| `handedOver` | `boolean` | `game.liveHandedOver && game.live === false` |
| `handedBy` | `Ticker \| null` | `onTakenOver` (Spec 024 FR-E12) |
| `config` | `'unknown' \| 'allowed' \| 'off'` | `GameWatch.loaded()` und `parentAllowed(board.config, team)`; Trainer immer `allowed`, sobald geladen |
| `rememberedOff` | `boolean` | Eltern: Mannschaft fehlt in `tickerSpieltag(liveTicker)` (R-04a) |
| `online` | `boolean` | `src/platform/net.ts` |
| `pending` | `{ key: string; since: number } \| null` | `LiveSender.progress()` |
| `ack` | `AckRecord \| null` | `LiveSender.progress()` |
| `echoAt` | `number \| null` | `snap.sentAt` des Stands dieses Spiels im Board des Spielbildschirms |
| `currentKey` | `string` | Inhaltsschlüssel des aktuellen Spiels (wie im Sender) |
| `tickerName` | `string` | Eltern: `Settings.tickerName`; Trainer: `Settings.trainerName` |
| `now` | `number` | lokale Zeit |

### Ausgabe `TickerView`

| Feld | Typ | Werte |
|---|---|---|
| `kind` | `'local' \| 'localChosen' \| 'status' \| 'none'` | Band, kleine Kennzeichnung, Statuszeile, nichts (beendet, ohne Status) |
| `rank` | `1..7 \| null` | Statusmodell der Spec (abgelöst, verworfen, kein Netz, Dienst antwortet nicht, wird gesendet, gesendet, sichtbar) |
| `line1`, `line2` | `string` | Wortlaute laut Statusmodell; `<S>`, `<n>`, `<Stand>` in Heim:Gast |
| `tone` | `'alert' \| 'neutral'` | Rang 1 bis 4 `alert` (`rot-hell`), sonst neutral |
| `marks` | `Record<goalId, GoalMark>` | `'wartet' \| 'gesendet' \| 'sichtbar' \| 'nicht sichtbar' \| 'nur hier'`; „sichtbar“ nur am jüngsten Tor (F4); zurückgenommene Tore ohne Marke |
| `sentence` | `string` | Satz für das Meldeband (FR-F22): „Wird gesendet.“, „Gesendet.“, „Im Spieltag sichtbar.“, „Wartet, kein Netz.“, „Nicht im Spieltag.“, „Nur auf diesem Handy.“ oder leer (bewusst lokal) |
| `band` | `'waiting' \| 'waitingService' \| 'off' \| null` | Band über den Tor-Flächen (FR-F27, FR-F30) |
| `waiting` | `number` | n |
| `settled` | `boolean` | Rang 7 oder 2 (beendet die Verbindung nach dem Schlusspfiff, R-03) |
| `announce` | `'polite' \| 'assertive'` | Rang 2 `assertive` (FR-F38) |

Regeln: Rang nach erster zutreffender Zeile (FR-F20). „sichtbar“ nur mit `config` ≠ unknown, `echoAt` ≥ `ack.firstAt` und `ack.key === currentKey` (FR-F18, SC-025-02). Eine offene Sendung mit `pending.key === ack.key` zählt nicht als wartend (F16). n = Tore im Spiel, deren Kennung nicht in `ack.goals` steht.

### Erkannter Spieltag `LinkCheck` (`src/domain/live-switch.ts`, PR 3)

| Feld | Typ | Bedeutung |
|---|---|---|
| `state` | `'checking' \| 'offline' \| 'timeout' \| 'invalid' \| 'trainer' \| 'squad' \| 'gone' \| 'noKit' \| 'allOff' \| 'teamOff' \| 'pick' \| 'busy' \| 'ready'` | Ergebnis nach US5-S2 bis S18 |
| `title`, `teams` | `string`, `string[]` | „Erkannt: <Titel> (<Mannschaften>)“ |
| `choices` | `string[]` | Mannschaften mit „Eltern dürfen tickern“ an (FR-F09) |
| `team` | `string \| null` | automatisch nur bei Namenstreffer (normalisiert, auch Kurzform) |
| `busy` | `{ who: string \| null; score: string; minute: string } \| null` | FR-F13, Zeile 4 FR-F35 |
| `needsName` | `boolean` | FR-F10 |

Übergang „Live schalten“: `liveSwitchGame(game, team, players)` setzt `ownTeam` auf den Namen der Mannschaft aus `config.m`, `live: true`, entfernt `localOnly`, wandelt Torschützen und Karten-Personen aus dem eigenen Kader in Freitext; alles andere (Kennung, `clockEvents`, `goals`, `createdAt`) bleibt.
