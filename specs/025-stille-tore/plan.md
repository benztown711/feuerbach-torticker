# Implementation Plan: Stille Tore verhindern (Spec 025, Sofort-Fix)

**Branch**: `025-stille-tore` (Umsetzung in drei Zweigen, siehe PR-Schnitt) | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md) | **Mockup**: https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3, Reiter „Sofort-Fix“, f1 bis f6)

**Input**: `specs/025-stille-tore/spec.md`; Programm `docs/redesign-spieltag/orchestrierung.md` (Abschnitte 3, 4, 7) und `r1-quer-review.md`.

## Summary

Ein reines Domain-Modul `src/domain/ticker-status.ts` berechnet aus Spiel, Handy-Art, Sender-Fortschritt, eigenem Echo, Konfiguration und Netz, ob ein Spiel lokal ist und welche Stufe die Statuszeile zeigt (Statusmodell der Spec). Der Spielbildschirm zeigt das Ergebnis über ein nachgeladenes Oberflächen-Modul: Band „Nur auf diesem Handy …“, Statuszeile in zwei Stufen, Marken je Tor, Meldeband „Tor <Wer>, <Stand>. <Satz>“, Bänder „wartet“ und „aus“. Das Echo kommt über die schon bestehende Verbindung des Spielbildschirms (`watchGame`), der Dienst bleibt unverändert (research.md R-01). „Live schalten“ sendet dasselbe lokale Spiel über das Eltern-Paket des eingefügten Links weiter (R-02). Die Rückfrage „übernehmen“ nennt überall den Namen (US6). Die Rückfallwege FR-F17 und FR-F25 werden nicht gebraucht.

## Technical Context

**Language/Version**: TypeScript 5 (strict), Preact 10, Vite (wie `specs/001-spiel-erfassen/plan.md`)

**Primary Dependencies**: keine neuen (R-12)

**Storage**: IndexedDB (Spiele, Einstellungen) über `src/platform/db.ts`; neu ein optionales Feld `Game.localOnly` (PR 3) und je Spiel ein Bestätigungs-Eintrag in `localStorage` (`torticker-ack:<gameId>`, PR 2). Keine Migration (data-model.md).

**Testing**: Vitest (100 % Branch-Coverage in `src/domain/**`), Playwright in `iphone`, `iphone-se`, `android`, axe-core, Kontrastmatrix, visueller Vergleich, Hilfe-Abdeckung, Netzwerk-Wächter, Bundle-Budget

**Target Platform**: PWA auf iPhone ab iOS 17 (Safari und Home-Bildschirm-App mit eigenem Speicher) und Android (Chrome)

**Project Type**: Offline-first Web-App mit einem eigenen Vermittlungsdienst (`relay/`, unverändert)

**Performance Goals**: „Kein Netz …“ binnen 1 Sekunde nach dem Netz-Ereignis (SC-025-04); Nachsenden spätestens 30 Sekunden nach der Rückkehr; Rang 2 binnen 10 Sekunden (SC-025-03); zweites Handy zeigt das live geschaltete Spiel binnen 10 Sekunden (SC-025-05)

**Constraints**: keine Änderung an `relay/` und am Nachrichtenformat; Hauptbundle < 60 KB gzip (gemessen 59,8 KB, R-09); iPhone SE 375 × 667 mit Band ≤ 88 px und Statuszeile ≤ 64 pt (F23, vorher 56) (R-08); Tippen auf die Tor-Flächen nie blockiert (Constitution I)

**Scale/Scope**: 6 User Stories, 40 FRs, 3 PRs; betrifft Spielbildschirm, Sender, Spielbildschirm-Verbindung, Startbildschirm-Rückfrage, „Neues Spiel“, Spielplan-Rückfrage, Karten-Rückfrage der Eltern

## Constitution Check

*GATE: vor Phase 0 geprüft, nach Phase 1 erneut: bestanden.*

