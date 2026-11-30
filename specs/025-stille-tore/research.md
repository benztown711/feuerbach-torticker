# Research: Stille Tore verhindern (Spec 025)

Gesichtet am 29.11.2026 (Stand `main` nach Spec 024): `relay/src/spieltag.ts`, `src/platform/relay.ts`, `live-sender.ts`, `live-receiver.ts`, `live-watch.ts`, `live-open.ts`, `live-setup.ts`, `parent-ticker.ts`, `src/domain/live-board.ts`, `live-parent.ts`, `live-spieltag.ts`, `live-snapshot.ts`, `live-link.ts`, `message-slot.ts`, `export.ts`, `types.ts`, `src/ui/screens/game.tsx` (Ausschnitte), `src/ui/components/live-pill.tsx`, `start-offers.tsx`, `ticker-sheets.tsx`, `share-sheet.tsx`, `tests/e2e/relay.ts`, `vite.config.ts`, `scripts/check-bundle-size.ts`. Ein Wegwerf-Experiment im Scratchpad (R-08).

Ergebnis vorab: **Beide Machbarkeitsfragen sind belegt.** Die Echo-Prüfung (FR-F18 bis FR-F24) und „Live schalten“ eines laufenden lokalen Spiels (FR-F11) gehen ohne Änderung an `relay/` und am Nachrichtenformat. Die Rückfallwege FR-F17 und FR-F25 werden **nicht** gebraucht und nicht gebaut. Ein harter Engpass ist das Bundle-Budget (R-09).

## R-01 Echo-Prüfung auf dem tickernden Handy (Plan-Auftrag 1, F19, FR-F25)

**Frage**: Empfängt das tickernde Handy (Eltern über den Link, Trainer) sein eigenes Echo vom Dienst und kann es denselben Filter wie jedes Dashboard anwenden, ohne Dienständerung?

**Befunde**

- Der Dienst verteilt jede angenommene Schreibanfrage an **alle** offenen WebSockets des Spieltag-Objekts (`relay/src/spieltag.ts:128-134`, Schleife über `this.ctx.getWebSockets()`). Gesendet wird per HTTP-POST (`src/platform/relay.ts:45-52`), nicht über den Socket; der eigene Socket ist also nicht ausgenommen. Neue Verbindungen bekommen mit `hello` alle gespeicherten Zeilen nach `since` (`relay/src/spieltag.ts:92-104`).
- Der Spielbildschirm baut für jedes nicht beendete Spiel eines gekoppelten bzw. tickernden Handys eine eigene Verbindung auf: `watching` (`src/ui/screens/game.tsx:254`), `watchGame` (`game.tsx:255-281`, `src/platform/live-watch.ts:123-158`). `receiverFor` (`live-watch.ts:34-44`) erzeugt denselben `LiveReceiver` wie jedes Dashboard (`src/platform/live-receiver.ts:283-298`) mit `openMessage` (`src/platform/live-open.ts:57-78`, setzt `parent: true` bei Eltern-Zertifikat) und `applySnapshot(..., opened.parent === true)` (`live-receiver.ts:256-257`).
- Der Filter steht in `applySnapshot` (`src/domain/live-board.ts:227-229`: `if (parent && !parentAllowed(board.config, snap.team)) return board;`, `parentAllowed` in `src/domain/live-parent.ts:97-98`). Der Spielbildschirm wendet ihn also schon heute auf sein eigenes Echo an; Trainer-Stände (ohne Eltern-Zertifikat) gehen immer durch.
- Weil `receiverFor` `onConfig` setzt, holt der Empfänger des Spielbildschirms beim Verbinden **alles** (`since` = undefined, `live-receiver.ts:150-153`), also auch die jüngste `cfg`-Zeile. `state.loaded` wird true, sobald `hello` samt aller darin gelieferten Meldungen geprüft ist (`live-receiver.ts:163-171`); der Wert wird in dieser Sitzung nicht zurückgesetzt.

**Welche Konfiguration kennt das Eltern-Handy, wie aktuell?**

