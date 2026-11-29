# Quickstart: Prüfweg für Spec 028

## Automatisch (lokal, Cloud-Container)

```bash
export PW_CHROMIUM_PATH=/opt/pw-browsers/chromium
npm run check                         # Lint, Typen, Unit mit Coverage, Build, Kontrast, Bundle-Budget, Hilfe-Abdeckung
npm run e2e:changed
npx playwright test tests/e2e/trainer-start.spec.ts tests/e2e/trainer-zuschauen.spec.ts      # PR 1
npx playwright test tests/e2e/live-fuer-eltern.spec.ts tests/e2e/begriffe.spec.ts           # PR 2
npx playwright test tests/e2e/trainer-spieltag.spec.ts                                       # PR 3
```

Bundle: `npm run build && npm run budget` (Einstiegssumme heute 59,84 von 60 KB gzip, darf nicht wachsen). Visuelle Referenzbilder entstehen nur im Playwright-Image der CI (Artefakt `playwright-report-<profil>-<n>`).

## Gerätetest in der Halle (Atti, nach dem Merge)

1. **Start mit Tafel**: Zwei Handys im Live-Spieltag. Handy A tickert (als Elternteil über den Link oder als Trainer), Handy B (Trainer) öffnet den Start: Tafel mit Namen und "Zuschauen"; die Knöpfe darunter stehen so wie ohne Spiel. Spiel beenden, Tafel verschwindet, nichts verrutscht. Zwei Spiele: "2 Spiele laufen".
2. **Zuschauen und Übernehmen**: "Zuschauen", "…", "Stand als Text teilen" (WhatsApp), "Spiel übernehmen", Rückfrage mit Namen lesen, bestätigen; Handy A zeigt "Trainer Jonas tickert jetzt …".
3. **QR-Code**: "Mehr", "Live für Eltern", "QR-Code für die Halle". Mit einem zweiten Handy (iPhone und Android) scannen: aus welcher Entfernung klappt es (Rechnung: 25 bis 40 cm; Ergebnis an die Spec zurückmelden)? Flugmodus am zeigenden Handy: Code bleibt. Helligkeit hoch, Sonne.
4. **Eltern dürfen tickern**: Schalter aus und an, Kader-Status mit Zeit; "Kader verteilen" bei einem nicht geteilten Kader; Flugmodus: "Kein Netz …".
5. **Große Schrift** am Handy von Oma/Opa: Start mit Tafel, Knöpfe an derselben Stelle.