| Prinzip | Prüfung | Status |
|---|---|---|
| I. Spielfeldrand zuerst | Band, Statuszeile und Bänder verdecken die Tor-Flächen nie, fragen nichts, sind nicht schließbar (FR-F04, FR-F27); ein Tipp je Tor bleibt; alle Knöpfe ≥ 64 pt, „Rückgängig“ 64 × 64 (FR-F36); iPhone SE belegt (R-08) | erfüllt |
| II. Offline-first und lokal | Erfassung unabhängig vom Netz; „Live schalten“ ist eine bewusste Aktion (FR-F39); Verbindung zum Dienst nur bei Kopplung bzw. Link (der Spielbildschirm eines Handys ohne Link baut keine auf); keine neue Datenart beim Dienst | erfüllt |
| III. Datensparsamkeit | Statuszeile nennt nur den Ticker-Namen (FR-F39); Bestätigungs-Eintrag enthält nur Tor-Kennungen und Stand, keine Namen; Torschützen-Freitext wie Spec 024 | erfüllt |
| IV. Spec-first, Test-first | Je Szenario ein E2E-Test mit ID „025 US<n>-S<m>“, vor der Umsetzung rot; Domain-Tests vor dem Modul; Zeitgrenzen mit `page.clock` (SC-025-08) | erfüllt (tasks.md) |
| V. Zeit ist Berechnung | Zeitgrenzen 20/30/60 s aus Zeitstempeln (`now` als Eingabe), kein Zähler; „Live schalten“ übernimmt `clockEvents` unverändert | erfüllt |
| VI. Einfachheit | Wiederverwendung von `watchGame`, Sender, `becomeTicker`, `findLink`, `runningElsewhere`, `quickTap`, Meldeplatz; keine neue Abhängigkeit; Rückfallwege FR-F17/FR-F25 nicht gebaut | erfüllt |
| VII. Vereinsdesign | Nur Tokens `rot-hell`, `rot-text`, `ink-muted`, `ink`, `surface` und bestehende Komponenten (Band, Meldeband, Blatt); keine Farbwerte außerhalb `tokens.css`; Symbol und Wort statt Farbe allein (FR-F38) | erfüllt |
| VIII. Kostenfrei | keine zusätzlichen Schreibanfragen (gleicher Sende-Takt), keine neuen Zeilen beim Dienst | erfüllt |
| IX. Hilfe | Einträge laut Spec-Abschnitt „Hilfe“ je PR im selben PR (tasks.md T011, T015, T033, T037, T043, T055) | erfüllt |
| iOS-PWA-Grenzen | Hintergrund: Senden ruht, Tore bleiben „wartet“, nach Rückkehr automatisch (Statusmodell); `navigator.onLine` meldet Flugmodus/kein Netz zuverlässig, unzuverlässiges Netz fällt in Rang 4; getrennter Speicher der Home-Bildschirm-App ist der Anlass von US1 (R-04) | adressiert |

**Stopp-Gründe (orchestrierung.md Abschnitt 7): keine.** Keine Änderung an `relay/` oder am Nachrichtenformat (R-01, R-02); keine Constitution-Änderung; keine Abweichung vom Konzept (Rückfallwege nicht nötig, Entscheidungen F1 bis F19 eingehalten); keine neue Laufzeit-Abhängigkeit; kein Risiko für gespeicherte Daten (nur ein optionales Feld, kein Löschen, kein Umschlüsseln, R-02); keine gescheiterte Aufgabe. Zu beobachten: Bundle-Budget (R-09).

## PR-Schnitt

Drei PRs, die Machbarkeit und Risiko trennen. Reihenfolge 1 → 2 → 3; PR 1 hat im Programm Vorrang (orchestrierung.md Abschnitt 3).

| PR | Zweig | Inhalt | Risiko | Modell (orchestrierung.md 4) |
|---|---|---|---|---|
| 1 | `claude/redesign-025-us1-lokal` | **US1** (S1 bis S8, S12 bis S15) und **US6** (S1 bis S3, S6 bis S8, S10, S11, FR-F35 Zeilen 1, 2 (Karte bis 026), 5, 6, 7). Meldeband im neuen Format. | niedrig: keine Änderung an Sender oder Verbindung; schließt den P0-Befund | Domain Sonnet · high; UI Sonnet · medium; Hilfe Haiku |
| 2 | `claude/redesign-025-us2-status` | **US2**, **US3**, **US4** (ohne US4-S8): Statuszeile, Marken, Echo, Netz, Nachsenden, verworfen; `LivePill` entfällt (F6) | hoch: Nebenläufigkeit Sender/Empfänger, Zeitgrenzen | Status Opus · medium; `game.tsx` Opus · medium |
| 3 | `claude/redesign-025-us5-link` | **US5** und die Szenarien „(ab US5)“: US1-S9 bis S11, US4-S8, US6-S9; Knöpfe im Band (FR-F03) | mittel: neuer Ablauf, Wechsel auf die Eltern-Route | Domain Sonnet · high; Blatt Sonnet · medium; `switchLive` Opus · medium |