| Quelle | Wo | Aktualität |
|---|---|---|
| `Settings.liveTicker.config` | gesetzt nur in `becomeTicker` (`src/platform/parent-ticker.ts:58-74`); `adoptReceived` übernimmt nur in `Settings.live` (`src/platform/live-setup.ts:352-359`) | **veraltet**: Stand von „Los geht’s“. Der Sender baut daraus seinen Spieltag (`src/platform/live-sender.ts:388-389`, `tickerSpieltag` nur mit erlaubten Mannschaften, `live-parent.ts:107-116`) und sendet deshalb nach „aus“ weiter; die Dashboards verwerfen still. |
| gemerkter Stand im Gerät | `localStorage` `torticker-live:<topic>:<orgPub>` (`live-receiver.ts:97-125`), gemeinsam mit der Eltern-Ansicht | Stand der letzten Verbindung (Spielbildschirm oder Eltern-Ansicht); nach Neustart ohne Netz alt. |
| Startwert | `configOf(live.config)` = `liveTicker.config` (`live-watch.ts:43`, `live-receiver.ts:218-222`) | wie `liveTicker.config`. |
| laufende Verbindung des Spielbildschirms | `hello` mit der jüngsten `cfg`-Zeile, danach jede neue Konfiguration sofort als `msg` (Broadcast) | aktuell, solange verbunden: Änderungen kommen binnen 1 bis 2 Sekunden (Spec 024 US4-S2 verlangt höchstens 10 Sekunden). Ohne Netz: unbekannt. |

Heute nutzt der Spielbildschirm die Konfiguration aus der Verbindung schon für den Hinweis „ausgeschaltet“ (`game.tsx:284-292`), allerdings nur, solange `liveKey` gesetzt ist.

**Entscheidung**

- Echo-Prüfung im Spielbildschirm über die bestehende Verbindung (`watchGame`). **FR-F25 entfällt.** Keine Änderung an `relay/`, an `relay-protocol.ts` oder am Live-Stand.
- „Konfiguration bekannt“ = `loaded` des Empfängers dieses Spielbildschirms ist true (in dieser Sitzung vom Dienst erhalten, F1, Begriff „Konfiguration bekannt“). Gemerkte Werte (Gerätespeicher, `liveTicker.config`) zählen nie als bekannt. `GameWatch` bekommt dafür `loaded()` und `entry(gameId, team)` (kleine Erweiterung in `live-watch.ts`).
- „Echo gesehen“ = der Stand dieses Spiels im Board des Spielbildschirms hat `snap.sentAt` ≥ dem Zeitpunkt, an dem der **aktuelle Inhalt** zum ersten Mal bestätigt wurde (R-05). Vergleich über die Sendezeit statt über den Inhalt, weil der Sender sehr lange Spiele ohne Namen schickt (`live-sender.ts:245-258`) und das Echo dann inhaltlich abweicht.
- „Sichtbar“ zusätzlich nur, wenn bei Eltern-Handys `parentAllowed(board.config, team)` gilt (dieselbe Funktion wie der Filter). Bei Trainer-Handys gilt der Filter nicht (FR-F33).
- Die Zuordnung Spiel → Mannschaft für die Statusberechnung erfolgt über `config.m` (Name, normalisiert), nicht über `tickerSpieltag`, weil dort ausgeschaltete Mannschaften fehlen (sonst wäre „verworfen“ nicht erkennbar).

**Alternatives considered**: Bestätigung über die Antwort `200 {seq}` des Dienstes (sagt nichts über den Filter, F1); eigener Rückkanal im Dienst (Stopp-Grund, Konzept); Prüfen in der Eltern-Ansicht statt im Spielbildschirm (zweite Verbindung, zu spät sichtbar).

## R-02 Lokales Spiel nachträglich live schalten (Plan-Auftrag 2 und 3, F11, F19, FR-F17)

**Frage**: Kann ein laufendes lokales Spiel (Stand, Uhr, Tore) über einen eingefügten Link für Eltern live gehen, ohne Dienständerung? Was passiert mit dem Planspiel (Spec 015)?

