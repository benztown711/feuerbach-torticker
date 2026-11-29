# Redesign „Ein Spieltag für alle“: Orchestrierung der Umsetzung

**Stand:** 29.11.2026 · **Fachliche Grundlage:** [`konzept.md`](konzept.md) · **Mockup:** https://claude.ai/artifact/Fh5gFkEnc4ktbu4HTHonWg (Version 3)

Dieses Dokument steuert die Umsetzung der Specs 025 bis 028 in **einer** Orchestrator-Session mit Subagenten. Es ergänzt `CLAUDE.md` und geht ihm für dieses Programm in den unten genannten Punkten vor.

## 1. Freigaben von Atti (29.11.2026, einmalig für das ganze Programm)

| Punkt | Regel in diesem Programm (abweichend von CLAUDE.md) |
|---|---|
| Review A (Spec) | Entfällt. Das Konzept gilt als freigegeben; Lücken füllt der Spec-Schreiber und vermerkt sie als „Festlegungen bei der Spezifikation“. Kein `/speckit-clarify` mit Fragen an Atti. |
| Review B (Mockup) | Entfällt. Mockup Version 3 gilt für alle vier Specs. |
| Review C (Merge) | Der Orchestrator merged selbst per „Squash and merge“, wenn die Merge-Regeln (Abschnitt 6) erfüllt sind. Atti bekommt danach eine Kurzmeldung mit Screenshots. |
| Zweige | Der Orchestrator darf Zweige `claude/redesign-<spec>-<kurzname>` anlegen und dorthin pushen, zusätzlich zum Zweig der Session. |
| Modellwahl | Orchestrator: Opus, hoher Aufwand (Wahl von Atti). Subagenten nach Abschnitt 4, Aufwand (`effort`) je Aufgabe ausdrücklich gewünscht. |

Alles andere aus `CLAUDE.md`, `.specify/memory/constitution.md` und `design/README.md` gilt unverändert: Test-first, Qualitätstore, Hilfe im selben PR, keine echten Kindernamen, keine Farben außerhalb `design/`, nie Tests abschwächen.

## 2. Ziel und Umfang

| Spec | Inhalt | Ergebnis |
|---|---|---|
| 025 | Sofort-Fix: stille Tore verhindern (lokale Spiele kennzeichnen, „Eltern-Link einfügen“, ehrlicher Ticker-Status, Name in der Übernehmen-Rückfrage) | 1 bis 2 PRs |
| 026 | Welle 1: Eltern-Spieltag zum Lesen (Jetzt/Gleich/Vorbei, Filter, Tafel, Spielseite, Ton, keine Reiterleiste, Wochentag) | 2 bis 3 PRs (je User Story bzw. Phase) |
| 027 | Welle 2: Tickern (ein Blatt, Torschütze und Vorlage in zwei Schritten, „Dein Spiel · Weiter tickern“, freie Spielseite) | 1 bis 2 PRs |
| 028 | Welle 3: Trainer (Live-Tafel auf dem Start, Spielseite mit „…“ und Übernehmen, „Spiele verfolgen“ = Spieltag, „Live für Eltern“ mit Schaltern und QR-Code) | 2 PRs |

Nicht im Umfang: Reiter „Trainer“, Push-Benachrichtigungen, Änderungen am Vermittlungsdienst (`relay/`), neue Rollen oder Links.

## 3. Ablauf und Abhängigkeiten

```mermaid
flowchart LR
  O0[O0 Vorbereitung] --> S025 & S026 & S027 & S028
  S025 & S026 & S027 & S028 --> R1[R1 Quer-Review Specs]
  R1 --> P025 & P026 & P027 & P028
  P025 --> U025[U025 Sofort-Fix]
  P026 --> U026a[U026 US1 Tafel + Spieltag]
  U026a --> U026b[U026 weitere US]
  U026a --> U028[U028 Trainer]
  P028 --> U028
  U025 --> U027[U027 Tickern]
  U026b --> U027
  P027 --> U027
  U025 & U026b & U027 & U028 --> E[E Abschluss]
```

- **Kritischer Pfad:** S026 → R1 → P026 → U026 US1 → U026 Rest → U027 → E.
- **Parallel:** die vier Specs; die vier Pläne; U025 und U026; U028 ab dem Merge von U026 US1 (gemeinsame Tafel-Komponente) parallel zum Rest von U026.
- **Sofort-Fix zuerst ausliefern:** U025 hat Vorrang bei Konflikten um CI-Zeit und Orchestrator-Aufmerksamkeit (der Fehler kann am nächsten Spieltag wieder passieren).
- **Konfliktvermeidung:** parallele Umsetzungen nur in getrennten Git-Worktrees (`isolation: "worktree"`) und nur, wenn ihre Pläne disjunkte Dateien nennen. Gemeinsam genutzt und deshalb nacheinander zu mergen: `src/domain/help-entries.ts`, `src/styles/*.css`, `tests/e2e/visual.spec.ts-snapshots/`. Nach jedem Merge zieht der Orchestrator die anderen offenen Zweige auf `main` nach (merge, kein Force-Push).
- **Vorab bekannte Brennpunkte:** `src/ui/screens/game.tsx` (1633 Zeilen, 025 und 027), `src/ui/screens/live-dashboard.tsx` (1009 Zeilen, 026 und 027), `src/ui/components/start-offers.tsx` (025 Rückfrage, 028 Start), `src/platform/live-sender.ts` und `src/domain/live-board.ts` (025). Pläne müssen hier genau sagen, welche Spec was ändert.