Begründung gegenüber dem Vorschlag „A = US1 bis US4 + US6, B = US5“: US1 braucht weder Echo noch Netzlogik, nur „sendet dieses Handy das Spiel?“ (heute schon über den Sender bekannt). Getrennt geht der P0-Fix in einem kleinen, risikoarmen PR live; das Statusmodell (US2 bis US4) mit dem höchsten Risiko stiller Fehler bekommt einen eigenen PR mit eigenem Review. US6 ist reiner Wortlaut ohne Abhängigkeit (R1-11) und fährt im kleinen PR 1 mit.

Zwischenstände, die bewusst entstehen: In PR 1 tragen gesendete Spiele das neue Meldeband ohne Satz („Tor Max, 1:0.“) und behalten `LivePill`; bei „Nicht live senden“ stehen kleine Kennzeichnung und „Nicht live“ nebeneinander, bis PR 2 `LivePill` entfernt. Das Band erscheint bis PR 3 ohne Knopf (FR-F03).

**Parallelität**: PR 2 und PR 3 können ab dem Merge von PR 1 in getrennten Worktrees entwickelt werden (PR 3 arbeitet vor allem in neuen Dateien), PR 3 wird nach PR 2 gemerged (US5-S6 braucht die Statuszeile). Zu 026 parallel möglich bis auf die gemeinsamen Dateien (unten).

## Betroffene Dateien

### Brennpunkte (genau)

| Datei | PR 1 | PR 2 | PR 3 |
|---|---|---|---|
| `src/ui/screens/game.tsx` | Band bzw. kleine Kennzeichnung direkt unter `</header>` (vor dem Block `parent-as`, ab Zeile ~737) über das nachgeladene `ticker-ui`-Modul; Prop `marks` an `GoalList`; Text des Meldebands `messages.goal` (Zeile ~617) aus `goalFlash`; Hinweis `hints.handedOver` (Zeilen ~596-599) mit Zeile 7 FR-F35 | `LivePill`/`useLiveStatus` raus (Import Zeile 72, Nutzung 233, 708); Block `parent-as` (737-751) ersetzt durch die Statuszeile; `parentOff`/`offNotice` (284-292, Text 596) ersetzt durch Rang 2 und Band „aus“; `tickerLive` (245-249) auch ohne Eltern-Route berechnen, wenn `Settings.live` fehlt; `watching` (254) nach Schlusspfiff bis `settled`; Bedingung „Nicht live senden“ im Menü (1087) über `sending` statt `liveStatus`; Bänder „wartet“/„aus“ über den Meldeplatz | Knopf im Band („Eltern-Link einfügen“ bzw. „Live-Link für Eltern“ über `quick.quickTap`); Menüeintrag „Eltern-Link einfügen“ bei `localOnly`; Blatt „Eltern-Link einfügen“ nachladen; nach „Live schalten“ `navigate` auf die Eltern-Route |
| `src/ui/screens/live-dashboard.tsx` (ab 026 PR 2: `src/ui/screens/spieltag/use-ticker.tsx`) | **nur** der Aufruf von `TakeoverSheet` in `useTicker` (Zeilen ~979-985): `who` ohne Rückfall `?? 'Ein anderes Handy'` und neue Eigenschaft `team={entry.snap.team}` (2 Zeilen) | keine | keine |
| `src/ui/components/start-offers.tsx` | nur der Satz der Rückfrage (Zeilen ~177-180): Zeile 1 FR-F35 mit `tickerWho(entry)` und `ticker-tag` | keine | keine |
| `src/platform/live-sender.ts` | keine | `progress(gameId)`, Bestätigungs-Eintrag schreiben/lesen/aufräumen, `SenderDeps.online` (sofortiger Versuch), Start sendet abweichende Spiele (auch beendete) nach (R-03, R-05) | `isPrivate` berücksichtigt `localOnly` |
| `src/platform/live-receiver.ts` | keine | keine (`state.loaded` besteht) | keine |
| `src/platform/live-watch.ts` | keine | `GameWatch.loaded()`, `GameWatch.entry(gameId, team)` | keine |
| `src/domain/live-board.ts` | keine | keine (Filter `applySnapshot` unverändert wiederverwendet) | keine |
| `src/domain/help-entries.ts` | neu `nur-auf-diesem-handy`; geändert `spiel-uebernehmen`, `wer-tickert`, `eltern-home` | neu `ticker-status`; geändert `live-senden`, `eltern-tickern`, `eltern-tickern-aus`, `eltern-dashboard` | neu `eltern-link-einfuegen`; ergänzt `nur-auf-diesem-handy`, `eltern-home` (Knopf „Eltern-Link einfügen“) |
| `src/styles/app.css` | `.local-band`, `.local-tag`, `.goal-mark` (nur Tokens) | `.ticker-status`, `.ticker-status--alert`; alte `.live-pill*` nur, soweit nicht mehr genutzt (`.live-pill__dot` nutzt das Dashboard weiter, bleibt) | Blatt nutzt bestehende `.sheet`-Klassen |
| `tests/e2e/visual.spec.ts-snapshots/` | alle 12 `spiel-*` neu (das Spiel im Test läuft auf einem Handy ohne Kopplung: Band und „nur hier“) | keine (Handy ohne Kopplung zeigt keine Statuszeile) | keine (Band mit Knopf: `spiel-*` erneut neu) |

