# Implementation Plan: Eltern-Spieltag zum Lesen (Spec 026, Welle 1)

**Branch**: `026-eltern-spieltag` (Arbeitszweige `claude/redesign-026-*`, siehe PR-Schnitt) | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md) | **Mockup**: https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3, Reiter "Mama schaut zu")

**Input**: `specs/026-eltern-spieltag/spec.md`, `docs/redesign-spieltag/orchestrierung.md`, `docs/redesign-spieltag/r1-quer-review.md`; Entscheidungen in [research.md](research.md) (R-W1 bis R-W11), Modelle und Tafel-Schnittstelle in [data-model.md](data-model.md), Prüfweg in [quickstart.md](quickstart.md).

## Summary

Der Link für Eltern zeigt statt des Dashboards mit aufklappbaren Karten einen **Spieltag** mit den Abschnitten "Jetzt" (Tafeln), "Gleich" und "Vorbei", Kopf mit Teilen, Hilfe und später "Ton", ohne Leiste unten. Grundlage ist eine **gemeinsame Tafel** (`src/domain/tafel.ts` als Datenquelle aus dem Live-Stand, `src/ui/components/tafel.tsx` rein darstellend), die 027 ("Dein Spiel") und 028 (Trainer-Start) ohne Änderung wiederverwenden (R-W2). Die Eltern-Ansicht entsteht als neue Bildschirme in `src/ui/screens/spieltag/`; der Trainer-Bildschirm "Spiele verfolgen" bleibt in `live-dashboard.tsx` eingefroren (F1, R-W1). Neue Spielseite "Alle Tore" mit Spielmenü "…" (FR-W34). Kein neues Datenfeld, kein Eingriff in `relay/` oder das Nachrichtenformat, nichts im Hauptpaket (Budget 59,8 von 60 KB, R-W8).

## Technical Context

**Language/Version**: TypeScript ~6.0 (strict), Preact 11, Vite 8 (wie `specs/001-spiel-erfassen/plan.md`)

**Primary Dependencies**: keine neue Laufzeit-Abhängigkeit

**Storage**: IndexedDB unverändert; drei Schlüssel in `localStorage` (einer vorhanden, zwei neu, data-model.md), kein Konto, kein Dienst

**Testing**: Vitest (Projekt `unit` mit 100 % Branch-Coverage für `src/domain/**`, Projekt `component` mit jsdom und `@testing-library/preact`), Playwright (Profile `iphone`, `iphone-se`, `android`), axe-core, Kontrastmatrix (`scripts/check-contrast.ts`), Bundle-Budget (`scripts/check-bundle-size.ts`), Hilfe-Abdeckung (`scripts/check-help.ts`), Netzwerk-Wächter

**Target Platform**: PWA, iOS 17+ Safari und WhatsApp-Browser, aktuelles Android Chrome; Maßstab iPhone SE 375 × 667 pt, Hochformat

**Project Type**: Einzelprojekt (statische PWA plus `relay/`, das unverändert bleibt)

**Performance Goals**: Spieltag aktualisiert sich ohne Neuladen (wie heute, Empfänger unverändert); keine zusätzlichen Netzanfragen

**Constraints**: offline zuletzt bekannter Stand (FR-W33); Hauptpaket bzw. Einstiegs-Skripte < 60 KB gzip, gemessen 59,8 KB, 026 fügt nichts hinzu; nur Tokens aus `design/`; alle Bedienelemente ≥ 64 pt, Kopf- und Filterknöpfe ≥ 64 × 64 pt (F5)

**Scale/Scope**: bis zu 6 Mannschaften je Live-Spieltag, bis zu 90 gehaltene Spiele (`MAX_GAMES`); 7 User Stories, 3 PRs

## Constitution Check

*GATE vor Phase 0 und nach Phase 1 geprüft: bestanden, keine Abweichung.*

