# Research: Eltern-Spieltag zum Lesen (Spec 026)

Gesichtet am 29.11.2026: `src/ui/screens/live-dashboard.tsx` (1009 Zeilen, Gliederung per grep), `src/domain/live-board.ts` (`boardView`, `stateOf`, `cardOf`, `planSection`), `src/domain/live-parent.ts` (`tickerLine`), `src/ui/use-goal-alert.ts`, `src/ui/hooks.ts` (`useGoalFlash`), `src/platform/signal.ts`, `src/ui/router.ts`, `src/ui/app.tsx`, `src/ui/screens/help.tsx` (`HelpView` mit `back`), `src/ui/components/viewer-nav.tsx`, `scripts/check-help.ts`, `scripts/check-bundle-size.ts`, `scripts/check-contrast.ts`, `vitest.config.ts`, `tests/e2e/live-helpers.ts`, `tests/e2e/visual.spec.ts`, Specs 025, 027, 028 (gezielt).

## R-W1 Architektur: neue Eltern-Ansicht, alter Bildschirm eingefroren

- **Decision**: Die Eltern-Ansicht entsteht neu in `src/ui/screens/spieltag/` (mehrere kleine Dateien). `live-dashboard.tsx` behält nur noch den Bildschirm der Trainer in der App (`AppDashboardScreen`, `Dashboard` mit `inApp`) und bleibt in Aufbau und Verhalten unverändert (F1, FR-W32). `ViewerScreen` zieht nach `src/ui/screens/spieltag/viewer-screen.tsx`, `useTicker` nach `src/ui/screens/spieltag/use-ticker.tsx` (von beiden Bildschirmen genutzt). `app.tsx` lädt die Eltern-Ansicht aus dem neuen Modul nach.
- **Rationale**: Die Daten sind grundverschieden aufgebaut: `boardView` liefert **eine Karte je Mannschaft** (Spec 006 FR-L14), der Spieltag braucht **Spiele je Abschnitt** (zwei laufende Spiele derselben Mannschaft, alle heutigen Planspiele, alle beendeten). Ein weiterer Modus in `Dashboard` hätte die Datei über 1300 Zeilen wachsen lassen und den eingefrorenen Trainer-Bildschirm bei jeder Eltern-Änderung mitgefährdet. Spec 028 ersetzt den Trainer-Bildschirm später durch denselben Spieltag; dann kann `live-dashboard.tsx` ganz entfallen.
- **Alternatives considered**: `Dashboard` um `mode: 'eltern'` erweitern (verworfen: Datei wächst, Trainer-Tests laufen bei jeder Eltern-Änderung mit); `boardView` umbauen (verworfen: Trainer-Bildschirm, Startbildschirm `otherGames`, `takeoverOffers` hängen daran; 025 ändert `live-board.ts`).

## R-W2 Gemeinsame Tafel: Schnittstelle und Datenquelle

- **Decision**: Zwei Teile, beide ab PR 1 auf `main`:
  1. **Datenquelle** `src/domain/tafel.ts`: `tafelOf(snap, ctx)` macht aus einem `LiveGameSnapshot` die fertigen Texte einer Tafel (Marke, Phase, Stand, "Zuletzt", Wer-tickert-Zeile, Aktualität) und ab PR 2 `torliste(snap)` für die Spielseite. Eingabe ist bewusst der Live-Stand und nicht `BoardEntry`: Spec 027 baut "Dein Spiel" aus dem Stand **des Handys** (FR-T32) und erzeugt ihn mit dem vorhandenen `buildSnapshot` (`src/domain/live-snapshot.ts`), Spec 028 und der Spieltag aus dem Stand vom Dienst.
  2. **Darstellung** `src/ui/components/tafel.tsx`: `Tafel` ist rein darstellend (nur Props, kein Empfänger, kein Speicher, keine Live-Ansage), Varianten über Props: `compact`, `framed`, `mark`, `phase`, `last`, `line`, `foot`. Gestapelte Darstellung bei großer Schrift ohne Prop über CSS (R-W4). Genaue Schnittstelle: `data-model.md`, Abschnitt "Schnittstelle Tafel".
- **Wiederverwendung ohne Änderung**: 027 setzt `mark={{ text: 'Du tickerst' }}`, `framed`, `foot={{ kind: 'primary', label: 'Weiter tickern' }}` und für "Kein Netz" bzw. "verworfen" `line={{ kind: 'note', alert: true, text }}`; 028 setzt `foot={{ kind: 'secondary', label: 'Zuschauen', ariaLabel: 'Zuschauen: …' }}`, `label="Läuft gerade"`, für "Keine Verbindung · Stand von 12:04 Uhr" `line={{ kind: 'note', alert: true, icon: 'no-signal', text }}`, `phase={null}` bei großer Schrift. Feste Höhe des Start-Kopfs regelt 028 im umgebenden Behälter; die Tafel hat keine eigene Mindesthöhe.
- **Rationale**: FR-W11, SC-026-06, R1-11; 028 darf erst nach dem Merge von PR 1 aufsetzen, muss dann aber nichts an der Tafel ändern.
- **Alternatives considered**: Tafel nimmt `BoardEntry` (verworfen: 027 hat keinen); Tafel ruft `tafelOf` selbst (verworfen: 028 braucht eigene Zeilen ohne Live-Stand, Komponententest ohne Domänendaten).