**Befunde**

- Ein Link für Eltern ist ein Zuschauer-Link (`findLink`, `src/domain/live-link.ts:166-169`, Art `view`). Mit ihm baut ein `LiveReceiver` das Board auf; die `cfg`-Meldung enthält das vom Organisator signierte Eltern-Paket (`live-receiver.ts:259-262`, `applyKit`). `canTick` prüft Paket, signierte Konfiguration und „Eltern dürfen tickern“ (`parent-ticker.ts:42-46`).
- `becomeTicker` (`parent-ticker.ts:58-74`) speichert `Settings.liveTicker` und startet den Sender; auf einem Handy mit Trainer-Kopplung bricht es ab (`parent-ticker.ts:60`), passend zu F9.
- Der Sender ordnet jedes Spiel über den normalisierten Namen der eigenen Mannschaft zu (`liveTeamFor`, `src/domain/live-spieltag.ts:396-400`) und sendet bei jeder Änderung (`onGameWrite` → `handle`, `live-sender.ts:131-174`, `412-413`). `buildSnapshot` überträgt die ganze Uhr (`clockEvents` mit Zeitstempeln) und alle Tore. Die Sperre für „vor der Kopplung beendet“ gilt nur für beendete Spiele (`live-sender.ts:151`); `tickerSpieltag` setzt `createdAt: 0` (`live-parent.ts:115`). Ein laufendes Spiel mit älterem `createdAt` wird also gesendet.
- Der Dienst nimmt Spiel-Meldungen mit Eltern-Zertifikat an (`relay/src/spieltag.ts:141-150`); die Dashboards nehmen sie für erlaubte Mannschaften an (`live-board.ts:227-229`).
- Torschützen eines Handys ohne Kopplung verweisen auf den eigenen Kader (`kind: 'player'`); in der Eltern-Fassung zeigt der Spielbildschirm aber die Kader-Kopie (`game.tsx:294`), eigene Kennungen würden dort nicht aufgelöst.

**Entscheidung (Mechanik, F11)**: **Dasselbe Spiel weitersenden**, kein neues Spiel wie bei „Spiel übernehmen“.

1. Blatt prüft den Link mit einem eigenen Empfänger (`newReceiver(view)`, `whenSettled(5000)`, wie die Eltern-Ansicht), danach `canTick`, `runningElsewhere` (FR-F13) und Ticker-Name.
2. „Live schalten“ (neu `switchLive` in `parent-ticker.ts`): `becomeTicker(view, board)`; dann das Spiel mit derselben Kennung speichern: `ownTeam` = Name der gewählten Mannschaft aus `config.m`, `live: true`, `localOnly` entfernt, Torschützen aus dem eigenen Kader als Freitext (`kind: 'text'`, wie `takeoverGame` mit `textScorers`, Spec 024 R-E5). Stand, Uhr, Tore bleiben (Constitution V: Zeitstempel, kein Zähler; die Restzeit springt nicht).
3. Der Sender sieht die Änderung über `onGameWrite` und sendet sofort; der Spielbildschirm wechselt auf die Eltern-Route `#/live/<Link-Daten>/spiel/<id>` (Spec 024 FR-E15, US5-S7).
4. Ist der Spieltag schon bekannt (`Settings.liveTicker`, FR-F16), startet das Blatt mit dieser Verbindung; „Live schalten“ übernimmt die dann aktuelle signierte Konfiguration (auch nach „wieder an“, US4-S8).

**FR-F17 entfällt** (Rückfallweg nicht nötig).