| Prinzip | Prüfung | Status |
|---|---|---|
| I. Spielfeldrand zuerst | Eltern lesen ohne Tipp (SC-026-01); alle Aktionen ≥ 64 pt, Kopf- und Filterknöpfe ≥ 64 × 64 pt, nichts verschachtelt (FR-W29); die Tafel ist kein Riesenknopf (F4); keine Geste als einziger Weg (Zurück-Pfeil neben Browser-Geste) | erfüllt |
| II. Offline-first und lokal | gleiche Verbindung, gleiche Nachrichten, keine Anfrage an Dritte (FR-W31, Netzwerk-Wächter); offline letzter Stand (FR-W33); Filter, Ton, Hinweis nur auf dem Gerät | erfüllt |
| III. Datensparsamkeit | nichts Neues sichtbar: Torschützen wie Spec 006 FR-L10, "Zuletzt" ohne Gegner-Freitext (F18); keine Kader auf dem Spieltag; Tickernde nur Vorname bzw. "Trainer <Name>" | erfüllt |
| IV. Test-first | je Szenario ein E2E-Test mit ID (`026 USx-Sy`), US1-S20 als Komponententest; Unit-Tests für `tafel.ts`, `spieltag.ts` (100 % Branches) vor der Umsetzung; jede FR-W hat einen Test (Abdeckung in tasks.md) | erfüllt |
| V. Zeit ist Berechnung | Minute und "in 10 Min" aus Zeitstempeln (`deriveClock`, Serverzeit), kein Zähler; `useNow` nur als Neuzeichnen-Takt | erfüllt |
| VI. Einfachheit | keine Abhängigkeit; Wiederverwendung von Empfänger, `useGoalAlert`, `useGoalFlash`, `useTicker`, `HelpView`, Spec-024-Abläufen; Container-Abfrage statt Schriftgrößen-Erkennung | erfüllt |
| VII. Vereinsdesign | nur Tokens (Stylelint ohne Farbwerte außerhalb `tokens.css`); Tafel `card`/`ink`/`radius-md`, Marke `rot-tief`/`on-rot`, Name `rot-hell`/`ink`; Linien-Icons, keine Emojis; Kontrastmatrix ergänzt, wo neue Paare entstehen | erfüllt |
| VIII. Kostenfrei | keine neuen Dienste, keine zusätzlichen Zeilen im Dienst | erfüllt |
| IX. Hilfe | Hilfe-Einträge im selben PR wie die Story (PR 2: `eltern-dashboard`, `alle-tore`, `wer-tickert`, `eltern-tickern`, `keine-meldung`, `keine-verbindung`, `eltern-teilen`, `eltern-home`, `vorlage`, Wort in `letzte-spiele`; PR 3: `eltern-filter`, `letzte-spiele`, `tor-hinweis`, `eltern-dashboard`); PR 1 ohne sichtbare Änderung, daher ohne Eintrag (R-W10) | erfüllt |
| Technische Rahmenbedingungen | iOS: keine Vibration-API (Vibration nur Android, unverändert), Ton erst nach Berührung (F21, R-W6), kein Wake Lock auf der Eltern-Seite (Spec 020); Hochformat; Layout am iPhone SE geprüft | erfüllt |

## Project Structure

### Documentation (this feature)