## R-W3 Spieltag-Modell je Spiel

- **Decision**: `src/domain/spieltag.ts` (neu): `spieltagView(board, serverNow, opts)` liefert `head` (Datum "Sa, 07.11.", Titel nur wenn nicht `DEFAULT_LIVE_TITLE`), `now` (laufende Spiele, Reihenfolge der Mannschaften, `compact` ab zwei sichtbaren), `soon` (heutige Planspiele ohne angelegtes Spiel und angelegte, nicht angepfiffene Spiele, nach Anstoß, ohne Anstoß am Ende), `past` (beendete Spiele, neueste zuerst), `empty` (Zustand ohne Spiel), ab PR 3 `filter`, `next`, frühere Spiele bis 10 Zeilen. Zuordnung zu "heute" und "beendet" über die vorhandene `stateOf`-Logik (Spec 006 FR-L16, Edge Case Mitternacht), ein Planspiel mit angelegtem Spiel ergibt eine Zeile (Spec 015 FR-P15, gleiche Regel wie `teamCard`: `gameId` bzw. Planspiel-Kennung bekannt).
- **Ticker-Regel F15** als reine Funktion in derselben Datei (`soon[i].tickable`): Planspiel von heute, nicht angelegt, nicht abgesagt, Anstoß in höchstens 30 Minuten oder vorbei, ohne Anstoß erfüllt, je Mannschaft nur das früheste. Die Bedingungen des Handys (Mannschaft erlaubt, kein Trainer-Handy, Verbindung) prüft die Oberfläche wie heute (`canTick`, `isTrainerDevice`, `state.relay`).
- **Wiederverwendung**: `live-board.ts` bekommt nur das Schlüsselwort `export` vor schon vorhandenen Helfern: in PR 1 `scoreOf`, `endLabel`, `goalLines`, `freshnessOf`, `runningPhase`; in PR 2 zusätzlich `stateOf`, `startOf`, `dayOf`, `shortDay`, `dateParts`, `onDashboard`, `versus`, `compareEntries`-Nutzung bleibt (schon importiert). Keine Logikänderung, keine Zeile in den Bereichen, die 025 ändert (`applySnapshot`, Status).

## R-W4 Große Schrift und 320 pt

- **Decision**: Die Schriften der App sind in px gesetzt (`tokens.css`, `base.css`: `font-size: 16px`). "Browser-Schriftgröße 200 %" wirkt deshalb wie Seitenzoom: die CSS-Breite halbiert sich (iPhone SE: 375 → 188 px). Die Tafel stapelt per **Container-Abfrage** auf ihre eigene Breite (`container-type: inline-size`, Grenze etwa 330 px, Feinwert in der Umsetzung so, dass 343 px Inhaltsbreite des iPhone SE nebeneinander, 288 px bei 320 pt Breite gestapelt sind). Der Kopf bricht mit `flex-wrap` auf zwei Zeilen um. Tests: Breite 320 px und 188 px (wie bisher `live-us3` "006 FR-L12 FR-L18 … bei 320 pt (große Schrift, Zoom)").
- **Machbarkeit**: Container-Abfragen laufen ab iOS 16 und Chrome 105 (Zielgeräte iOS 17+, Constitution) und in den Playwright-Profilen (WebKit, Chromium). Rückfall ohne Container-Abfrage: `flex-wrap` der Zeile (stapelt ebenfalls, nur ohne Zentrierung).
- **Alternatives considered**: `@media (max-width)` (verworfen: die Tafel steht in 028 im Kopf des Starts und in 027 mit Rahmen, also bei anderer Breite als die Seite); Schalter-Prop `stacked` (verworfen: der Aufrufer kennt die Schriftgröße nicht).

## R-W5 Spielseite: Weg und Verbindung