### Weitere Dateien

| PR | Datei | Änderung |
|---|---|---|
| 1 | `src/domain/ticker-status.ts` (neu) | `localKind` (local, localChosen, none), `goalFlash`, Marke „nur hier“, Stand Heim:Gast |
| 1 | `src/domain/live-parent.ts` | `tickerWho` (FR-F34) |
| 1 | `src/domain/takeover-text.ts` (neu) | Wortlaute FR-F35 Zeilen 1, 2, 5, 6, 7 (Zeilen 3 für 028, 4 für PR 3) |
| 1 | `src/ui/components/ticker-ui.tsx` (neu, nachgeladen) | `LocalBand`, `LocalTag` |
| 1 | `src/ui/components/goal-list.tsx` | optionale Eigenschaft `marks` (Symbol und Wort, nicht klickbar, im Tor-Knopf ohne eigenes Bedienelement) |
| 1 | `src/ui/components/ticker-sheets.tsx` | `TakeoverSheet`: Untertitel Zeile 2 („Bei Paul steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.“), Rückfall „Ein anderes Handy“, Eigenschaft `team` |
| 1 | `src/ui/screens/new-game.tsx` | Zeile 5 (~820-830) |
| 1 | `src/ui/screens/spielplan.tsx` | Zeile 6 (~815): Rückfall „Ein anderes Handy“ |
| 2 | `src/domain/ticker-status.ts` | `tickerView` (Ränge, Marken, Sätze, Bänder, n, S, Zeitgrenzen 20/60 s) |
| 2 | `src/domain/message-slot.ts` | Hinweise `waiting`, `parentOff`; Vorrang Tor-Meldeband (US4-S2) |
| 2 | `src/platform/net.ts` (neu) | `isOnline()`, `onNetChange()` |
| 2 | `src/platform/parent-ticker.ts` | `adoptTickerConfig` (R-06) |
| 2 | `src/ui/components/ticker-ui.tsx` | `StatusLine` (Live-Region, Ansage je Stufe und Stand höchstens einmal), Bänder |
| 2 | `src/ui/components/live-pill.tsx` | entfernt (F6) |
| 3 | `src/domain/live-switch.ts` (neu) | `classifyPasted`, `matchTeam`, `linkCheck`, `liveSwitchGame`, Zeile 4 FR-F35 |
| 3 | `src/domain/types.ts`, `src/domain/export.ts` | `Game.localOnly?`, Prüfung in `isGame` |
| 3 | `src/platform/parent-ticker.ts` | `switchLive(view, board, gameId, team, name)` |
| 3 | `src/ui/components/eltern-link-sheet.tsx` (neu, nachgeladen) | Blatt US5 |