```text
specs/026-eltern-spieltag/
├── spec.md
├── plan.md          # diese Datei
├── research.md      # R-W1 bis R-W11
├── data-model.md    # Tafel-Schnittstelle, Spieltag-Modell, Speicher
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── domain/
│   ├── tafel.ts                 # neu (PR 1, US2-Teil in PR 2): tafelOf, tafelTicker, tafelLineText, torliste
│   ├── spieltag.ts              # neu (PR 2, PR 3): spieltagView, formatShortDay, Ticker-Regel F15
│   ├── live-board.ts            # nur `export` vor vorhandenen Helfern (PR 1, PR 2)
│   └── help-entries.ts          # Einträge laut Spec-Abschnitt "Hilfe" (PR 2, PR 3)
├── ui/
│   ├── components/
│   │   ├── tafel.tsx            # neu (PR 1): gemeinsame Tafel
│   │   ├── spielmenue.tsx       # neu (PR 2): Menü "…" mit Einträgen (028 ergänzt Einträge)
│   │   └── viewer-nav.tsx       # entfällt (PR 2)
│   ├── screens/
│   │   ├── spieltag/            # neu
│   │   │   ├── viewer-screen.tsx    # PR 2: Link für Eltern (aus live-dashboard.tsx), Empfänger, Hilfe/Spielseite eingehängt
│   │   │   ├── eltern-spieltag.tsx  # PR 2: Kopf, Status, Abschnitte, Fußzeile
│   │   │   ├── spieltag-kopf.tsx    # PR 2: Wappen, "Spieltag", Datum, Teilen, Hilfe (PR 3: Ton)
│   │   │   ├── spiel-zeile.tsx      # PR 2: Zeilen "Gleich" und "Vorbei", Ticker-Knopf-Karte
│   │   │   ├── spielseite.tsx       # PR 2: "Alle Tore"
│   │   │   ├── use-ticker.tsx       # PR 2: aus live-dashboard.tsx gezogen, für GameRef verallgemeinert
│   │   │   ├── filter-leiste.tsx    # PR 3
│   │   │   ├── ton-knopf.tsx        # PR 3
│   │   │   ├── erster-hinweis.tsx   # PR 3
│   │   │   └── spielplan-abschnitt.tsx  # PR 3 (gefiltert, ohne "Vergangene Spiele")
│   │   ├── live-dashboard.tsx   # PR 2: ViewerScreen und useTicker heraus, Exporte; Trainer-Bildschirm unverändert
│   │   └── help.tsx             # PR 2: Zurück "‹ Spieltag" 64 pt (Darstellung `back`)
│   ├── router.ts                # PR 2: Route `liveView` mit `goals` (`/live/<Daten>/tore/<Mannschaft>/<id>`)
│   └── app.tsx                  # PR 2: `loadViewer` aus `screens/spieltag/viewer-screen`
├── styles/
│   ├── tafel.css                # neu (PR 1)
│   ├── spieltag.css             # neu (PR 2, PR 3)
│   └── app.css                  # PR 2: `.viewer-nav*` entfernen; PR 3: `.dash-sound*` entfernen, sobald `GoalSound` nirgends mehr genutzt wird
└── main.tsx                     # PR 1/PR 2: Stylesheets einbinden
tests/
├── unit/tafel.test.ts, unit/spieltag.test.ts
├── component/tafel.test.tsx
└── e2e/eltern-spieltag-us1.spec.ts … eltern-spieltag-us7.spec.ts, eltern-spieltag-sc.spec.ts, spieltag-helpers.ts
```

**Structure Decision**: Einzelprojekt; neue Eltern-Ansicht als eigener Ordner unter `src/ui/screens/spieltag/`, damit `live-dashboard.tsx` nicht weiter wächst und 027/028 auf kleine Dateien zugreifen (R-W1).

## Betroffene Dateien je PR und User Story (Brennpunkte genau)

### PR 1 · US1 Baustein Tafel (`claude/redesign-026-us1-tafel`)

| Datei | Änderung |
|---|---|
| `src/domain/tafel.ts` (neu) | `tafelOf`, `tafelTicker`, `tafelLineText` nach data-model.md: Phase F7, Marke inkl. FR-W17, Stand/"–:–", "Zuletzt" FR-W09/US1-S17, Wer-tickert-Zeile F8, Aktualität F9 |
| `src/domain/live-board.ts` | **nur** `export` vor `scoreOf`, `endLabel`, `goalLines`, `freshnessOf` (keine Logik, keine Zeile in `applySnapshot`/Status, die 025 ändert) |
| `src/ui/components/tafel.tsx` (neu) | `Tafel` nach data-model.md, Funkloch- und Punkt-Symbol inline |
| `src/styles/tafel.css` (neu), `src/main.tsx` | Tafel-Stile aus Tokens, Container-Abfrage (R-W4), Kompaktform, Rahmen, Hervorhebung mit `prefers-reduced-motion` |
| `scripts/check-contrast.ts` | nur falls neue Paare: `rot-text` auf `card` (Warnung in der Tafel), `on-rot` auf `rot-tief` als Marke (vorhanden) |
| `live-dashboard.tsx`, `game.tsx`, `start-offers.tsx`, `live-sender.ts`, `live-receiver.ts`, `help-entries.ts`, `app.css`, Referenzbilder | **unverändert** |