## 4. Modell- und Aufwand-Routing

Grundsatz: die niedrigste Stufe, die die Aufgabe zuverlässig schafft. Frische Subagenten (nicht „fork“), damit `model` und `effort` greifen. Fable wird in diesem Programm nicht eingesetzt.

### Aufgaben der Phasen 0 bis 2

| # | Aufgabe | Abhängig von | Abnahmekriterien | K / Ü / R / U | Modell · Aufwand | Begründung |
|---|---|---|---|---|---|---|
| O0 | Vorbereitung: Dokumenten-PR mergen (falls offen), Spec-Nummern 025 bis 028 anlegen, Zweige | – | `main` enthält `docs/redesign-spieltag/` | n / n / n / k | Orchestrator | Steuerung |
| S025 | `specs/025-stille-tore/spec.md` nach Spec-Kit-Vorlage, mit Hilfe-Abschnitt | O0 | Jede Entscheidung aus `konzept.md` als FR oder Szenario mit ID; keine offenen Klärungen | m / m / h / m | Sonnet · high | klare Vorlage, aber heikles Statusmodell |
| S026 | `specs/026-eltern-spieltag/spec.md` | O0 | wie oben, inkl. Leer-, Wochentags- und Zwei-Spiele-Fall | m / m / m / g | Sonnet · high | umfangreich, gut vorgegeben |
| S027 | `specs/027-tickern-einfach/spec.md` | O0 | wie oben, inkl. iPhone SE | m / m / m / m | Sonnet · high | |
| S028 | `specs/028-trainer-start/spec.md` | O0 | wie oben, Spec 018 E3 gewahrt | m / m / m / m | Sonnet · high | |
| R1 | Quer-Review der vier Specs gegen Konzept, Constitution, Specs 006, 017, 018, 020, 021, 023, 024; Szenarien testbar; Widersprüche und Überschneidungen | S025 bis S028 | Befundliste P0 bis P3; P0/P1 behoben (vom Orchestrator oder per Auftrag Sonnet · medium) | h / h / h / g | Opus · high | unabhängiger Blick, viele Querbezüge |
| P025 | `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze` für 025; `research.md` zu Echo-Prüfung und „lokales Spiel live schalten“ | R1 | keine kritischen Befunde; Dateiliste je Aufgabe; Machbarkeit belegt oder Rückfallweg gewählt | h / h / h / m | Opus · high | Sender/Empfänger und Protokollgrenzen |
| P026 | Plan, Tasks, Analyze für 026; gemeinsame Tafel-Komponente als eigene erste User Story | R1 | wie oben; US1 liefert die Tafel für 028 | h / m / m / g | Opus · medium | großer Umbau, Architektur der Ansicht |
| P027 | Plan, Tasks, Analyze für 027 | R1 | wie oben | m / m / m / m | Sonnet · high | baut auf 025/026 auf |
| P028 | Plan, Tasks, Analyze für 028; `research.md` zum QR-Code (Abhängigkeit oder eigener Code, Bundle-Budget) | R1 | wie oben | m / m / m / m | Sonnet · high | |

(K / Ü / R / U = Komplexität, Überlegungen, Risiko, Umfang; n = niedrig, m = mittel, h = hoch; k/m/g = klein/mittel/groß)

### Aufgaben der Phase 3 (Umsetzung, Regel je Aufgabentyp aus `tasks.md`)

| Aufgabentyp | Modell · Aufwand | Begründung |
|---|---|---|
| Domain-Logik in `src/domain/**` mit 100 % Branch-Coverage, test-first | Sonnet · high | Logik plus vollständige Tests |
| Statusmodell und Echo-Prüfung (`live-sender.ts`, `live-receiver.ts`, `live-board.ts`) | Opus · medium | Nebenläufigkeit, Protokoll, Risiko stiller Fehler |
| Umbau großer zentraler Dateien (`live-dashboard.tsx`, Statuszeile in `game.tsx`) | Opus · medium | viele Abhängigkeiten in einer Datei |
| Neue oder geänderte UI-Komponenten und Bildschirme nach Plan | Sonnet · medium | Standardumsetzung |
| E2E-Tests je Akzeptanzszenario (ID im Testnamen) | Sonnet · medium | Muster vorhanden (`tests/e2e/*-helpers.ts`) |
| Hilfe-Einträge (`help-entries.ts`), Begriffe angleichen, Testkennungen umbenennen | Haiku · medium | klar umrissen, repetitiv |
| Code finden („wo wird X benutzt?“) | Explore-Agent · Haiku · low | nur Fundstellen |
| Screenshots iPhone hell/dunkel erzeugen | Haiku · low | Skript ausführen |
| CI-Fehler analysieren und beheben | Sonnet · medium; nach 2 Fehlversuchen Opus · high | Eskalation um eine Stufe |
| Unabhängige Abnahme einer Spec (Szenarien ↔ Tests ↔ Code ↔ Hilfe) vor dem letzten Merge der Spec | Sonnet · high, nie der Umsetzer | Vier-Augen-Prinzip |
| `/code-review` | Skill, Stufe medium | Pflicht je PR |
| `/security-review` | Skill | Pflicht je PR |
| Design-Check | Skill `anthropic-skills:attila-design-check` (Modus „Frei“, CLAUDE.md) | Pflicht bei sichtbaren Änderungen |