### Überschneidungen mit anderen Specs des Programms

| Datei | Andere Spec | Regel |
|---|---|---|
| `src/ui/screens/game.tsx` | 027 (Tickern-Blatt, „‹ Spieltag“) | 027 nach 025 (orchestrierung.md 3); Statuszeile bleibt unter der Kopfzeile |
| `src/ui/components/ticker-sheets.tsx` | 026 (FR-W34 Spielmenü nutzt die Rückfrage), 027 | 026 übernimmt die neue Eigenschaft `team` und den Wortlaut Zeile 2 |
| `src/ui/screens/live-dashboard.tsx` bzw. ab 026 PR 2 `src/ui/screens/spieltag/use-ticker.tsx` | 026, 027 | 025 ändert nur den `TakeoverSheet`-Aufruf in `useTicker` (2 Zeilen). 026 PR 2 verschiebt `useTicker` nach `spieltag/use-ticker.tsx`: wer zuletzt merged, trägt die 2 Zeilen an der dann gültigen Stelle nach. Der Wortlaut selbst liegt in `ticker-sheets.tsx` und `takeover-text.ts`, nicht in der verschobenen Datei. |
| `src/domain/live-board.ts` | 026 (nur `export` vor vorhandenen Helfern) | 025 ändert die Datei nicht |
| `src/ui/components/start-offers.tsx` | 028 (Start) | 025 nur den Satz; 028 übernimmt den Wortlaut Zeile 1 im Spielmenü |
| `src/domain/help-entries.ts`, `src/styles/app.css`, `tests/e2e/visual.spec.ts-snapshots/` | 026, 027, 028 | nacheinander mergen, danach andere Zweige nachziehen (orchestrierung.md 3) |
| `src/domain/ticker-status.ts` | 027 US4-S6 („Dein Spiel“ zeigt „Kein Netz“/„verworfen“) | 027 nutzt `tickerView`, keine eigene Berechnung |
| `src/domain/live-parent.ts` (`tickerWho`) | 026, 028 | gemeinsame Funktion für „<Wer>“ |

## Teststrategie

### Neue E2E-Specs (je Szenario ein Test, ID im Namen „025 US<n>-S<m> …“)

| PR | Datei | Szenarien |
|---|---|---|
| 1 | `tests/e2e/stille-tore-us1.spec.ts` | US1-S1 bis S8, S12 bis S15 (S1 und S6 ohne Knopf, FR-F03) |
| 1 | `tests/e2e/stille-tore-us6.spec.ts` | US6-S1 bis S3, S6 bis S8, S10, S11; Test „025 FR-F35 Zeile 2 Karte (bis 026)“ ohne Szenario-ID (US6-S4/S5 prüfen 026/028) |
| 2 | `tests/e2e/stille-tore-us2.spec.ts` | US2-S1 bis S17 |
| 2 | `tests/e2e/stille-tore-us3.spec.ts` | US3-S1 bis S12 |
| 2 | `tests/e2e/stille-tore-us4.spec.ts` | US4-S1 bis S7, S9 bis S11 |
| 3 | `tests/e2e/stille-tore-us5.spec.ts` | US5-S1 bis S22, US1-S9 bis S11, US4-S8, US6-S9; Bandknopf in US1-S1/S6 ergänzt |
| 1-3 | `tests/e2e/stille-tore-helpers.ts` (neu) | Spiel ohne Kopplung starten, Eltern tickern lassen (aus `eltern-tickern.spec.ts`), Statuszeile lesen |
| 2 | `tests/e2e/relay.ts` | Schalter `echo` (R-10) |

### Bestehende E2E-Tests, die brechen und angepasst werden (grep in `tests/e2e/`)