### PR 2 · US1 Spieltag, US2 Spielseite, US3 Ticker-Wege (`claude/redesign-026-us1-us3-spieltag`)

| Datei | Änderung |
|---|---|
| `src/domain/spieltag.ts` (neu) | `spieltagView` (Kopf, Jetzt/kompakt, Gleich mit Texten FR-W14, Vorbei heute FR-W15, leerer Spieltag US1-S12, `alerts`), `formatShortDay`, Ticker-Regel F15 (`tickable`) |
| `src/domain/tafel.ts` | US2: `torliste` (Spalten, Trenner FR-W18, Elfmeterschießen) |
| `src/domain/live-board.ts` | **nur** `export` vor `stateOf`, `startOf`, `dayOf`, `shortDay`, `dateParts`, `onDashboard`, `versus` |
| `src/ui/screens/live-dashboard.tsx` | (1) `ViewerScreen` und `sameView` nach `spieltag/viewer-screen.tsx` verschieben; (2) `useTicker` und `TickerSheet` nach `spieltag/use-ticker.tsx` verschieben, Aufruf in `Dashboard` über eine Abbildung `BoardCard → GameRef` (Verhalten für Trainer unverändert, auch "Weiter tickern" ab 5 Min auf dem Trainer-Bildschirm); (3) `export` vor `GoalSound`, `savedGoalSound`, `DashRecent`, `DashPlan` (Übergang F3); (4) Import von `ViewerNav` entfällt. `Card`, `Dashboard`, `AppDashboardScreen`, Texte und Testkennungen des Trainer-Bildschirms bleiben (FR-W32). Abgrenzung zu 025: research.md R-W9 |
| `src/ui/screens/spieltag/use-ticker.tsx` (neu, verschoben) | gleiche Logik; neu: `menu(game)` (Spielmenü-Eintrag "Spiel übernehmen" nur für Eltern mit Recht, laufend, fremd; Beschriftung auch nach 5 Min "Spiel übernehmen", F16), `tick(row)` für "Gleich"-Zeilen (F15 + `canTick`, kein Trainer-Handy, `relay === 'live'`), `resume(game)` ("Weiter tickern" als Tafel-Fuß, US1-S11, inkl. WhatsApp-Fall FR-E14), `missing` als fester Platz (US3-S9) |
| `src/ui/screens/spieltag/viewer-screen.tsx` (neu) | Empfänger wie bisher (`newReceiver`), Spieltag, Hilfe und Spielseite eingehängt (R-W5), Teilen aus dem Kopf (Toast "Link kopiert." / "Teilen hat nicht geklappt."), Manifest (`pointManifestTo`), `liveView` merken, ungültiger Link "Dieser Link für Eltern ist nicht gültig. …" (US1-S18), Tor-Ansage außerhalb `main` |
| `src/ui/screens/spieltag/eltern-spieltag.tsx`, `spieltag-kopf.tsx`, `spiel-zeile.tsx` (neu) | Kopf (US1-S1), Statuszeile nur "Verbinde …"/"Keine Verbindung · Stand von … Uhr. Aktualisiert sich von selbst." (F10), Abschnitte als `h2`, Tafeln mit Fuß "Alle Tore" bzw. "Weiter tickern", Zeilen, "neu ausgestellt" (US1-S18), Fußzeile "Aktualisiert sich von selbst."; Übergang F3: `GoalSound` unter dem Kopf, `DashPlan` ohne "Vergangene Spiele", `DashRecent` unter "Vorbei" |
| `src/ui/screens/spieltag/spielseite.tsx` (neu), `src/ui/components/spielmenue.tsx` (neu) | Spielseite US2-S1 bis S16, Menü mit Einträgen (64 × 64 pt, Name "Spielmenü"); Rückfrage über `TakeoverSheet` mit Wortlaut 025 FR-F35 Zeile 2 |
| `src/ui/router.ts`, `src/ui/app.tsx` | Route `/live/<Daten>/tore/<Mannschaft>/<id>`; `loadViewer` aus neuem Modul |
| `src/ui/screens/help.tsx` | Zurück-Knopf mit "‹" und 64 pt, wenn `back` gesetzt (Eltern: "‹ Spieltag") |
| `src/ui/components/viewer-nav.tsx` | löschen (US1-S1) |
| `src/styles/spieltag.css` (neu), `src/main.tsx`, `src/styles/app.css` | Spieltag-Stile aus Tokens; in `app.css` `.viewer-nav*` entfernen, `body`-Abstand unten ohne Leiste für die Eltern-Ansicht |
| `src/domain/help-entries.ts` | Einträge PR 2 (siehe Constitution IX) |
| `game.tsx`, `start-offers.tsx`, `live-sender.ts`, `live-receiver.ts` | **unverändert** (`live-receiver.ts` wird nur genutzt) |
| `tests/e2e/visual.spec.ts`, `visual.spec.ts-snapshots/` | `dashboard-*.png` (6) ersetzt durch `spieltag-{hell,dunkel}` und `spielseite-{hell,dunkel}` je Profil (12) |

