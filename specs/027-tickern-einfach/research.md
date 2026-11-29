# Research: Tickern einfach (Spec 027)

Gesichtet am 29.11.2026 (Stand `464c057`): `src/ui/screens/game.tsx`, `src/ui/components/{scorer-picker,goal-editor,goal-editor-load,goal-steps,goal-button,ticker-sheets,sheet}.tsx`, `src/ui/screens/{live-dashboard,parent-new}.tsx`, `src/platform/{parent-ticker,live-watch}.ts`, `src/domain/{goals,live-parent,live-snapshot,live-takeover,live-board,viewer-squad,export,help-entries}.ts`, `src/styles/{base,app}.css`, `scripts/{check-bundle-size,check-help}.ts`, `tests/e2e/{eltern-tickern,a11y,visual}.spec.ts`. Die Specs 025 und 026 sind noch nicht umgesetzt; was von ihnen abhängt, steht in `plan.md` unter "Annahmen".

## R-T1 Höhenbudget 375 × 667 pt: 12 Namen oder 9 Namen (Prototyp)

- **Decision**: **12 Namen** ohne Scrollen, **unter der Bedingung**, dass der Eltern-Spielbildschirm die Höhe der nicht vorhandenen Navigationsleiste freigibt (`.game--parent` mit `body:has(.game--parent) { --nav-h: 0px }`) und die Tor-Knöpfe bei offenem Feld eine flache 64-pt-Leiste sind. Ohne die freie Leiste passen nur 9 Namen. Der endgültige Wert wird in PR 3 am echten Bauteil im Profil `iphone-se` (WebKit, CI) bestätigt (Entscheidungstor G1 in `tasks.md`); fällt die Messung dort schlechter aus, gelten die Sparmaßnahmen in der Reihenfolge unten, zuletzt die Grenze 9 (FR-T25 nennt beide Werte).
- **Befund, der in der Spec fehlt**: Der Spielbildschirm ist `height: calc(100dvh - … - var(--nav-h))` (`app.css`, `.game`), und `body` reserviert `padding-bottom: var(--nav-h)` (56 pt). Auf den Eltern-Routen (`liveGame`, `liveNew`) gibt es **keine** Navigationsleiste (`app.tsx`), die 56 pt bleiben aber leer. Auf 667 pt stehen dem Spiel deshalb heute nur **611 pt** zur Verfügung. Die Höhenrechnung der Spec (rund 634 pt) geht von 667 pt aus.
- **Methode** (Wegwerf-Experiment im Scratchpad, nicht im Repo): Build nach `dist` kopiert und per `python3 -m http.server` ausgeliefert; Playwright (`playwright-core`, Chromium aus `/opt/pw-browsers/chromium`, Viewport 375 × 667, Skalierung 2, Touch, Service Worker blockiert). Echte App: 12 Kinder über "Kader" eingefügt, Spiel angelegt, angepfiffen, "TOR Feuerbach" getippt; das echte angedockte Feld wurde durch ein Eltern-Raster ersetzt (3 Spalten, Knöpfe 64 pt, Fußzeile 64 pt, Kopfzeile 64 pt mit "Rückgängig" 64 × 64) und per CSS die Eltern-Rahmen nachgestellt (Kopf 64 pt, Statuszeile 56 pt, flache Tor-Leiste). Gemessen mit `getBoundingClientRect` im selben Aufruf.
- **Messwerte** (Chromium, 375 × 667):

| Variante | Spielhöhe | Feld | Raster braucht / hat | Namen ohne Scrollen | Tor-Knöpfe (Höhe, Unterkante) |
|---|---|---|---|---|---|
| A heute (Kopf 48, Tor-Zone wie heute, Leiste reserviert) | 611 | 335 | 268 / 155 (12 Namen) | 6 | 196, 595 |
| B Kopf 64 + Statuszeile 56, Tor-Zone wie heute | 611 | 302 | 268 / 122 | 3 | 157, 595 |
| C wie B + flache Tor-Leiste, **Leiste reserviert** | 611 | 395 | 268 / 215 (12), 200 / 200 (9) | **9** bei 12 Namen, 9 bei 9 | 64, 595 |
| **D wie C, Leiste frei (`--nav-h: 0`)** | **667** | **451** | **268 / 268 (12), 200 / 200 (9)** | **12 bei 12 Namen** | **64, 651** |
| D mit 16 / 20 / 25 Namen | 667 | 451 | 404 / 271, 472 / 271, 608 / 271 | 12 | 64, 651 |
| D + Band (72 pt, 025 FR-F27) | 667 | 375 | 268 / 195 (12), 200 / 195 (9) | 6 | 64, 651 |