**Planspiel (Spec 015, Plan-Auftrag 3)**: Das lokale Spiel behält seine Kennung, ist also mit keinem Planspiel verknüpft. Das Board zeigt je Mannschaft **eine** Karte; ein laufendes Spiel ist deren Hauptspiel (`teamCard`, `live-board.ts:641-689`, `states.find((s) => s.live)`). Eine doppelte Karte entsteht nicht. Ein unverknüpftes Planspiel derselben Mannschaft von heute kann aber als Zeile „Danach …“ (heute) bzw. ab 026 als „Gleich“-Zeile stehen bleiben. Das ist derselbe Fall wie bei Spec 024 „Spiel fehlt? Selbst tickern“ und kein neuer Fehler. Umschlüsseln des Spiels auf die Planspiel-Kennung würde Löschen und Neuanlegen im Gerätespeicher bedeuten (Stopp-Grund „Risiko für gespeicherte Daten“) und wird nicht gemacht. **Hinweis an 026**: Planspiele von heute, deren Mannschaft gerade ein laufendes Spiel gegen denselben (normalisierten) Gegner hat, nicht als „Gleich“ zeigen.

**Doppelung (FR-F13, Edge Case „zwei Handys mit Link“)**: vor „Live schalten“ `busyWith` (`parent-ticker.ts:77-79`, `runningElsewhere`); „Trotzdem live schalten“ ergibt zwei Spiele derselben Mannschaft wie Spec 024 US3-S3.

**Alternatives considered**: neues Eltern-Spiel aus dem lokalen anlegen und das alte löschen (zwei Spiele bzw. Löschen, F11 schließt Datenverlust aus); Planspiel-Kennung übernehmen (Umschlüsseln, s. o.).

## R-03 Lauschen nach dem Schlusspfiff, Nachsenden nach Neustart, Zeitgrenzen (Plan-Auftrag 4)

**Lauschen nach dem Schlusspfiff (F15, FR-F24)**: Heute endet die Verbindung mit dem Schlusspfiff (`watching` in `game.tsx:254`). **Entscheidung**: `watching` bleibt nach dem Schlusspfiff wahr, solange der Ticker-Status des Spiels nicht „sichtbar“ (Rang 7) oder „verworfen“ (Rang 2) ist und der Spielbildschirm offen bleibt; danach trennt die Verbindung wie bisher. Der Sender sendet beendete Spiele ohnehin weiter (`handle` → `accept`).

**Wartende Tore nach Neustart (US3-S9)**: Das Spiel steht im Gerätespeicher (IndexedDB); die Warteschlange des Senders liegt nur im Speicher (`live-sender.ts:73`, `stop` leert sie, `336`). Beim Start sendet `startLiveSender` das jüngste offene Spiel und vorbereitete Spiele erneut (`live-sender.ts:415-418`), **nicht aber ein beendetes Spiel**, dessen Endstand vor dem Neustart nicht mehr hinausging. Außerdem kennt nach dem Neustart niemand mehr S (zuletzt gespeicherter Stand) und n.

**Entscheidung**:
- Der Sender merkt je Spiel einen **Bestätigungs-Eintrag** im Gerätespeicher (`localStorage` `torticker-ack:<gameId>`, siehe `data-model.md`): Inhaltsschlüssel, Zeitpunkt der ersten Bestätigung dieses Inhalts, Tor-Kennungen und Stand des bestätigten Stands, dazu die Tor-Kennungen des zuletzt im Spieltag gesehenen Stands. Kein neues Feld am Spiel: ein Schreiben am Spiel löste über `onGameWrite` erneut den Sender aus.
- Beim Start schickt der Sender zusätzlich jedes heute gespielte, gesendete Spiel, dessen aktueller Inhalt vom Bestätigungs-Eintrag abweicht (auch beendete). Einträge älter als 48 Stunden oder ohne Spiel räumt der Start weg.
- Ohne Netz nach dem Neustart entsteht die Statuszeile sofort aus dem Eintrag (S, n, Marken „wartet“), FR-F24.

**Zeitgrenzen (F3, FR-F20)**: 30 Sekunden = bestehendes `WAIT_AFTER_MS` (`live-sender.ts:17`, `status` `308-315`), gemessen ab `pending.since` (erste noch offene Änderung). 20 Sekunden (Echo fehlt) ab der ersten Bestätigung des aktuellen Inhalts, 60 Sekunden („eben bestätigt“) ab dem ersten Echo des aktuellen Inhalts; beide neu als Konstanten in `src/domain/ticker-status.ts`. Die Werte der Spec bleiben unverändert.