### PR 3 · US4 bis US7 (`claude/redesign-026-us4-us7`)

| Datei | Änderung |
|---|---|
| `src/domain/spieltag.ts` | US4 Filter (alle Abschnitte, `alerts`, kompakt nach Filter, unbekanntes Kürzel → "Alle"); US5 `empty` nach FR-W26, `next` ("Nächstes Spiel: Sa, 14.11. · 10:00", Heim-/Auswärtsspiel), Vorbei bis 10 Zeilen (F13), `pastTitle`, Wochentage US5-S9; Spielplan-Zeilen ab morgen gefiltert |
| `src/ui/screens/spieltag/filter-leiste.tsx`, `ton-knopf.tsx`, `erster-hinweis.tsx`, `spielplan-abschnitt.tsx` (neu) | US4, US6, US7, US5-S7 |
| `src/ui/screens/spieltag/eltern-spieltag.tsx`, `spieltag-kopf.tsx`, `viewer-screen.tsx` | Filter einbauen, `GoalSound` durch `ton-knopf` im Kopf ersetzen, `DashRecent`/`DashPlan` durch Vorbei bzw. `spielplan-abschnitt` ersetzen, Hinweis zwischen Kopf und Filter; Tor-Hinweise nach Filter |
| `src/ui/screens/live-dashboard.tsx` | **unverändert** (Exporte bleiben, bis 028 den Bildschirm ersetzt) |
| `src/styles/spieltag.css` | Filter, Ton, Hinweis, Block "Nächstes Spiel" |
| `src/domain/help-entries.ts` | `eltern-filter` (neu), `letzte-spiele`, `tor-hinweis`, `eltern-dashboard` |
| `tests/e2e/visual.spec.ts-snapshots/` | `spieltag-*` neu (Kopf mit "Ton", Filter, Hinweis) |

## PR-Schnitt und Reihenfolge

| # | Zweig | Inhalt | Voraussetzung | Danach möglich |
|---|---|---|---|---|
| PR 1 | `claude/redesign-026-us1-tafel` | US1 Baustein: `tafel.ts`, `Tafel`, `tafel.css`, Komponententest, Unit-Tests; ohne sichtbare Änderung | P026 | **028 startet** (Tafel auf `main`); PR 2 |
| PR 2 | `claude/redesign-026-us1-us3-spieltag` | US1 Spieltag, US2 Spielseite, US3 Ticker-Wege gemeinsam (F2); Anpassung bestehender Tests, Referenzbilder, Hilfe | Entwicklung ab Merge von PR 1; **Merge erst nach dem 025-PR mit FR-F35 Zeile 2** (US2-S12/S15 prüfen dessen Wortlaut, R-W9) | 028 US1+US2 mergen (R1-11); PR 3; 027 (nach 025) |
| PR 3 | `claude/redesign-026-us4-us7` | US4 Filter, US5 unter der Woche, US6 Ton, US7 Hinweis | PR 2 gemergt | 028 US3 (braucht 026 US1 bis US5); 027 (U026b) |

