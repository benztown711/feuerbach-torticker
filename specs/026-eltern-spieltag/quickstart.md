# Quickstart: Eltern-Spieltag prüfen (Spec 026)

## Lokal (Cloud-Container)

```bash
npm run check                                                     # Lint, Typen, Unit + Komponente (100 % src/domain), Build, Kontrast, Budget
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed    # geänderte E2E-Specs, Profil android
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test tests/e2e/eltern-spieltag-us1.spec.ts tests/e2e/eltern-spieltag-us2.spec.ts tests/e2e/eltern-spieltag-us3.spec.ts tests/e2e/eltern-tickern.spec.ts
```

PR 2 ändert die Eltern-Ansicht, den Zuschauer-Weg (`router.ts`, `app.tsx`) und gemeinsame Helfer (`tests/e2e/live-helpers.ts`): dort einmal die volle Suite lokal (`PW_CHROMIUM_PATH=… npm run e2e`, ca. 4 min). Visueller Vergleich nur in der CI (Playwright-Image); neue Referenzbilder aus dem Artefakt `playwright-report-<profil>` übernehmen.

## Von Hand (Mockup Version 3, Reiter "Mama schaut zu")

1. Trainer-Handy: Live-Spieltag mit E1 und E2 anlegen, Planspiel E1 gegen FV Zuffenhausen 12:30, Spiel E2 gegen TSV Musterstadt anpfeifen, Tore Max (Vorlage Ben).
2. Zweites Gerät öffnet den Link für Eltern: Kopf "Spieltag", "Sa, 07.11."; "Jetzt" mit Tafel E2, "Zuletzt: Tor Max (12'), Vorlage Ben", "Trainer Jonas tickert · gerade aktualisiert", "Alle Tore"; "Gleich" mit E1; keine Leiste unten.
3. "Alle Tore": Spielseite mit Torliste, "‹ Spieltag" zurück an dieselbe Stelle.
4. Uhr auf 12:00 stellen: unter der E1-Zeile "Ich tickere dieses Spiel" (bin in der Halle); "Spiel nicht dabei? Selbst tickern" vor "Vorbei".
5. Nach PR 3: Filter "E2" (bleibt nach Neuladen), "Ton aus" → Probeton → "Ton an", Hinweis "Hier siehst du …" mit "OK", Mittwoch ohne Spiel: "Heute kein Spiel für E2", "Nächstes Spiel: Sa, 14.11. · 10:00".
6. iPhone SE und 200 % Seitenzoom: Tafel gestapelt, nichts waagrecht verschoben, hell und dunkel.
7. Trainer-Handy: "Spiele verfolgen" sieht aus wie vor 026 (F1).