- **Reserve**: Das Feld braucht 448 pt (Rand 4, Innenabstand 16, Kopfzeile 64, Frage 20, Raster 268, Abstände 12, Fußzeile 64) bei 451 pt Platz, also **etwa 3 pt Reserve**. Das ist knapp; Schriftmetrik in WebKit und jede Höhe der Statuszeile über 56 pt kippen es.
- **Sparmaßnahmen, in dieser Reihenfolge**, bevor auf 9 Namen gesenkt wird: (1) Innenabstand des Felds `space-2` auf `space-1` (8 pt); (2) Kopfzeile und Frage als zwei Zeilen neben "Rückgängig" statt "Frage" als eigene Zeile (24 pt; bedeutet eine Textänderung an US3-S1, "darunter" → "in der Kopfzeile", durch den Orchestrator); (3) Raster-Abstände `space-1` auf 2 pt; (4) Grenze 9. Messung "Frage in der Kopfzeile": Reserve etwa 27 pt (alle 12 Namen sichtbar, im Bild geprüft).
- **Mit Band scrollt das Raster** (025 FR-F27/F30), wie die Spec es vorsieht; schon 9 Namen verfehlen die Höhe um 5 pt. Sparmaßnahme (1) könnte das Band-Szenario mit 9 Namen retten (rechnerisch 203 von 200 pt); die Spec verlangt das nicht.
- **Angeschnitten**: Bei 16 Namen zeigt das Raster nach vier ganzen Reihen nur 3 pt der fünften (271 von 268 + 3); das genügt nicht als Hinweis zum Wischen. Die Umsetzung setzt die Höhe des Rasters bei Überlauf auf "ganze Reihen + eine halbe" (FR-T25, `parent-picker.tsx`, R-T4).
- **Alternativen verworfen**: Spec-Rechnung ohne Prototyp übernehmen (belegt nichts); Feld über die Tor-Knöpfe legen wie im Mockup (bricht Spec 021 FR-W11); Navigationsleiste für Eltern wieder einführen (verschwendet 56 pt).
- **Grenzen des Prototyps**: nur Chromium; WebKit lokal nicht verfügbar. Große Schrift, Browser-Leisten (Safari statt Home-Bildschirm) und das Band wurden nicht in allen Kombinationen gemessen; dort scrollt das Raster (Spec, Edge Cases).

## R-T2 Vorlage auf Eltern-Handys: `Goal.assistText`

- **Problem** (die Spec nimmt an, "Mechanik … unverändert"): `Goal.assist` ist heute eine Kader-Kennung und `canHaveAssist` verlangt einen **Spieler** als Torschützen (`scorerPlayerId(goal) !== null`, Spec 009 FR-V05). Auf Eltern-Handys wandelt `kaderAsText` (`save` in `game.tsx`) Torschütze **und** Vorlage aus der Kader-Kopie sofort in Freitext bzw. `null` (`live-parent.ts` Zeilen 160 bis 173). Mit Freitext-Torschütze wäre `canHaveAssist` falsch, und die Vorlage ginge verloren. Beim Übernehmen (`takeoverGame`, `goalOf`) wird `assist` heute ohnehin nicht wiederhergestellt.
- **Decision**: additives, optionales Feld `Goal.assistText?: string | null` (Vorname bzw. Kürzel, 1 bis 30 Zeichen). `canHaveAssist` gilt auch für **eigene** Tore mit Freitext-Torschützen und ohne Elfmeter (`setScorer` lässt Freitext weiter nur bei Gegentoren zu, auf Eltern-Handys entsteht er allein über `kaderAsText`). `setAssist(game, goal, kaderId)` bleibt die einzige Eingabe der Oberfläche; `kaderAsText` macht daraus `assistText` (Name aus der Kader-Kopie) und lässt `assist` leer. `assistLabel` liefert `assistText`, `buildSnapshot` (`assistOf`) nimmt es direkt als Namen in das **bestehende** Feld `assist` des Live-Stands. `takeoverGame` mit `textScorers` stellt `assistText` aus dem Stand wieder her. Vorlage gleich Torschütze (gleicher Text) ist ungültig, wie bei Kennungen. `export.ts` prüft das Feld nur, wenn vorhanden.
- **Rationale**: kein Kader-Eintrag auf dem Handy, keine neue Konstellation von Daten (Constitution III: der Torschütze liegt dort schon als Text), kein neues Nachrichtenformat (`LiveGoal.assist` ist ein Name), kein Worker-Deploy. Ältere App-Versionen auf Zuschauer-Handys zeigen die Vorlage wie jede andere ("Vorlage: Ben", Spec 009 FR-V08).
- **Alternativen verworfen**: Vorlage als Freitext in `assist` (Mischung aus Kennungen und Namen, `resolvePlayer` zeigt "?"); Kader-Kennungen der Kopie im Spiel behalten (Kopie liegt nur im Speicher, nach Neuladen "?"); Vorlage auf Eltern-Handys weglassen (verlangt FR-T22 anders).
- **Folgen**: Unit-Tests in `goals`, `assists`, `live-parent`, `live-snapshot`, `live-takeover`, `export`, `share-text`; 100 % Branch-Coverage; Trainer-Tests bleiben unverändert grün (Trainer-Spieler sind Kader-Spieler).