- PR 2 darf intern gestapelt entwickelt werden (`claude/redesign-026-us2-spielseite`, `claude/redesign-026-us3-ticker` auf PR 2), geht aber als **ein** PR auf `main` (F2).
- `help-entries.ts`, `src/styles/*.css`, `visual.spec.ts-snapshots/` sind gemeinsam genutzt: nacheinander mergen, danach offene Zweige nachziehen (orchestrierung.md Abschnitt 3).
- Gleichzeitige Umsetzer in Worktrees: PR 1 hat keine gemeinsamen Dateien mit 025 außer `live-board.ts` (nur `export`) und `main.tsx`; PR 2 überschneidet sich mit 025 nur in `live-dashboard.tsx` (`useTicker`) und `help-entries.ts`.

## Teststrategie

### Neu

| Datei | Inhalt | PR |
|---|---|---|
| `tests/unit/tafel.test.ts` | `026 FR-W06`/`FR-W09`/`FR-W10`/`FR-W17`, F7, F8, F9: alle Phasen, Marken, "Zuletzt"-Varianten (US1-S17), Ticker-Zeilen, Aktualität; US2: `torliste` (US2-S2 bis S4) | 1, 2 |
| `tests/component/tafel.test.tsx` | `026 FR-W06 FR-W08 FR-W10 FR-W11 SC-026-06`: drei Kontexte (Spieltag normal/kompakt, Rahmen + "Du tickerst" + Hauptknopf, Fuß "Zuschauen"), optionale Teile einzeln gesetzt/weggelassen ohne Änderung der übrigen Teile, kein Bedienelement außer dem Fuß, Bereich mit Stand als Text; in PR 2 um die Szenario-ID `026 US1-S20` ergänzt (R-W10) | 1, 2 |
| `tests/unit/spieltag.test.ts` | Abschnitte, Reihenfolge, kompakt, Gleich-Texte, Vorbei, leer, Mitternacht, Planspiel+Spiel eine Zeile, F15 (12:00 vs. 11:59, überfällig, ohne Anstoß, abgesagt, angelegt, früheste je Mannschaft); PR 3: Filter, FR-W26, 10 Zeilen, Wochentage | 2, 3 |
| `tests/e2e/spieltag-helpers.ts` | Helfer und Testdaten (Testdaten der Spec, fiktive Namen, Trainer "Jonas") | 2 |
| `tests/e2e/eltern-spieltag-us1.spec.ts` | `026 US1-S1` bis `US1-S19`, `SC-026-03` (Teil), `SC-026-09` (Textprüfung der Ansicht), Kompaktform-Höhe (US1-S20, gemessen) | 2 |
| `tests/e2e/eltern-spieltag-us2.spec.ts` | `026 US2-S1` bis `US2-S16` | 2 |
| `tests/e2e/eltern-spieltag-us3.spec.ts` | `026 US3-S1` bis `US3-S12` | 2 |
| `tests/e2e/eltern-spieltag-us4.spec.ts` … `-us7.spec.ts` | je Story alle Szenarien | 3 |
| `tests/e2e/eltern-spieltag-sc.spec.ts` | `SC-026-02` (genau 10 bzw. 6 Bedienelemente), `SC-026-04`, `SC-026-05` (alle Aktionen ≥ 64 pt, Kopf/Filter ≥ 64 × 64) hell und dunkel | 3 |
| `tests/unit/help-entries.test.ts` | `SC-026-09`: Eltern-Einträge ohne "Dashboard", "Zuschauer-Link", "Spiele verfolgen" | 2 |

### Bestehende Tests, die brechen und angepasst werden (Eltern-Ansicht, grep `tests/e2e/` nach `dash-`, `dashboard`, `viewer-nav`, Wortlauten)