**Nachsenden (FR-F28, SC-025-04)**: Wiederholung heute 5, 10, 20, 30 Sekunden (`RETRY_MS`, `live-sender.ts:19`, `292-297`), danach alle 30 Sekunden: nach der Rückkehr des Netzes spätestens nach 30 Sekunden. Zusätzlich löst das Ereignis `online` sofort einen Versuch aus (neue optionale `SenderDeps.online`). „Genau einmal“: der Sender schickt je Spiel nur den jüngsten Stand (eine Zeile je Spiel beim Dienst, `slot`), Tore sind im Stand enthalten, nichts kann doppelt zählen. SC-025-04 ist damit bestätigt.

**Netzzustand (Plan-Auftrag 4)**: Heute wertet die App ihn nirgends aus (kein `navigator.onLine` im Code). **Entscheidung**: neues dünnes Modul `src/platform/net.ts` mit `navigator.onLine` und den Ereignissen `online`/`offline`; „Das Handy meldet kein Netz“ = `navigator.onLine === false` (Rang 3, sofort, SC-025-04 „binnen 1 Sekunde“). Netz, aber keine Bestätigung = Rang 4 nach 30 Sekunden (Captive Portal, Hallen-WLAN ohne Internet, Dienst gestört). Playwright schaltet beides mit `context.setOffline()` (Rang 3) bzw. der Attrappe `relay.fail` (Rang 4).

**Herzschlag und Rückkehr in die App (F16)**: `resendActive` stellt alle 3 Minuten und beim Zurückkehren denselben Inhalt erneut ein (`live-sender.ts:98`, `222-229`). Der Status vergleicht deshalb Inhaltsschlüssel (Live-Stand ohne `sentAt`): eine offene Sendung mit demselben Inhalt wie der bestätigte gilt nicht als „wartet“. Die Zeile flackert nicht.

**Konfiguration „aus“ während das Eltern-Handy offline ist (US4-S5)**: Nach der Rückkehr stellen Sender und Empfänger unabhängig voneinander neu Verbindung her. Liefert der Sender vor der neuen Konfiguration noch einmal, verwirft jedes Dashboard (auch der eigene Empfänger) den Stand (FR-E03), denn die `cfg`-Zeile liegt beim Dienst vor der neuen Spielzeile. Sichtbar wird nichts; die Anzeige wechselt beim Eintreffen der Konfiguration zu Rang 2. Eine Sperre im Sender bis zum Eintreffen der Konfiguration wird nicht gebaut (zusätzliche Kopplung zweier nebenläufiger Verbindungen ohne sichtbaren Nutzen). Siehe Analyse-Befund A-03 in `plan.md`.

## R-04 „Lokales Spiel“ auf der Home-Bildschirm-App ohne Link (Plan-Auftrag 4, F7)

**Befund**: Safari und die Home-Bildschirm-App haben getrennte Speicher (Spec 006, G-3); die Home-Bildschirm-App hat dann weder `Settings.live` noch `Settings.liveTicker` (`src/domain/types.ts:240`). `isStandalone()` (`src/platform/storage.ts:13-16`) ist für die Erkennung nicht nötig.

**Entscheidung**: „lokal“ ist rein aus Daten bestimmbar und braucht keinen Link: ein nicht beendetes Spiel ist lokal, wenn dieses Handy es nicht sendet. „Sendet“ heißt: `liveSender()?.covers(game)` und `game.live !== false` und nicht übernommen (`liveHandedOver`), auf Eltern-Handys zusätzlich die Mannschaft über `config.m` zuordenbar. Ausnahmen nach F7: übernommen (Rang 1), Eltern-Handy mit Mannschaft in `x` und bekannter Konfiguration (Rang 2) sowie Eltern-Spiel, das wegen „aus“ nicht mehr sendet, solange die Konfiguration unbekannt ist (Rang 3, US4-S6, R-04a). Bewusst lokal: `game.live === false` (Trainer, „Nicht live senden“ bzw. `livePrivate`) oder neu `game.localOnly === true` („Nur auf diesem Handy lassen“, ab US5). Die Berechnung liegt als reine Funktion in `src/domain/ticker-status.ts` (100 % Branch-Coverage).