- **Decision**: Neue Route `#/live/<Daten>/tore/<Mannschaft>/<Spiel-ID>` (`router.ts`: Route `liveView` bekommt `goals: { team, id } | null`, wie heute `help`). `#/live/<Daten>/spiel/<id>` bleibt der Spielbildschirm der Eltern (Spec 024). `ViewerScreen` hält den Spieltag wie bei der Hilfe eingehängt und nur verborgen (`hidden`), damit die Verbindung, Tor-Hinweise und Ansage weiterlaufen (US1-S14, US2-S6, FR-W25). Beim Verlassen des Spieltags merkt sich `ViewerScreen` `window.scrollY` und stellt es bei der Rückkehr wieder her (US1-S16, US2-S10). "‹ Spieltag" ruft `history.back()`, wenn die Seite aus dem Spieltag geöffnet wurde, sonst `navigate(<Daten>)` (Neuladen auf der Spielseite, US2-S10).
- **Spielmenü "…"** als eigene Komponente `src/ui/components/spielmenue.tsx` mit Liste von Einträgen (`items`); 026 liefert "Spiel übernehmen", 028 ergänzt "Stand als Text teilen" ohne Änderung der Komponente.
- **Hilfe**: `HelpView` hat schon `back`; die Eltern-Hilfe bekommt `back={{ label: 'Spieltag', path }}` mit Pfeil "‹" und 64 pt (kleine Änderung in `help.tsx`, nur Darstellung des Zurück-Knopfs).

## R-W6 "Ton" (US6)

- **Decision**: Gleicher Speicher-Schlüssel wie heute (`torticker-goal-sound`, Werte `'1'`/`'0'`), damit ein gemerktes "Ton bei Toren" weiter gilt (F21, US6-S5). Angezeigter Zustand = `gemerkt an && audioReady()`. Tipp auf den Knopf: gemerkt aus → an, `playGoalSignal()` (Probeton, schaltet frei); gemerkt an und frei → aus; gemerkt an, aber gesperrt → `playGoalSignal()` (frei + Probeton), bleibt an. Berührung irgendwo (`onClick`/`onTouchEnd` am Spieltag, wie heute `unlock`) → `unlockAudio()` ohne Probeton. Der Knopf stoppt die Weitergabe seines Tipps (wie heute `only`), sonst schaltet die Seitenberührung zuerst frei.
- **Screenreader**: `<button role="switch" aria-checked>` mit `aria-label="Ton"`, sichtbarer Text "Ton an"/"Ton aus" für Screenreader verborgen (`aria-hidden` auf dem Wort an/aus), damit der Zustand einmal angesagt wird (US6-S7). Lautsprecher-Symbol als Linien-Icon.
- **iOS-Grenzen** (Constitution, Technische Rahmenbedingungen): keine Vibration-API auf iOS (Vibration nur Android, wie Spec 020 FR-E24); Ton nur nach Berührung (deshalb F21). Kein Wake Lock auf der Eltern-Seite (Spec 020).

## R-W7 Merken auf dem Gerät

- `torticker-spieltag-filter:<Thema des Links>` (je Link getrennt; Kürzel der Mannschaft oder `all`, US4) und `torticker-spieltag-hinweis` (`'1'`, US7) in `localStorage`, jeder Zugriff in `try/catch` (privates Surfen: gilt bis zum Neuladen, US4-S3, US7-S2). Kein Konto, kein Dienst, keine IndexedDB-Änderung, keine Migration. Der alte Schlüssel `torticker-recent-filter` ("Letzte Spiele") wird nicht mehr gelesen, aber nicht gelöscht.

## R-W8 Bundle-Budget

- **Gemessen am 29.11.2026** (`npm run build`, `npm run budget`): Einstiegs-Skripte zusammen **59,8 KB von 60 KB gzip** (Hauptpaket 52,6 KB), `live-dashboard`-Chunk 7,3 KB gzip (nachgeladen).
- **Decision**: 026 fügt dem Einstieg **nichts** hinzu. Tafel, `tafel.ts`, `spieltag.ts`, Spielseite und Spielmenü werden nur aus nachgeladenen Modulen importiert (`viewer-screen.tsx` über `app.tsx`-`Lazy`). Die neuen Stylesheets `tafel.css` und `spieltag.css` werden in `main.tsx` eingebunden (CSS zählt nicht zum JS-Budget). Jeder PR misst mit `npm run budget`; ein Anstieg der Einstiegssumme ist ein Fehler.
- **Hinweis für 028**: Der Startbildschirm liegt im Hauptpaket. 028 muss die Tafel dort nachladen (z. B. `Lazy`), sonst reißt das Budget. Für 025 gilt dasselbe für jede Zeile im Spielbildschirm.

## R-W9 Abgrenzung zu 025, 027, 028 in gemeinsamen Dateien