Gemeinsamer Helfer zuerst: `tests/e2e/live-helpers.ts` (`openViewer` wartet auf `spieltag` statt `dashboard`; `sampleDashboard` ohne Aufklappen, öffnet für Bild und axe zusätzlich die Spielseite).

| Datei | Was bricht | PR |
|---|---|---|
| `a11y.spec.ts` | `dash-toggle-`, `dash-details-`, `dash-fresh-`, `dash-stale-`, `viewer-nav-help`; `dash-sound`/`dash-sound-locked` erst in PR 3 | 2, 3 |
| `dienst-us1.spec.ts` | `dash-empty`, `dash-phase-`, `dash-retired`, `dash-score-`, `dash-status` (Wortlaut "Aktualisiert sich automatisch" entfällt) | 2 |
| `dienst-us2.spec.ts` | `dash-retired`, `dash-card-` | 2 |
| `dienst-us3.spec.ts` | `dash-card-`, `dash-phase-`, `dash-score-`; `dash-recent*` ("Letzte Spiele") in PR 3 | 2, 3 |
| `eltern-tickern.spec.ts` | alle Einstiege: `dash-tick-`, `dash-resume-`, `dash-takeover-` (jetzt Spielmenü), `dash-missing` ("Spiel nicht dabei? Selbst tickern"), `dash-ticker-` ("… tickert" statt "… tickert bereits"), `dash-toggle-`; SC-026-07: jeder Test bleibt, nur Einstiege angepasst | 2 |
| `erster-start-us1.spec.ts` | Zuschauer-Teil wartet auf `dashboard` | 2 |
| `erster-start-us4.spec.ts` | Schalter `dash-sound`, `.dash-sound__knob` (US6) | 3 |
| `hilfe-eltern.spec.ts` | `viewer-nav`, `viewer-nav-dash|help|share` (Kopf statt Leiste), `dash-empty`, `dashboard` | 2 |
| `live-einfach-us1.spec.ts` | Zuschauer: `dash-card-`, `dash-score-` | 2 |
| `live-einfach-us3.spec.ts` | `dash-toggle-`, `dash-goal`, `dash-status`, `dash-title`, `viewer-nav-help`; `dash-sound*` in PR 3; `dash-goal-announce` bleibt als Kennung | 2, 3 |
| `live-einfach-us4.spec.ts` | `dash-phaseline-`, `dash-fresh-`, `dash-stale-`, `dash-details-`, `dash-status` (Wortlaute in der Tafel-Zeile) | 2 |
| `live-einfach-us5.spec.ts` | Zuschauer-Teil: `dash-foot`, `dash-empty`, `dash-retired`, `viewer-nav-help`; App-Teil (`dashboard-none`, `#/live-spieltag/dashboard`) unverändert | 2 |
| `live-us2.spec.ts` | Zuschauer: `dash-phase-` ("noch nicht angepfiffen" → Zeile unter "Gleich"), `dash-empty` | 2 |
| `live-us3.spec.ts` | fast alle Zuschauer-Tests (Karten, Aufklappen, `dash-earlier-`, `dash-waiting-`, `dash-missing`, `dash-takeover-`, 320-pt-Test) | 2 |
| `live-us5.spec.ts` | `dash-retired`, `dash-card-`, `dash-earlier-`, `dash-title`, `dash-toggle-` | 2 |
| `live-us6.spec.ts` | `dash-earlier-`, `dash-score-`, `dash-toggle-` | 2 |
| `spielplan-us3.spec.ts` | `dash-card-`, `dash-line-` ("Danach", "Nächstes Spiel" → Gleich-Zeilen), `dash-last-label`, `dash-waiting-` (F14) | 2 |
| `spielplan-us6.spec.ts` | Zuschauer: `dash-phase-`, `dash-plan` | 2 |
| `spielplan-us7.spec.ts` | `dash-plan*` bleibt in PR 2 (F3, ohne "Vergangene Spiele"), in PR 3 gefiltert/`spielplan-abschnitt` | 2, 3 |
| `spieltag-sicher-us5.spec.ts` | `dash-card-`, `dash-empty`, `dash-phase-`, `dash-waiting-` | 2 |
| `startbildschirm.spec.ts` | Zuschauer-Teil (Zeile 77 f.) wartet auf `dashboard`; App-Teil unverändert | 2 |
| `trainer-paket-us3.spec.ts` | Zuschauer wartet auf `dashboard` | 2 |
| `vorlagen.spec.ts` | Zuschauer: `dash-toggle-`, `dash-details-`, `dash-goal` → Spielseite "Vorlage Ben" | 2 |
| `visual.spec.ts` | `dashboard-{hell,dunkel}` → `spieltag-*`, `spielseite-*` | 2, 3 |