**R-04a „aus“ bei unbekannter Konfiguration**: Ein Eltern-Spiel, dessen Mannschaft in `liveTicker.config` als „aus“ gemerkt ist (R-06) und dessen Konfiguration in dieser Sitzung noch nicht ankam, zeigt Rang 3 („Kein Netz …“), weder „verworfen“ noch das Band (US4-S6, FR-F31). Mit der Konfiguration folgt Rang 2 (noch aus) oder das Band „lokal“ (wieder an).

## R-05 Bestätigung und Statusquelle im Sender (FR-F18, FR-F21)

**Befund**: `publish` liefert true bei 200, 204 (älter als gespeichert) und endgültiger Ablehnung (4xx außer 408/429), false bei fehlendem Netz, 429, 408, 5xx (`relay.ts:40-52`). Der Sender kennt den Stand, den er gerade bestätigt bekam (`flush`, `live-sender.ts:270-285`).

**Entscheidung**: Der Sender bekommt `progress(gameId)`: `{ pending: { key, since } | null, ack: AckRecord | null }`. Bei `ok` schreibt er den Bestätigungs-Eintrag (nur, wenn der Inhalt neu ist; sonst bleibt `firstAt`). Eine endgültige Ablehnung erscheint wie „gesendet“; das fehlende Echo zeigt nach 20 Sekunden „noch nicht im Spieltag bestätigt“ (ehrlich, F1). `status()`/`statusFor()` und `LiveStatus` bleiben für `live-overview`-Nutzer bestehen, das Kennzeichen `LivePill` entfällt (F6).

## R-06 Verworfen: Senden beenden ohne Grabstein (FR-F29, US4-S4, US4-S8)

**Befund**: „Nicht live senden“ (`game.live = false`) schickt einen Grabstein `off` (`src/domain/live-snapshot.ts:141`), der das Spiel von allen Dashboards nimmt. Spec 024 US4-S2 verlangt aber, dass der letzte Stand stehen bleibt; Spec 024 US4-S4: nach „wieder an“ sendet das Spiel nicht von selbst.

**Entscheidung**: Bei bekannter Konfiguration mit Mannschaft in `x` übernimmt der Spielbildschirm die jüngere signierte Konfiguration in `Settings.liveTicker.config` (neu `adoptTickerConfig` in `parent-ticker.ts`, nur bei größerem `iat` und nur, wenn sie Mannschaften **ausschaltet**). `startLiveSender` baut den Spieltag neu; `updateLive` vergisst Spiele ausgeschalteter Mannschaften ohne Grabstein (`live-sender.ts:110-117`). Wird wieder eingeschaltet, übernimmt das Handy das nicht von selbst: das Spiel ist lokal (Band, US4-S8) und geht über „Eltern-Link einfügen“ → „Live schalten“ (Spieltag bekannt, FR-F16) mit allen Toren weiter. Damit gilt der erste Zweig von FR-F32 („sendet nicht von selbst weiter“), passend zu Spec 024 US4-S4.

## R-07 Name in Rückfragen (US6, FR-F34, FR-F35)

**Befund**: Alle Stellen kennen den Tickernden schon: Start-Rückfrage über `TakeoverOffer.entry.snap.by/tr` (`src/ui/components/start-offers.tsx:177-180`), „Neues Spiel“ über `RunningGame.entry` (`src/ui/screens/new-game.tsx:820-830`), Vormerkung über `holder.name` (`src/ui/screens/spielplan.tsx:815`), abgelöstes Handy über `handedBy` (`game.tsx:593-599`), Karten-Rückfrage der Eltern über `TakeoverSheet` (`src/ui/components/ticker-sheets.tsx:130-172`, Aufruf `live-dashboard.tsx:979-993`).