| PR | Datei:Zeile | Grund | Anpassung |
|---|---|---|---|
| 1 | `spielablauf-us2.spec.ts:115`, `spielbildschirm-us1.spec.ts:58` | „Tor TSV Musterstadt 12' erfasst“ | „Tor TSV Musterstadt, 0:1. Nur auf diesem Handy.“ (Heim:Gast je Test) |
| 1 | `eltern-tickern.spec.ts:187` | „Paul sieht, dass du übernommen hast.“ | „Bei Paul steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr.“ (Zeile 2) |
| 1 | `startbildschirm.spec.ts:125` | „Das andere Handy erfasst …“ | „Trainer erfasst nur noch für sich.“ (Zeile 1) |
| 1 | `live-us6.spec.ts:57`, `:158`, `spielplan-us2.spec.ts:159` | „Das Spiel der E2 überträgt bereits ein anderes Handy“ | „Trainer tickert bereits das Spiel der E2“ (Zeile 5) |
| 1 | `visual.spec.ts` | Referenzbilder `spiel-*` | neu aus dem CI-Lauf im Playwright-Image |
| 1 | `us2-layout-se.spec.ts`, `spielbildschirm-us3.spec.ts` (019 US3-S4/S5), `a11y.spec.ts` (Spielbildschirm) | Band verändert Layout bzw. axe-Prüfung | **keine Änderung am Test**; müssen mit Band grün bleiben (R-08) |
| 2 | `live-us2.spec.ts:29-30, 103-109, 120, 138, 208` | `live-pill` „Live“/„Wartet auf Netz“ | Statuszeile „Im Spieltag sichtbar: …“ bzw. Rang 3/4; Test 208 (SE mit Kennzeichen) prüft Statuszeile |
| 2 | `dienst-us1.spec.ts:150` | „Wartet auf Netz“ | Rang 4 „Senden klappt gerade nicht …“ |
| 2 | `live-einfach-us1.spec.ts:138, 147, 216, 297, 304`, `live-einfach-us2.spec.ts:462, 470, 475`, `live-us5.spec.ts:151`, `live-us6.spec.ts:66, 87, 117`, `startbildschirm.spec.ts:136` | `live-pill` `data-state` | `ticker-status` bzw. kleine Kennzeichnung (`off`), Rang 1 (`handed`) |
| 2 | `live-us3.spec.ts:437`, `live-us4.spec.ts:51` | Tipp auf `live-pill` öffnet den Spieltag (FR-L17 entfällt, F6) | Weg über Start „Spiele verfolgen“ |
| 2 | `eltern-tickern.spec.ts:105, 208, 330-335` | `parent-as`, Hinweis „Die Trainer haben … ausgeschaltet“ | Statuszeile; Rang 2 und Band „Eltern-Tickern für E2 ist aus. Sprich einen Trainer an.“ (F18) |
| 2 | `hilfe-eltern.spec.ts:55-66` | feste Liste der Eltern-Einträge | um `ticker-status` ergänzen; Suche „tor löschen“ bleibt ohne Treffer |
| 3 | `visual.spec.ts` | Band mit Knopf | `spiel-*` erneut neu |

### Unit-Tests

- `tests/unit/ticker-status.test.ts` (neu, PR 1 und 2): jede Zeile des Statusmodells, jede Übergangsregel, Marken (F4), Sätze, n/S, Zeitgrenzen an der Kante (19,9/20/29,9/30/59,9/60 s), Herzschlag gleicher Inhalt (F16), Konfiguration unbekannt (SC-025-02), R-04a; 100 % Branch-Coverage.
- `tests/unit/takeover-text.test.ts`, `live-parent.test.ts` (`tickerWho`), `message-slot.test.ts`, `live-switch.test.ts` (PR 3: Link-Arten, Namenstreffer inkl. Kurzform, keine Auto-Zuordnung bei einer Mannschaft, `liveSwitchGame` lässt Uhr und Tore unverändert), `export.test.ts` (`localOnly`).
- Plattform: `live-sender.test.ts` (Fortschritt, Bestätigungs-Eintrag, `online`, Nachsenden beim Start, `localOnly` nie gesendet), `live-watch.test.ts` (`loaded`, `entry`).

### Weitere Tore

