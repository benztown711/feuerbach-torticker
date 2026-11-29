# Quickstart: Stille Tore verhindern (Spec 025)

## Lokal prüfen (je PR, CLAUDE.md „Lokal testen“)

```bash
npm run check                      # Lint, Typen, Unit mit Coverage, Build, Kontrast, Budget
npm run build && npm run budget    # Hauptbundle < 60 KB gzip (Ausgang 29.11.2026: 59,8 KB)
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run e2e:changed
PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npx playwright test tests/e2e/stille-tore-us1.spec.ts   # je PR die eigenen
```

PR 2 ändert den Sender (gemeinsam genutzt): zusätzlich die volle Suite `npm run e2e` lokal (Profil `android`). Referenzbilder `spiel-*` nur aus dem CI-Lauf übernehmen (lokal weicht die Schrift ab).

## Szenarien (Kurzform)

| PR | Ablauf | Erwartung |
|---|---|---|
| 1 | Frisches Handy ohne Kopplung: „Neues Spiel“ gegen FV Zuffenhausen, Anpfiff, Tor | Band „Nur auf diesem Handy. Eltern sehen dieses Spiel nicht.“ unter der Kopfzeile, Tor „nur hier“, Meldeband „Tor Feuerbach, 1:0. Nur auf diesem Handy.“; nach Neustart wieder da; nach Schlusspfiff weg |
| 1 | Paul (Eltern) tickert E2; Trainer-Start „E2 übernehmen“ | Rückfrage „… Paul erfasst nur noch für sich.“, nirgends „Das andere Handy“ |
| 2 | Paul tickert E1 (Eltern-Tickern an), Handy Z zeigt den Spieltag; Tor | „Wird gesendet: 1:0“ → „Gesendet: 1:0“ → „Im Spieltag sichtbar: 1:0“ / „du tickerst als Paul · eben bestätigt“; Z zeigt 1:0 |
| 2 | wie oben mit `relay.echo = false` | bleibt „Gesendet“, nach 20 s „noch nicht im Spieltag bestätigt“ |
| 2 | Netz an P aus (`setOffline`), zwei Tore, Netz an | „Kein Netz. Im Spieltag steht noch 0:0“ / „2 Tore warten …“, danach „Im Spieltag sichtbar: 2:0“, Z zeigt 2:0 |
| 2 | Trainer schaltet „Eltern dürfen tickern“ für E1 aus | P: „Deine Tore erscheinen nicht im Spieltag.“ / „Eltern-Tickern ist für E1 aus“, Band mit „Zum Spieltag“; Trainer-Handys nie |
| 3 | P mit lokalem Spiel 1:0 (12'), Link für Eltern in der Zwischenablage: „Eltern-Link einfügen“ → „Link einfügen“ → „Live schalten“ | Z zeigt binnen 10 s 1:0 und „Paul tickert bereits“; auf P genau ein Spiel, Uhr unverändert |

## Gerätetest in der Halle (nach PR 3)

1. iPhone: Torticker vom Home-Bildschirm öffnen (ohne Link), „Neues Spiel“: Band sichtbar vor dem Anpfiff.
2. Link aus der WhatsApp-Elterngruppe lange drücken, „Kopieren“, im Band „Eltern-Link einfügen“ → „Live schalten“; zweites Handy zeigt das Spiel.
3. Flugmodus an, Tor, Flugmodus aus: Statuszeile rot, danach „Im Spieltag sichtbar“, kein Tor doppelt.
4. Trainer-Handy schaltet „Eltern dürfen tickern“ aus: Eltern-Handy wird rot binnen 10 s.