| Datei | 025 | 026 | 027 | 028 |
|---|---|---|---|---|
| `src/ui/screens/live-dashboard.tsx` | höchstens die Props an `TakeoverSheet`/`BusySheet` in `useTicker` (Rückfrage mit Namen, FR-F35 Zeile 2 "bis 026 der Zweitknopf auf der Karte") | PR 2: `ViewerScreen` und `useTicker` herausziehen, `GoalSound`, `DashRecent`, `DashPlan` exportieren; sonst nichts | nichts (Eltern-Wege liegen ab 026 in `spieltag/`) | ersetzt den Bildschirm (US3) |
| `src/ui/components/ticker-sheets.tsx` | Wortlaute der Rückfragen (FR-F35) | nichts | ersetzt Namens- und Bestätigungsblatt | – |
| `src/domain/live-board.ts` | `applySnapshot`, Status, Echo | PR 1: nur `export` vor vorhandenen Helfern | – | – |
| `src/ui/screens/spieltag/*`, `tafel.tsx`, `tafel.ts`, `spieltag.ts` | – | neu | ändert Spielseite (freies Spiel), "Dein Spiel", Ticker-Knopf-Ziel | nutzt Tafel, Spielseite, Spielmenü; App-Modus des Spieltags |
| `src/domain/help-entries.ts`, `src/styles/app.css`, `tests/e2e/visual.spec.ts-snapshots/` | gemeinsam, nacheinander mergen (orchestrierung.md Abschnitt 3) | | | |

- **Reihenfolge**: Wird 025 mit einer Änderung an `useTicker` vor 026 PR 2 gemergt, übernimmt PR 2 diese beim Herausziehen (vor dem Herausziehen `git log -p origin/main -- src/ui/screens/live-dashboard.tsx` seit dem Abzweig prüfen). Ist 026 PR 2 zuerst auf `main`, setzt 025 seine Änderung in `src/ui/screens/spieltag/use-ticker.tsx` (der Orchestrator zieht nach, merge, kein Force-Push).
- 026 PR 1 berührt `live-dashboard.tsx` nicht und kann parallel zu jeder 025-Arbeit laufen.

## R-W10 PR-Schnitt und F2

- F2 verlangt, dass US1, US2 und US3 gemeinsam auf `main` gehen; vorab darf nur "die Tafel als Baustein" gemergt werden. Orchestrierung und Auftrag verlangen als ersten PR die Tafel, damit 028 aufsetzen kann.
- **Decision**: US1 wird geteilt. **PR 1** (`claude/redesign-026-us1-tafel`) liefert den Baustein: `tafel.ts`, `Tafel`, `tafel.css`, Komponententest; keine sichtbare Änderung der App, daher kein Hilfe-Eintrag (Constitution IX gilt für sichtbare Änderungen) und keine Referenzbilder. **PR 2** (`claude/redesign-026-us1-us3-spieltag`) liefert den Eltern-Spieltag (Rest von US1), US2 und US3 gemeinsam (F2). **PR 3** (`claude/redesign-026-us4-us7`) liefert US4 bis US7 (unabhängig, F2).
- **Hilfe-Abdeckung in PR 1**: Das Qualitätstor zählt jede Szenario-ID `026 USn-Sm` in `tests/**` als umgesetzte Story (`scripts/check-help.ts`). Der Komponententest in PR 1 trägt deshalb die Anforderungs-IDs (`026 FR-W06 … FR-W13`, `SC-026-06`) und bekommt die Szenario-ID `026 US1-S20` erst in PR 2 zusammen mit dem Hilfe-Eintrag `eltern-dashboard` (Quelle `026 US1`).
- **028**: entwickelt ab dem Merge von PR 1, merged US1+US2 nach PR 2 (R1-11); 028 US3 nach PR 3.

## R-W11 Testkennungen

- Neue Kennungen statt `dash-*` (die der Trainer-Bildschirm weiter benutzt): `spieltag` (Wurzel), `spieltag-kopf`, `spieltag-status`, `spieltag-fuss`, `abschnitt-jetzt|gleich|vorbei`, `tafel` mit `data-team`, `data-game`, `data-compact`, darin `tafel-marke`, `tafel-phase`, `tafel-stand`, `tafel-zuletzt`, `tafel-zeile`, `tafel-fuss`; `zeile` (Gleich/Vorbei) mit `data-team`, `data-game`, `data-plan`; `tick-<plan-id>`, `selbst-tickern`, `spielseite`, `spielseite-zurueck`, `torliste`, `tor`, `trenner`, `spielmenue`, `ton`, `filter`, `hinweis`, `naechstes-spiel`, `kopf-teilen`, `kopf-hilfe`, `viewer-msg` (bleibt). Helfer in `tests/e2e/spieltag-helpers.ts` (`tafel(page, 'E2')`, `zeile(page, 'E1')`, `schmal(page)`, `zoom200(page)`).
- Bestehende Tests, die die Eltern-Ansicht prüfen, werden auf diese Kennungen und die neuen Wortlaute umgestellt. Prüft ein Test ein Verhalten, das 026 ersetzt (Aufklappen, Leiste, "Letzte Spiele", Schalter "Ton bei Toren"), tritt an seine Stelle die Prüfung des ersetzenden 026-Szenarios mit beiden IDs im Namen; nichts wird ersatzlos gestrichen oder abgeschwächt.