- **Netzwerk-Wächter**: ein Handy ohne Kopplung baut auch mit Band keine Verbindung auf (US1); das Blatt „Eltern-Link einfügen“ verbindet sich erst nach „Link einfügen“ (bewusste Aktion), nur zum eigenen Dienst.
- **axe und Kontrast**: Band, kleine Kennzeichnung, Statuszeile (neutral und `rot-hell`), Marken, Blatt in Hell und Dunkel; neue Textpaare (`rot-text` auf `rot-hell`, `ink` auf `rot-hell`, `ink-muted` auf `surface`) in die Kontrastmatrix (`scripts/check-contrast.ts`), falls noch nicht enthalten.
- **Bundle-Budget**: in jeder letzten Aufgabe je PR `npm run build && npm run budget`; Ausgangswert 59,8 KB (R-09).
- **Offline-Test**: `offline.spec.ts` unverändert grün; US3 prüft zusätzlich Neustart ohne Netz (US3-S9).

## Project Structure

### Documentation (this feature)

```text
specs/025-stille-tore/
├── spec.md
├── plan.md          # diese Datei
├── research.md      # R-01 bis R-12 (Machbarkeit belegt)
├── data-model.md    # Game.localOnly, AckRecord, TickerInput/TickerView, LinkCheck
├── quickstart.md    # Prüfen lokal und Gerätetest in der Halle
└── tasks.md
```

Keine `contracts/`: kein neues externes Interface (Dienst und Nachrichtenformat unverändert).

### Source Code (repository root)

```text
src/
├── domain/
│   ├── ticker-status.ts        # neu (PR 1, PR 2)
│   ├── takeover-text.ts        # neu (PR 1)
│   ├── live-switch.ts          # neu (PR 3)
│   ├── live-parent.ts          # tickerWho (PR 1)
│   ├── message-slot.ts         # Hinweise (PR 2)
│   ├── types.ts, export.ts     # Game.localOnly (PR 3)
│   └── help-entries.ts
├── platform/
│   ├── live-sender.ts          # progress, AckRecord, online (PR 2), localOnly (PR 3)
│   ├── live-watch.ts           # loaded, entry (PR 2)
│   ├── net.ts                  # neu (PR 2)
│   └── parent-ticker.ts        # adoptTickerConfig (PR 2), switchLive (PR 3)
├── ui/
│   ├── components/ticker-ui.tsx          # neu, nachgeladen (PR 1, PR 2)
│   ├── components/eltern-link-sheet.tsx  # neu, nachgeladen (PR 3)
│   ├── components/goal-list.tsx, ticker-sheets.tsx, start-offers.tsx
│   └── screens/game.tsx, new-game.tsx, spielplan.tsx, live-dashboard.tsx (2 Zeilen)
└── styles/app.css
tests/
├── unit/ticker-status.test.ts, takeover-text.test.ts, live-switch.test.ts, …
└── e2e/stille-tore-us{1,2,3,4,5,6}.spec.ts, stille-tore-helpers.ts, relay.ts
```

**Structure Decision**: bestehende Struktur `src/domain` (rein, 100 % Coverage) / `src/platform` (dünn) / `src/ui`; neue Oberfläche nachgeladen wegen des Bundle-Budgets.

## Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| Bundle-Budget (0,2 KB Luft) | Oberfläche nachladen, `LivePill` entfernen, Messung je PR (R-09) |
| Flackern der Statuszeile bei Herzschlag | Inhaltsschlüssel statt Sendezeit (F16, R-03) |
| Echo vor Konfiguration nach Neustart | „sichtbar“ nur mit `loaded` (R-01, SC-025-02) |
| Endstand nach Neustart nicht gesendet | Start sendet abweichende Spiele nach (R-03) |
| Layout iPhone SE | Band ≤ 88 px, Statuszeile ≤ 64 pt (F23, vorher 56), Experiment R-08; bestehende Layout-Tests unverändert |
| Planspiel-Zeile neben live geschaltetem Spiel | keine doppelte Karte; Hinweis an 026 (R-02) |
| Parallele Arbeit 026/027/028 | Brennpunkte oben; 025 ändert `live-dashboard.tsx` nur an 2 Zeilen |

## Ergebnis `/speckit-analyze` (29.11.2026)

Siehe Abschnitt am Ende von `tasks.md` („Analyse“). Kritische Befunde: 0.