## R-T3 Eltern-Raster als eigene Komponente

- **Decision**: `src/ui/components/parent-picker.tsx` neben `ScorerPicker`, **nicht** ein weiterer Modus in `ScorerPicker`. Gleiche Testkennungen für gleiche Dinge (`scorer-picker`, `assist-picker`, `scorer-option-<id>`, `assist-option-<id>`, `scorer-skip`, `assist-skip`, `scorer-own-goal`, `btn-undo`, `scorer-clear`/`assist-clear` im Blatt), damit bestehende Eltern-Tests nur das Wort "Ohne" ändern.
- **Rationale**: `ScorerPicker` hat fünf Spalten, 56-pt-Knöpfe, "Andere …" und Trainer-Fußzeile, alles für das Aufgebot mit bis zu 16 Namen; die Spec belässt Trainer dabei (Festlegung 5). Ein Modus würde jeden Zweig doppeln und die Trainer-Tests (16 Dateien greifen auf `scorer-*` zu) gefährden. Die neue Komponente liegt im nachgeladenen `goal-editor`-Teil (importiert von `goal-editor.tsx`), kostet also nichts im Hauptbundle.
- **Einbindung**: `GoalEditor` bekommt `parent: boolean`; im Schritt `scorer`/`assist` wählt er `ParentPicker` statt `ScorerPicker`. Schrittwechsel, Countdown (`PICKER_MS` 8 s, `ASSIST_MS` 5 s), `until`, `onUndo` und Schließen bleiben die der Seite (`goal-editor.tsx` Zeilen 213 bis 268); die Vorlage folgt wie heute über `settings.features.assists`, das für Eltern jetzt `true` ist.
- **Blatt aus der Torliste** (FR-T28): `ParentPicker` ohne `until` rendert das Raster als Blatt mit Abdunkler und "Abbrechen", Beschriftungen "Weiß nicht" bzw. "Keine / weiß nicht" statt "Ohne …".

## R-T4 Raster: Spalten, Zeilen, "und <n> weitere", Angeschnitten

- **Spalten**: Standard 3. Bei großer Schrift fällt es auf 2, dann 1, bis jeder Name in einer Zeile steht (FR-T26): CSS `grid-template-columns: repeat(auto-fit, minmax(…, 1fr))` reicht nicht, weil die Zahl 3/2/1 fest sein soll. Umsetzung: drei Schnitte per Container-Breite (`@container` ist ab iOS 16 verfügbar; sonst Messung in der Komponente per `ResizeObserver` und Prüfung `scrollWidth > clientWidth` je Knopf). Wortumbruch nur zwischen Wörtern: `overflow-wrap: normal; word-break: normal` im Raster (ersetzt `anywhere` der Trainer-Auswahl).
- **"und <n> weitere"**: Anzahl der Knöpfe, die beim Öffnen nicht vollständig im Raster sichtbar sind (`bottom > Rasterunterkante`), per Effekt nach dem Layout gemessen, dann **eingefroren** (Spec: "Zahl = beim Öffnen nicht vollständig sichtbare Namen"). Die Zeile steht nur bei Überlauf und scrollt nicht mit.
- **Angeschnitten**: Bei Überlauf setzt die Komponente `max-height` des Rasters auf `Reihe × k + Reihe / 2` (k = ganze Reihen, die passen, minus Rest), damit die unterste Reihe sichtbar halb abgeschnitten ist; Kopfzeile und Fußzeile bleiben fest (Flex mit `min-height: 0`). E2E prüft: bei 20 Namen ist `bottom` der letzten sichtbaren Reihe größer als die Rasterunterkante.
- **Screenreader**: alle Namen in DOM-Reihenfolge, keine versteckten Knöpfe.

## R-T5 Doppelstart (FR-T39, US5-S2)