**Entscheidung**: eine Funktion `tickerWho(t: Ticker | null): string | null` in `src/domain/live-parent.ts` (Name, „Trainer <Name>“, „Trainer“, null = Rückfall „Ein anderes Handy“) und die Wortlaute je Zeile der Tabelle FR-F35 als reine Funktionen in `src/domain/takeover-text.ts`. `live-dashboard.tsx` ändert sich nur am Aufruf von `TakeoverSheet` (Zeile 2: `who` ohne Rückfall, neue Eigenschaft `team`); den Rest trägt `ticker-sheets.tsx`.

## R-08 Platz auf dem iPhone SE (FR-F19, FR-F37, Spec 019 US3-S4/S5)

**Experiment** (Scratchpad, nicht im Repo): 019 US3-S4 nachgestellt (375 × 667, Karten, Wechsel und Lesezeichen an, drei Tore), ein Block von 56, 72 bzw. 88 px direkt unter die Kopfzeile eingefügt. Ergebnis: kein Seiten-Scroll (`scrollHeight` 667), beide Torzeilen ganz sichtbar, Tor-Knöpfe 150 px hoch, Unterkante bei 620, 636 bzw. 652 px. 019 US3-S5 (393 × 852): Tor-Bereich unverändert 281 px. Reserve bis zur Bildschirmkante ab 88 px Band nur noch 15 px.

**Entscheidung**: Band bei Standardschrift höchstens 88 px hoch (Text links, Knopf rechts in einer Zeile, ab 200 % untereinander, US1-S13); Statuszeile höchstens 64 pt (F23, Entscheidung Atti 30.11.2026; vorher 56 px) (FR-F19). Die bestehenden Tests 019 US3-S4/S5 und `us2-layout-se.spec.ts` bleiben unverändert und müssen mit Band grün bleiben (kein Abschwächen). Die Meldebänder „wartet“ und „aus“ liegen im bestehenden Meldeplatz über den Tor-Knöpfen und brauchen keinen zusätzlichen Platz.

## R-09 Bundle-Budget (Qualitätstor < 60 KB gzip)

**Messung** (`npm run build && npm run budget`, 29.11.2026): **59,8 KB** von 60 KB (Hauptbundle 52,6 KB plus vier geteilte Teile). Der Spielbildschirm und `live-sender.ts` liegen im Hauptbundle (`src/ui/app.tsx:8`, `live-pill.tsx:3`).

**Entscheidung**:
- Neue Oberfläche (Band, kleine Kennzeichnung, Statuszeile, Bänder „wartet“/„aus“) in ein nachgeladenes Modul `src/ui/components/ticker-ui.tsx`, vom Spielbildschirm beim Öffnen vorab geladen (Muster `share-sheet`, `game.tsx:183`). Das Blatt „Eltern-Link einfügen“ ist ein eigenes nachgeladenes Modul. Alle Teile liegen im Precache des Service Workers (`vite.config.ts:63`), also offline verfügbar.
- Im Hauptbundle bleiben nur: `localKind`/Wortlaut des Meldebands (wenige Zeilen in `ticker-status.ts`, damit das Band ohne Wartezeit entscheidbar ist), die Marken-Anzeige in `goal-list.tsx`, der Ladehaken. `LivePill` und `useLiveStatus` fallen weg (F6), das gibt Platz frei.
- **Nachtrag 30.11.2026**: „Neues Spiel“ (`src/ui/screens/new-game.tsx`) wird über den bestehenden `Lazy`-Mechanismus in `src/ui/app.tsx` nachgeladen (`loadNewGame`), nicht mehr im Einstieg. Messung Einstiegsbundle (gzip): **61 249 B auf rund 57 050 B** (Budget 61 440 B, `npm run budget`: 55,7 KB von 60 KB). Der Teil liegt im Precache (`globPatterns` in `vite.config.ts` erfasst `**/*.js`); belegt durch den Offline-Test „R-09 Neues Spiel offline“ in `tests/e2e/offline.spec.ts`. Kein sichtbares Verhalten, keine Hilfe-Änderung.
- Jeder PR misst das Budget (`npm run budget`) in seiner letzten Aufgabe. Liegt es über 60 KB: weitere Teile des Spielbildschirms nachladen (z. B. `LiveOthers`), **nie** das Budget erhöhen. Bleibt es trotzdem darüber, ist das eine Eskalation an den Orchestrator (kein Stopp-Grund nach Abschnitt 7, aber blockierend).