**Voraussichtlich unverändert** (Trainer-Bildschirm F1, nur prüfen): `live-us4.spec.ts`, `spieltag-sicher-us1.spec.ts`, `trainer-paket-us4.spec.ts` (Link einfügen → App-Bildschirm), App-Teile von `startbildschirm`, `live-einfach-us5`, `erster-start-us1`, `eltern-tickern` (US4-S5 Trainer-Übernahme auf "Live für Eltern"). Sie müssen nach PR 2 ohne Änderung grün sein (FR-W32).

Regel: Wird ein geprüftes Verhalten durch 026 ersetzt (Aufklappen, Leiste, "Letzte Spiele", Schalter "Ton bei Toren", "… tickert bereits" auf dem Spieltag), wird die Prüfung durch das ersetzende 026-Szenario ersetzt, beide IDs im Testnamen (R-W11). Kein Test wird übersprungen oder abgeschwächt.

### Querschnitt

- **Netzwerk-Wächter**: unverändert grün (FR-W31, SC-026-08); keine neue Anfrage, `relay/` unberührt.
- **axe**: Spieltag und Spielseite hell und dunkel in `a11y.spec.ts`; ein `h1`, `h2` je Abschnitt (US1-S19), Spielmenü als Knopf mit Name.
- **Kontrast**: `npm run contrast`; neue Paare in `scripts/check-contrast.ts` nur aus vorhandenen Tokens.
- **Bundle-Budget**: Einstieg bleibt 59,8 KB gzip (gemessen 29.11.2026); jeder PR misst; nichts aus `spieltag/`, `tafel.*` darf im Einstieg landen (R-W8).
- **Visueller Vergleich**: neue Referenzbilder nur aus der CI (Playwright-Image); lokal nicht aussagekräftig.

## Stopp-Gründe (orchestrierung.md Abschnitt 7)

**Stopp-Gründe: keine.**

- `relay/` und Nachrichtenformat: unverändert (FR-W31).
- Constitution: unverändert.
- `konzept.md`: keine Abweichung; F1 bis F22 der Spec werden umgesetzt, die Teilung von US1 in Baustein und Bildschirm folgt F2 (R-W10).
- Neue Laufzeit-Abhängigkeit: keine.
- Gespeicherte Daten: keine Migration, kein Löschen; der Ton-Schlüssel bleibt, zwei neue Schlüssel in `localStorage`.

## Risiken

- **Budget am Limit (59,8/60 KB)**: Ein versehentlicher statischer Import aus dem Einstieg (z. B. `tafel.ts` in `start.tsx`) reißt das Budget. Abhilfe: nur aus `viewer-screen.tsx` bzw. nachgeladen importieren; Hinweis an 028 (R-W8).
- **Gleichzeitige Änderung an `useTicker` durch 025**: Reihenfolge und Nachziehen nach R-W9.
- **Viele Anpassungen bestehender Tests** (24 Spec-Dateien und `live-helpers.ts`): PR 2 wird groß; Helfer zuerst, dann Datei für Datei, volle Suite lokal einmal (Navigation, gemeinsame Komponenten).
- **Container-Abfrage-Grenze**: Grenzwert so wählen, dass iPhone SE (343 px Inhalt) nebeneinander und 320 pt gestapelt ist; Test in beiden Breiten (US1-S4, US1-S5).

## Complexity Tracking

Keine Abweichung von der Constitution.