- **Befund**: Spec 024 FR-E11 verlangt, dass ein zweites Handy "spätestens nach 3 Sekunden" die Frage "tickert bereits" zeigt. Umgesetzt ist nur die **Vorabprüfung** (`busyWith` direkt vor dem Anlegen, `useTicker` und `parent-new.tsx`); `eltern-tickern.spec.ts` testet nur den späteren Start ("024 US2-S6"). Starten zwei Handys wirklich gleichzeitig, legen beide ein Spiel mit **derselben Kennung** (`id: e.id` des Planspiels) an; im Spieltag steht eine Tafel (SC-E03/SC-027-07 erfüllt), aber beide Handys tickern, und der Dienst hält nur den letzten Stand. Die Erkennung "übernommen" (`takenOver`) greift nicht, weil beide Übergabezähler `h = 0` haben.
- **Decision**: Nach "Los geht’s" bleibt das Blatt im Zustand "Wird gestartet …"; das Handy legt das Spiel an, startet den Sender und wartet **höchstens 3 Sekunden** (`START_SETTLE_MS`) auf den ersten Stand vom Dienst. Zuvor und währenddessen prüft `foreignStart(board, team, gameId, me, startedAt, serverNow)` (reine Funktion in `domain/free-game.ts`): Es gibt einen Stand derselben Mannschaft und Kennung (oder ein laufendes Spiel der Mannschaft), dessen Ticker-Name **nicht** der eigene ist (`by !== me`, oder `tr === 1`) und dessen Dienst-Ankunft `at` höchstens `startedAt` plus Toleranz (2 s) liegt. Dann gilt das Handy als **Verlierer**: `discardStarted(id)` entfernt das eben angelegte Spiel **nur lokal** (`deleteGame` ohne Grabstein, kein Senden; ein Grabstein mit gleicher Kennung würde die Tafel des Gewinners löschen), stoppt den Sender und zeigt im selben Blatt "Paul tickert bereits." mit "Zuschauen" und "Abbrechen". Ohne Konflikt navigiert es in den Spielbildschirm (Verlauf ersetzen).
- **Warum das Wartefenster erträglich ist**: Der Start braucht Netz (FR-T14/FR-T41); der erste Eintrag kommt normalerweise nach etwa einer Sekunde. Fehlt er nach 3 Sekunden, geht der Start trotzdem durch (Erfassung hat Vorrang, Constitution I und II).
- **Grenzen**: Gleicher Ticker-Name auf beiden Handys wird nicht erkannt (ohne Gerätekennung im Stand nicht unterscheidbar); der Spieltag zeigt dann weiter eine Tafel. Ein kurzes Überschreiben des Dienst-Stands durch den Verlierer ist möglich, der Gewinner sendet ihn spätestens mit dem nächsten Takt (Sender bündelt 5 s) wieder.
- **Rückfall**, wenn die Umsetzung zeigt, dass die Erkennung ohne neues Feld nicht zuverlässig ist: nur Vorabprüfung mit frischem Stand (`receiver.whenSettled(1500)` vor `busyWith`) und FR-T39 durch den Orchestrator zu "vor dem Start" ändern. **Kein Format- oder Dienständerung.**

## R-T6 Rückgängig-Fenster nach dem Schließen des Felds (FR-T18)

- **Heute**: `setUndo({ goalId, until: t + UNDO_MS })` beim Tor (`game.tsx` Zeile 378); während des Felds steht "Rückgängig" in dessen Kopfzeile, danach ist von den 10 Sekunden oft nur 2 Sekunden übrig (8 s Torschütze).
- **Decision**: Für Eltern-Handys beginnt das Fenster beim Schließen des Felds neu (`undoAfterClose(undo, goalExists, now)` in `goal-steps.ts`, ein Effekt in `game.tsx`). Das Meldeband aus 025 FR-F22 zeigt dann wie dort beschrieben "Rückgängig", 10 Sekunden lang. Trainer-Handys bleiben, wie sie sind (kein Eingriff in 025 und die Trainer-Tests). Prüfen nach Merge von 025: setzt 025 das Fenster schon ab dem Schließen für alle Handys, entfällt die Eltern-Ausnahme (Annahme A6).

## R-T7 Bundle-Budget