**Grobe Kostenverteilung der Subagenten-Aufgaben:** etwa 25 % Haiku, 55 % Sonnet, 20 % Opus, 0 % Fable.

## 5. Arbeitsweise des Orchestrators

1. **Selbst machen:** steuern, Aufträge schreiben, Ergebnisse gegen Abnahmekriterien prüfen, integrieren, Zweige nachziehen, mergen, an Atti berichten. Keine großen Dateien selbst ganz lesen; dafür Explore-Agenten oder gezielte Ausschnitte.
2. **Aufträge an Subagenten** (frisch, mit `model` und `effort`) sind selbsterklärend: Ziel, Spec- und Task-IDs, Dateien zum Lesen (Pfade, nicht Inhalte), erlaubte Dateien, Abnahmekriterien, lokale Prüfungen nach CLAUDE.md „Lokal testen“ (im Container `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`), Commit-Regeln (Conventional Commits, Co-Author-Zeile), Rückgabe als Bericht mit höchstens 300 Wörtern: geänderte Dateien, Testergebnis, offene Punkte.
3. **Parallelität:** höchstens 4 Subagenten gleichzeitig, parallele Umsetzer nur in Worktrees. Nachbesserungen an einen Subagenten per `SendMessage` an denselben Agenten statt neu zu starten.
4. **Warten auf CI:** `subscribe_pr_activity` statt Abfragen in Schleifen.
5. **Spec bleibt führend:** Weicht die Umsetzung fachlich ab, zuerst `spec.md` (und Hilfe) anpassen, dann Code. Abweichungen von `konzept.md` sind ein Stopp-Grund (Abschnitt 7).

## 6. Merge-Regeln (Ermächtigung von Atti)

Ein PR wird erst gemerged, wenn **alle** Punkte erfüllt sind:

1. Alle Pflichtprüfungen der CI auf dem aktuellen Stand grün (Qualitätstore aus CLAUDE.md, inkl. Hilfe-Abdeckung, Bundle-Budget, visueller Vergleich, Netzwerk-Wächter).
2. Zweig ist aktuell mit `main`.
3. `/code-review` und `/security-review` gelaufen, keine offenen Befunde der Schwere „important“.
4. Design-Check bei sichtbaren Änderungen gelaufen, P0/P1 behoben; Rest steht im PR-Abschnitt „Design-Check“.
5. PR-Beschreibung nach Vorlage, mit Screenshots iPhone hell/dunkel, auf „ready for review“ gesetzt.
6. Kein Stopp-Grund nach Abschnitt 7 offen.

Danach „Squash and merge“ und eine Kurzmeldung an Atti (Datei mit Screenshots per `SendUserFile`, `status: proactive`): was jetzt live ist, Design-Check-Rest mit „Meine Empfehlung“. Bricht nach einem Merge etwas live, darf der Orchestrator einen Revert-PR nach denselben Regeln mergen und meldet es sofort.

## 7. Stopp-Gründe (dann Atti fragen und auf Antwort warten, sonst weiterarbeiten)

- Änderung am Vermittlungsdienst (`relay/`) oder am Nachrichtenformat, die ein Deploy des Workers braucht.
- Änderung der Constitution.
- Abweichung von einer Entscheidung in `konzept.md`.
- Neue Laufzeit-Abhängigkeit außer dem QR-Code-Erzeuger (der nur mit Begründung in `research.md`).
- Risiko für gespeicherte Daten (Migration, Löschen).
- Eine Aufgabe scheitert auch nach Eskalation auf Opus · high.

Offene Fragen ohne Tragweite entscheidet der Orchestrator selbst mit der Vorgabe aus `konzept.md` und vermerkt sie in der Spec.

## 8. Berichte an Atti

- Nach Phase 2: eine Kurzfassung (Specs, wichtigste Festlegungen, Plan der PRs), ohne auf Antwort zu warten.
- Nach jedem Merge: Kurzmeldung mit Screenshots (Abschnitt 6).
- Am Ende: Abschlussbericht mit Ergebnis, Modellnutzung je Aufgabe, Eskalationen, offenen Punkten und Vorschlag für den Gerätetest in der Halle.

Form: Deutsch, Kurzfassung zuerst, Anrede „Atti“, keine langen Gedankenstriche.
