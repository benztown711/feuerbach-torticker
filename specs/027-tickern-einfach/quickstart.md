# Quickstart: Tickern einfach (Spec 027)

## Lokal prüfen (Agent, Cloud-Container)

```bash
npm run check                         # Lint, Typen, Unit-Tests mit Coverage, Build, Kontrast, Bundle-Budget (ca. 25 s)
npm run budget                        # Hauptbundle < 60 KB gzip (Stand 29.11.2026: 59,8 KB, R-T7)
export PW_CHROMIUM_PATH=/opt/pw-browsers/chromium   # dann läuft nur das Profil "android"
npm run e2e:changed                   # geänderte E2E-Specs gegenüber origin/main
npx playwright test tests/e2e/tickern-einfach-us1.spec.ts tests/e2e/tickern-einfach-us2.spec.ts tests/e2e/tickern-einfach-us5.spec.ts tests/e2e/tickern-einfach-us6.spec.ts   # PR 1
npx playwright test tests/e2e/tickern-einfach-us4.spec.ts tests/e2e/eltern-tickern.spec.ts                                                       # PR 2
npx playwright test tests/e2e/tickern-einfach-us3.spec.ts tests/e2e/eltern-tickern.spec.ts                                                       # PR 3
```

Die volle Suite (`npm run e2e`, ca. 4 min) nur, wenn ein PR übergreifend wirkt (PR 3: `game.tsx`, gemeinsame Domain). `visual.spec.ts` ist nur im Playwright-Image der CI aussagekräftig; neue Referenzbilder stammen aus dem CI-Lauf (R-22).

Höhenmessung lokal: Viewport 375 × 667 in Chromium (`page.setViewportSize({ width: 375, height: 667 })`, wie `us2-layout-se.spec.ts`); maßgeblich ist das Profil `iphone-se` (WebKit) in der CI.

## Szenarien (Akzeptanz)

Testdaten: Live-Spieltag "Unser Spieltag" mit E1 und E2, Planspiel heute 12:30 "Feuerbach E1 gegen FV Zuffenhausen", Eltern-Tickern für E1 an, Kader E1 mit Max, Ben, Tom, Leo, Maxi, Paul, Nr. 1, Nr. 3, Nr. 5, Nr. 6, Nr. 8, Nr. 12; Eltern-Handys Paul und Anna, Trainer-Handy Jonas.

| ID | Ablauf | Erwartung |
|---|---|---|
| 027 US1 | Spieltag, Ticker-Knopf unter der E1-Zeile, Spielseite | "Noch niemand tickert", Satz, Hauptknopf unten; ohne Netz bzw. mit "aus" der jeweilige Hinweis ohne Knopf; Zurück-Geste führt zum Spieltag |
| 027 US2 | "Ich tickere dieses Spiel", Name "Paul", "Los geht’s" | ein Blatt, Kader-Kasten "Kader E1 ist da (12)", kein Kadername; Spielbildschirm vor dem Anpfiff; auf Anna-Handy nach spätestens 10 s "Paul tickert" |
| 027 US5 | Paul und Anna tippen "Los geht’s" innerhalb 2 s | im Spieltag genau eine Tafel; Anna-Blatt zeigt spätestens nach 3 s "Paul tickert bereits." |
| 027 US6 | Trainer-Handy "Spiel nicht dabei? Selbst tickern" | "Neues Spiel" ohne Blatt und Namensfrage; Torschützen-Auswahl unverändert |
| 027 US4 | Paul tickert (1:0, 4'), "‹ Spieltag" | "Dein Spiel" ganz oben mit "Du tickerst" und "Weiter tickern"; Tipp führt zurück, Uhr und Stand unverändert |
| 027 US3 | Paul: "TOR Feuerbach E1", "Max", "Ben" | Feld mit 12 Namen ohne Scrollen auf 375 × 667, beide Tor-Knöpfe im Bild; Torliste "Max (Vorlage: Ben)" |

## Gerätetest (iPhone SE oder kleines iPhone, Home-Bildschirm-Fassung)

1. Eltern-Link aus WhatsApp auf dem Home-Bildschirm ablegen, App öffnen, Spielseite eines freien Spiels: ein Daumen erreicht "Ich tickere dieses Spiel"; Blatt, Name eintippen, "Los geht’s" ohne Scrollen.
2. Tor Feuerbach: Feld mit **12 Namen** ohne Scrollen, beide Tor-Knöpfe sichtbar; Gegentor während das Feld offen ist: zählt sofort (US3-S8).
3. Safari statt Home-Bildschirm: Raster scrollt, "und <n> weitere" erscheint, unterste Reihe ist angeschnitten.
4. Android mit größter Schrift: Raster auf zwei bzw. eine Spalte, kein Name bricht mitten im Wort.
5. Handy in den Flugmodus: Start gesperrt mit "Kein Netz …"; während des Spiels Netz aus: Tore erfassen weiter, mit Netz gehen sie raus (025).
6. Zwei Handys tippen gleichzeitig "Los geht’s": eine Tafel, das zweite Handy zeigt "tickert bereits" (R-T5; Ergebnis für den Abschlussbericht notieren).