- **Messung** (29.11.2026, `npm run build && npm run budget`): `index` 52,6 KB, `team-name` 1,1, `opponent` 0,2, `validation` 4,0, `goals` 1,9; **gesamt 59,8 KB von 60 KB**. Zählt nur, was `index.html` direkt lädt (`scripts/check-bundle-size.ts`).
- **Folgerung**: Jede zusätzliche Zeile im Hauptbundle gefährdet das Tor. 025 und 026 verbrauchen vor uns Luft. Deshalb: (a) Blatt, freie Spielseite, "Dein Spiel", Domain-Hilfen `free-game`/`own-games` nur vom nachgeladenen Dashboard-Teil importieren; (b) Raster nur vom `goal-editor`-Teil importieren; (c) Hauptbundle-Änderungen auf `game.tsx` (etwa 45 Zeilen), `goals.ts`, `live-parent.ts`, `live-snapshot.ts` (je wenige Zeilen) und `back-to-day.tsx` (etwa 0,2 KB) begrenzen; (d) Messung zu Beginn und am Ende jedes PRs, Ergebnis im PR.
- **Rückfall** (T201 misst weniger als 1 KB Luft): Eltern-Hülle (`parentOff`, Kader-Kopie, `kaderAsText`, `tickerSpieltag`) aus `game.tsx` in `src/ui/screens/game-parent.tsx` verlagern, das `game.tsx` bei `parent` nachlädt (wie `goal-editor-load.ts`). Das Budget wird **nicht** angehoben (Qualitätstor, nie abgeschwächt).

## R-T8 Keine neue Abhängigkeit

Alles mit vorhandenen Mitteln: Preact, bestehende Sheets, `buildSnapshot` und Kartenbildung für "Dein Spiel", CSS Grid. Kein Container-Query-Polyfill (R-T4: Messung als Rückfall).

## R-T9 Prüfung "große Schrift" (200 %)

- **Problem**: Die App setzt Schriftgrößen in px. iOS-"Größerer Text" wirkt in der Home-Bildschirm-PWA nicht über px; Android-Chrome skaliert Text. Playwright kann den Text-Zoom nicht setzen, und es gibt bisher keinen Test dafür.
- **Decision**: Test-Hilfsprogramm `largeText(page, 2)` in `tests/e2e/tickern-helpers.ts`: setzt für jedes Element `font-size` und `line-height` auf das Doppelte des Computed-Werts (einmalig, mit `MutationObserver` für nachgeladene Knoten). `noMidWordBreak(locator)` prüft je Wort mit `Range.getClientRects()`, dass es in genau einem Rechteck steht, und dass kein Bedienelement abgeschnitten ist (`scrollWidth ≤ clientWidth`). Entspricht 026 US1/US2 ("200 % und 320 pt Breite"); gibt es das Hilfsprogramm nach 026 schon, wird es wiederverwendet (Annahme A9).
- **Grenze**: Emulation, kein echtes Dynamic Type. Der Gerätetest in `quickstart.md` prüft einmal auf einem Android-Gerät mit größter Schrift.

## R-T10 Spielseite und Verlauf

- **Verlauf**: Der Weg Spieltag → Spielseite → Blatt → Spielbildschirm soll mit der Zurück-Geste zum **Spieltag** führen (US4-S1). `use-ticker-start.ts` navigiert deshalb mit **Ersetzen** (`navigate(path, true)`) von der Spielseite zum Spielbildschirm; E2E-Test mit `page.goBack()`.
- **Spielseite für Planspiel ohne Spiel**: siehe Annahme A2; die Auflösung der Kennung (Spiel vor Plan) gehört in 026 oder, falls dort nicht gelöst, in PR 1.

## R-T11 "Dein Spiel" aus dem lokalen Spiel

- **Decision**: Die Tafel entsteht aus dem **lokalen** Spiel, nicht aus dem Dienst-Stand (FR-T32): `buildSnapshot(game, [], team, now, { name: me })` ergibt einen Stand, daraus `boardView({ ...emptyBoard(), games: [{ snap, at: now }] }, now).cards[0]` (bewährtes Muster in `watchSpieltag.running`, `live-watch.ts`). So stimmen Phase, Minute und Stand im Wortlaut mit den Tafeln der anderen Spiele überein. Nach 026 prüfen, ob die Kartenbildung als eigene Funktion vorliegt (A1).
- **Eigenes Spiel erkennen**: Eltern-Handy: nicht beendet, `live === true`, nicht `liveHandedOver`. Trainer-Handys: über die Funktion `sends(game)` (Mannschaft gekoppelt, `live !== false`); der Spieltag in der App kommt mit 028, die Schnittstelle steht ab 027 bereit.
- **Verlorenes lokales Spiel** (FR-T34): der gemerkte Name steht im Board als Ticker eines laufenden Spiels, lokal gibt es kein Spiel; Tipp setzt über `takeOver` ohne Rückfrage fort (Spec 024 FR-E14). Unverändert aus `useTicker` (`mineLost`).