## R-10 Testwerkzeuge (SC-025-08)

- Dienst-Attrappe `tests/e2e/relay.ts` (`FakeRelay`) bekommt einen Schalter `echo = false`: Schreibanfragen annehmen und speichern, aber nicht an offene Verbindungen verteilen („Echo bleibt aus“, US2-S6, SC-025-02). Alles andere wie bisher. „Dienst antwortet nicht“ = bestehendes `fail` bei weiter gemeldetem Netz (Rang 4); „Kein Netz“ = `context.setOffline(true)` (setzt `navigator.onLine`, Rang 3).
- Zeitgrenzen mit `page.clock` (bestehende Helfer `forward`, `later`), keine echten Wartezeiten.
- Zwei Browser-Kontexte für Tickernden und Zuschauer (Muster `eltern-tickern.spec.ts`, `openViewer`).

## R-11 Meldeband nach dem Tor (F17, FR-F05, FR-F22)

**Entscheidung**: Text aus einer reinen Funktion `goalFlash(game, goal, players, sentence)` in `ticker-status.ts`: „Tor <Torschütze oder Mannschaft>, <Heim:Gast>. <Satz>“. Mannschaft = Kurzform der eigenen Mannschaft (`ownShort`, wie heute) bzw. Gegnername. Bewusst lokal ohne Satz. PR 1 führt das neue Format für alle Spiele ein (lokal mit „Nur auf diesem Handy.“, sonst ohne Satz); PR 2 ergänzt die Sätze der Stufen. Karten, Wechsel und Lesezeichen behalten ihre Meldung.

## R-12 Kein Bedarf an neuen Abhängigkeiten

Alles mit Bordmitteln (Preact, Web-APIs `navigator.onLine`, `localStorage`). Keine neue Laufzeit-Abhängigkeit, kein Eintrag nötig.

## R-13 Nachgeladene Teile nach einem Fehlschlag (Review PR #113)

**Befund** (CI WebKit, Traces): Schlägt der dynamische Import eines nachgeladenen Teils fehl (503 bzw. Abbruch), merkt sich WebKit den Fehlschlag unter der Adresse des Teils: weder ein erneutes `import()` noch ein Neuladen der Seite fragt ihn neu an (im ganzen Test nur eine Anfrage). Chromium fragt beim nächsten `import()` neu an. Im Betrieb liegen alle Teile im Precache des Service Workers (R-09), ein Fehlschlag ist also selten (z. B. unterbrochenes Update), auf echten iPhones aber ohne neue Adresse nicht mehr zu beheben.

**Entscheidung**: Der erste Versuch bleibt der normale Import (ohne Query, Precache und offline wie bisher). Jeder weitere Versuch (automatisch alle 2 Sekunden und mit „Neu laden“) lädt den gebauten Teil unter neuer Adresse `<Teil>?r=<n>`; eine neue Adresse ist für WebKit ein neues Modul und eine neue Anfrage. Die Adresse des gebauten Teils schreibt ein kleines Build-Plugin in `chunk-map.json` (nicht im Precache, ein neuer Versuch braucht ohnehin Netz); fehlt die Liste (Entwicklung) oder das Netz, gilt wieder der normale Import. „Neu laden“ startet diesen Versuch sofort und lädt die Seite nicht neu. Der E2E-Test sperrt die erste Adresse dauerhaft (wie WebKit) und lässt nur die neue Adresse durch.
