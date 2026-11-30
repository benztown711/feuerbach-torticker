/**
 * Inhalte der Hilfe (Spec 010). Jeder Eintrag nennt seine Quellen (FR-H20); die Prüfung
 * `scripts/check-help.ts` stellt sicher, dass jede umgesetzte User Story abgedeckt ist (Constitution IX).
 */

export type HelpTopic =
  | 'start'
  | 'spiel'
  | 'ereignisse'
  | 'pokal'
  | 'teilen'
  | 'kader'
  | 'historie'
  | 'live'
  | 'einstellungen'
  | 'probleme'
  | 'datenschutz';

export interface HelpEntry {
  /** Adresse `#/hilfe/<id>`: Kleinbuchstaben, Ziffern, Bindestriche. */
  id: string;
  topic: HelpTopic;
  /** Frage. */
  title: string;
  /** Kurze Antwort, höchstens 600 Zeichen (FR-H09). */
  answer: string;
  /** Nummerierte Schritte mit den Bezeichnungen der App. */
  steps?: string[];
  /** Zusätzliche Alltagswörter für die Suche, nicht angezeigt (FR-H04). */
  keywords: string;
  /** "006 US3" oder "001 FR-036"; für Nutzer unsichtbar (FR-H20). */
  sources: string[];
  /** Auch in der Eltern-Hilfe (FR-H16). */
  parents?: boolean;
  /** Knopf "{label} öffnen" führt zu `#{path}` (FR-H10). */
  open?: { label: string; path: string };
  /** Bis zu drei verwandte Einträge (FR-H11). */
  related?: string[];
}

/** Reihenfolge der Themen laut FR-H08. */
export const HELP_TOPICS: { id: HelpTopic; name: string }[] = [
  { id: 'start', name: 'Erste Schritte' },
  { id: 'spiel', name: 'Spiel erfassen' },
  { id: 'ereignisse', name: 'Torschützen und Ereignisse' },
  { id: 'pokal', name: 'Pokal' },
  { id: 'teilen', name: 'Teilen' },
  { id: 'kader', name: 'Mannschaften und Kader' },
  { id: 'historie', name: 'Historie' },
  { id: 'live', name: 'Live-Spieltag' },
  { id: 'einstellungen', name: 'Einstellungen und Sicherung' },
  { id: 'probleme', name: 'Probleme lösen' },
  { id: 'datenschutz', name: 'Datenschutz' },
];

export const HELP_ENTRIES: HelpEntry[] = [
  // Erste Schritte
  {
    id: 'installieren',
    topic: 'start',
    title: 'Wie lege ich den Torticker auf den Home-Bildschirm?',
    answer:
      'Nur vom Home-Bildschirm aus bleiben deine Spiele dauerhaft auf dem Handy gespeichert. Solange du den Torticker im Browser nutzt, erinnert dich der Startbildschirm unter den Knöpfen daran („Torticker auf den Home-Bildschirm legen“). Mit „Später“ verschwindet der Hinweis bis morgen, mit „Verstanden“ unter „Mehr“, „Einstellungen“ ganz. Vom Home-Bildschirm aus erscheint er nie.',
    steps: [
      'iPhone: Link in Safari öffnen, auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.',
      'Android: Link in Chrome öffnen, Menü, dann „App installieren“.',
    ],
    keywords: 'installieren app icon homescreen startbildschirm speichern safari chrome hinweis später verstanden',
    sources: ['001 FR-023', '022 US1'],
    related: ['daten-weg', 'update'],
  },
  {
    id: 'navigation',
    topic: 'start',
    title: 'Wo finde ich was?',
    answer:
      'Unten stehen immer drei Einträge: „Spiel“ für das laufende oder ein neues Spiel, zum Zuschauen oder um die Spiele zu verfolgen, „Historie“ für alle bisherigen Spiele und „Mehr“ für Kader, Einstellungen, Live für Eltern und diese Hilfe. Läuft ein Spiel, zeigt „Spiel“ die Minute und führt direkt zurück. Wo du gerade bist, zeigt die rote Marke über dem Eintrag.',
    keywords: 'menü navigation leiste unten übersicht reiter wo bin ich',
    sources: ['001 FR-037', '011 US3', '018 US1', '020 US2', '028 US1'],
    related: ['neues-spiel', 'historie', 'hilfe-suche'],
  },
  {
    id: 'hilfe-suche',
    topic: 'start',
    title: 'Wie finde ich etwas in der Hilfe?',
    answer:
      'Tippe oben ins Suchfeld. Die Treffer erscheinen schon beim Tippen. Groß- und Kleinschreibung sind egal, ein Wortanfang genügt, und Alltagswörter wie „Backup“ oder „löschen“ funktionieren auch. Mit „Alle Themen anzeigen“ kommst du zurück zur Übersicht.',
    keywords: 'suchen suche finden hilfe',
    sources: ['010 US1'],
    related: ['hilfe-aktuell', 'navigation'],
  },
  {
    id: 'hilfe-aktuell',
    topic: 'start',
    title: 'Ist die Hilfe auf dem neuesten Stand?',
    answer:
      'Ja. Jede neue Funktion bringt ihren Hilfe-Eintrag mit, sonst wird sie nicht veröffentlicht. Ganz unten in der Hilfe steht die Version, die du gerade nutzt.',
    keywords: 'aktuell version neu stand veraltet',
    sources: ['010 US3', '010 FR-H13'],
    related: ['update', 'hilfe-suche'],
  },
  {
    id: 'update',
    topic: 'start',
    title: 'Was bedeutet „Neue Version verfügbar“?',
    answer:
      'Es gibt eine neuere Version der App. Tippe auf „Neu laden“, um sie zu nutzen, oder auf „Später“. Auf dem Spielbildschirm erscheint der Hinweis nicht, damit beim Erfassen nichts dazwischenkommt.',
    keywords: 'update aktualisieren neu laden version später',
    sources: ['001 FR-041'],
    related: ['installieren', 'hilfe-aktuell'],
  },

  // Spiel erfassen
  {
    id: 'neues-spiel',
    topic: 'spiel',
    title: 'Wie lege ich ein Spiel an?',
    answer:
      'Auf der Startseite tippst du auf „Neues Spiel“. Deine Mannschaft, Trikots, Spielzeit und Aufgebot sind schon vorbelegt; den Gegner trägst du ein, wenn du ihn kennst („Gegner (optional)“); ohne Eintrag heißt er „Gegner“ und lässt sich in den Spieldetails mit „Gegner ändern“ nachtragen. Steht das Spiel im Spielplan, tippst du es oben unter „Aus dem Spielplan“ an. Gegner, Heim/Gast und Trikots stehen zusammen auf der Karte „Begegnung“. Die Uhr startet erst mit „Anpfiff“. Läuft das Spiel schon, schalte „Spiel läuft schon“ ein: Dann stellst du gleich Abschnitt, Restzeit und Spielstand ein.',
    steps: [
      '„Neues Spiel“ antippen.',
      'Gegner eintragen (oder leer lassen), bei Bedarf Spielzeit, Trikots und Aufgebot ändern.',
      '„Weiter zum Anpfiff“ antippen; der Knopf steht unten angeheftet.',
      'Im Spielbildschirm auf „Anpfiff“ tippen.',
    ],
    keywords: 'anlegen starten beginnen gegner spielzeit minuten anpfiff',
    sources: ['001 US2', '004 US3', '011 US1', '011 US4', '015 US2', '022 US2', '023 US1'],
    open: { label: 'Neues Spiel', path: '/neu' },
    related: ['tor', 'aufgebot', 'spiel-laeuft-schon'],
  },
  {
    id: 'spiel-laeuft-schon',
    topic: 'spiel',
    title: 'Wie steige ich in ein laufendes Spiel ein?',
    answer:
      'Niemand tickert und das Spiel läuft schon? Lege das Spiel an und tippe im Spiel statt auf „Anpfiff“ auf „Spiel läuft schon“ (oder schalte es unter „Neues Spiel“ ein). Wähle den Abschnitt oder die Pause, stelle mit „−5“, „−1“, „+1“, „+5“ die Restzeit wie auf der Uhr am Platz ein und trage mit „+“ den Spielstand ein. Mit „Trikots ändern“ passt du die Farben an. Nach „Übernehmen“ läuft die Uhr ab dieser Restzeit, auch im Spieltag. Die Tore stehen als „vor Tickerbeginn“ in der Torliste; tippe sie an, um Torschütze und Vorlage nachzutragen.',
    steps: [
      'Spiel anlegen, im Spiel auf „Spiel läuft schon“ tippen.',
      'Abschnitt wählen, z. B. „3. Drittel“, oder die Pause.',
      'Restzeit einstellen, z. B. „Noch 7 Min“.',
      'Spielstand mit „+“ eintragen und „Übernehmen“ tippen.',
    ],
    keywords:
      'zu spät später einsteigen läuft schon mitten im spiel restzeit spielstand übernehmen anfangen vergessen dashboard zuschauer-link',
    sources: ['023 US1', '023 US2', '028 US6'],
    related: ['uhr-korrigieren', 'torschuetze', 'neues-spiel'],
  },
  {
    id: 'spiel-aus-plan',
    topic: 'spiel',
    title: 'Wie lege ich ein Spiel aus dem Spielplan an?',
    answer:
      'Unter „Neues Spiel“ stehen oben unter „Aus dem Spielplan“ die heutigen Spiele aller Mannschaften; „Weitere Spiele“ zeigt die nächsten 14 Tage. Ein Tipp füllt Mannschaft, Gegner, Heim oder Auswärts, Trikot und Spielzeit aus. Du kannst alles noch ändern, auch das Aufgebot; das gilt nur für dein Spiel, nicht für den Plan. Nach „Weiter zum Anpfiff“ steht das Spiel im Spielplan als „angelegt“. Fehlt ein Spiel, legst du es wie gewohnt von Hand an. Trainer starten immer hier, ohne Namensfrage und ohne das Blatt der Eltern.',
    steps: [
      '„Neues Spiel“ öffnen.',
      'Unter „Aus dem Spielplan“ das Spiel antippen.',
      'Bei Bedarf Aufgebot oder Angaben ändern, dann „Weiter zum Anpfiff“.',
    ],
    keywords: 'spielplan plan vorbelegt auswählen picken heute weitere spiele angelegt lead',
    sources: ['015 US2', '027 US6'],
    open: { label: 'Neues Spiel', path: '/neu' },
    related: ['neues-spiel', 'spielplan', 'spielplan-fehlt'],
  },
  {
    id: 'spielbildschirm',
    topic: 'spiel',
    title: 'Was zeigt der Spielbildschirm?',
    answer:
      'Oben steht die Anzeigetafel: links und rechts die beiden Mannschaften mit ihrer Trikotfarbe, in der Mitte groß der Spielstand. Darunter die Uhr mit „Restzeit“ und die Knöpfe „Uhr anhalten“ und „Pausenpfiff“. Dann folgt die Torliste mit dem neuesten Tor oben; mehr Einträge scrollst du in der Liste. Jede Zeile mit Pfeil rechts lässt sich antippen: ein Tipp auf ein Tor öffnet zum Beispiel „Tor entfernen“ und „Minute ändern“. Unten sind die großen Tor-Knöpfe, nach dem Schlusspfiff steht dort „Nächstes Spiel“. Meldungen wie „Rückgängig“ erscheinen im dunklen Band direkt darüber.',
    keywords: 'übersicht anzeigetafel spielstand uhr torliste knöpfe aufbau band meldung',
    sources: ['019 US2', '019 US3', '021 US1', '021 US3'],
    related: ['tor', 'tor-entfernen', 'uhr-anhalten'],
  },
  {
    id: 'tor',
    topic: 'spiel',
    title: 'Wie erfasse ich ein Tor?',
    answer:
      'Ein Tipp auf den großen Knopf der Mannschaft, die getroffen hat. Die Minute wird automatisch festgehalten. Danach öffnet sich die Auswahl für den Torschützen; das geht auch später. Tippst du aus Versehen zweimal, zählt das Tor nur einmal, und im dunklen Band über den Tor-Knöpfen steht „Schon gezählt“.',
    keywords: 'tor zählen treffer knopf erfassen eintragen zweimal doppelt schon gezählt',
    sources: ['001 US1', '019 US1'],
    related: ['tor-entfernen', 'torschuetze', 'uhr-anhalten'],
  },
  {
    id: 'tor-entfernen',
    topic: 'spiel',
    title: 'Wie entferne ich ein Tor?',
    answer:
      'Direkt nach dem Tor erscheint 10 Sekunden lang ein dunkles Band direkt über den Tor-Knöpfen; tippe dort auf „Rückgängig“. Später tippst du das Tor in der Torliste oder in den Spieldetails an und wählst „Tor entfernen“. Es bleibt durchgestrichen in der Liste und lässt sich mit „Tor wiederherstellen“ zurückholen.',
    keywords: 'löschen falsch verklickt aberkennen zurücknehmen rückgängig wiederherstellen band',
    sources: ['001 US1', '017 US1', '019 US1'],
    related: ['tor', 'torschuetze'],
  },
  {
    id: 'tor-nachtragen',
    topic: 'spiel',
    title: 'Wie trage ich ein vergessenes Tor nach?',
    answer:
      'Tippe im Spiel auf „…“ und „Tor nachtragen“, oder später in den Spieldetails auf „Tor nachtragen“ unter dem Spielverlauf. Wähle die Mannschaft und die Minute und tippe auf „Eintragen“. Stand, Torliste, geteilter Text und Spieltag stimmen danach. Bei einem eigenen Tor fragt der Torticker anschließend nach dem Torschützen.',
    keywords:
      'vergessen nachtragen nachträglich tor fehlt später schlusspfiff ergebnis falsch dashboard zuschauer-link',
    sources: ['012 US2', '017 US1', '028 US6'],
    related: ['tor-minute', 'tor-entfernen'],
  },
  {
    id: 'tor-minute',
    topic: 'spiel',
    title: 'Wie ändere ich die Minute eines Tores?',
    answer:
      'Tippe in der Torliste oder in den Spieldetails auf das Tor und dann auf „Minute ändern“. Wähle die richtige Minute und tippe auf „Übernehmen“. Das Tor rutscht an die richtige Stelle, Torschütze und Vorlage bleiben.',
    keywords: 'minute falsch ändern korrigieren verschieben zeitpunkt',
    sources: ['012 US2', '017 US1'],
    related: ['tor-nachtragen', 'uhr-korrigieren'],
  },
  {
    id: 'pfiff-zuruecknehmen',
    topic: 'spiel',
    title: 'Wie nehme ich einen Pausen- oder Schlusspfiff zurück?',
    answer:
      'Zu früh „Pausenpfiff“ oder „Schlusspfiff“ getippt? Tippe auf „…“ und „Pausenpfiff zurücknehmen“ bzw. „Schlusspfiff zurücknehmen“. Die Uhr läuft weiter, als wäre nicht gepfiffen worden. Das geht bis 10 Minuten nach dem Pfiff, solange noch nicht wieder angepfiffen ist.',
    keywords: 'pfiff zurück versehentlich zu früh abgepfiffen halbzeit schlusspfiff rückgängig',
    sources: ['012 US3'],
    related: ['pausenpfiff', 'uhr-korrigieren'],
  },
  {
    id: 'uhr-korrigieren',
    topic: 'spiel',
    title: 'Was tue ich, wenn die Uhr falsch geht?',
    answer:
      'Anpfiff zu spät oder zu früh getippt? Tippe auf „…“ und „Uhr korrigieren“, stelle mit „−5“, „−1“, „+1“ oder „+5“ die Restzeit wie auf der Uhr am Platz ein („Noch 7 Min“) und tippe auf „Übernehmen“. Die Uhr läuft dann genau ab dieser Restzeit weiter. Pfiff, die Minuten der Tore dieses Abschnitts und der Spieltag passen sich an; frühere Tore behalten ihre Minute. Das geht auch direkt nach einem Pausenpfiff.',
    keywords:
      'uhr falsch zu spät anpfiff vergessen minute stimmt nicht verstellen zeit korrigieren restzeit dashboard zuschauer-link',
    sources: ['012 US4', '023 US3', '028 US6'],
    related: ['uhr-anhalten', 'tor-minute', 'spiel-laeuft-schon'],
  },
  {
    id: 'uhr-anhalten',
    topic: 'spiel',
    title: 'Wie halte ich die Uhr an?',
    answer:
      'Tippe auf „Uhr anhalten“ und bestätige. Mit „Uhr fortsetzen“ läuft sie weiter. Fällt ein Tor, während die Uhr steht, fragt die App „Tor eintragen und Uhr fortsetzen?“.',
    keywords: 'pause stoppen unterbrechung verletzung uhr fortsetzen anhalten',
    sources: ['001 US2'],
    related: ['pausenpfiff', 'nachspielzeit'],
  },
  {
    id: 'pausenpfiff',
    topic: 'spiel',
    title: 'Wie beende ich eine Halbzeit oder das Spiel?',
    answer:
      'Am Ende einer Halbzeit tippst du auf „Pausenpfiff“, am Ende des Spiels auf „Schlusspfiff“. Beides fragt einmal nach, damit nichts aus Versehen passiert. Danach steht das Spiel in der Historie, und mit „Nächstes Spiel“ startest du gleich das nächste.',
    keywords: 'halbzeit ende abpfiff beenden schlusspfiff pausenpfiff',
    sources: ['001 US2', '021 US1'],
    related: ['nachspielzeit', 'ergebnis-teilen', 'naechstes-spiel'],
  },
  {
    id: 'nachspielzeit',
    topic: 'spiel',
    title: 'Was passiert, wenn die Spielzeit abgelaufen ist?',
    answer:
      'Du hörst den Signalton, und die Uhr läuft als Nachspielzeit in Rot weiter. Tore darin stehen zum Beispiel als „25+1’“ in der Liste. Jede volle Minute kommt erneut ein Signal, bis du „Pausenpfiff“ oder „Schlusspfiff“ tippst.',
    keywords: 'nachspielzeit rot überzogen signal abgelaufen',
    sources: ['001 US2'],
    related: ['kein-pfiff', 'pausenpfiff'],
  },
  {
    id: 'heim-gast',
    topic: 'spiel',
    title: 'Wie tausche ich Heim und Gast?',
    answer:
      'Im Spiel tippst du oben rechts auf „…“ und dann auf „Heim und Gast tauschen“. Beim Anlegen geht das mit dem Doppelpfeil zwischen den Mannschaften. Tore bleiben ihrer Mannschaft zugeordnet.',
    keywords: 'heim gast auswärts tauschen seite vertauscht',
    sources: ['001 FR-035'],
    related: ['neues-spiel'],
  },
  {
    id: 'naechstes-spiel',
    topic: 'spiel',
    title: 'Wie starte ich das nächste Spiel?',
    answer:
      'Nach dem Schlusspfiff steht unten „Nächstes Spiel“. Ein Tipp öffnet „Neues Spiel“ mit Mannschaft, Spielzeit, Heim/Gast, Feuerbach-Trikot, Aufgebot und „Live im Spieltag“ wie im eben beendeten Spiel. Steht das nächste Spiel deiner Mannschaft heute im Spielplan, ist es schon gewählt; spielt ihr dort auf der anderen Seite, gilt das Heim- bzw. Auswärtstrikot. Das Gegner-Trikot richtet sich wie immer nach dem Gegner. Ideal im Turnier: vom Schlusspfiff zum nächsten Anpfiff mit drei Tipps.',
    steps: [
      'Nach dem Schlusspfiff auf „Nächstes Spiel“ tippen.',
      'Gegner eintragen, falls er noch fehlt.',
      '„Weiter zum Anpfiff“ und im Spiel „Anpfiff“ antippen.',
    ],
    keywords:
      'nächstes spiel turnier spieltag folgespiel weiter wieder neues spiel gleiche einstellungen schnell dashboard zuschauer-link',
    sources: ['021 US1', '028 US6'],
    related: ['neues-spiel', 'spiel-aus-plan', 'pausenpfiff'],
  },

  // Torschützen und Ereignisse
  {
    id: 'torschuetze',
    topic: 'ereignisse',
    title: 'Wie trage ich den Torschützen nach?',
    answer:
      'Nach jedem Tor öffnet sich über dem Spielstand die Auswahl mit deinem Aufgebot; tippe auf den Namen oder auf „Ohne Torschütze“. Die Tor-Knöpfe bleiben frei: Fällt gleich das nächste Tor, tippst du einfach darauf, die Auswahl schließt ohne Torschützen und das Tor zählt. Später tippst du das Tor in der Torliste (Zeilen mit Pfeil rechts) oder in den Spieldetails an und wählst „Torschütze ändern“. Beim Gegner trägst du Name oder Rückennummer ein, zum Beispiel „Nr. 9“. Das gilt auch für Tore „vor Tickerbeginn“.',
    keywords: 'torschütze schütze spieler name nachtragen wer gegentor schnell gesperrt tickerbeginn',
    sources: ['001 US3', '017 US1', '021 US2', '021 US3', '023 US2'],
    related: ['tor', 'elfmeter', 'kader'],
  },
  {
    id: 'vorlage',
    topic: 'ereignisse',
    title: 'Wie erfasse ich, wer das Tor vorgelegt hat?',
    answer:
      'Schalte in den Einstellungen unter „Im Spiel erfassen“ die „Torvorlagen (Assists)“ ein. Wählst du nach einem Tor den Torschützen, fragt die App „Vorlage von?“: Tipp auf den Namen, „Ohne Vorlage“ oder einfach warten, nach 5 Sekunden schließt das Fenster. Auch dabei bleiben die Tor-Knöpfe frei. In Torliste und Spieldetails steht dann zum Beispiel „Max (Vorlage: Ben)“, im Spieltag für Eltern unter „Alle Tore“ „Vorlage Ben“, nur mit Vornamen.',
    keywords: 'vorlage vorlagen assist vorgelegt pass zuspiel vorlagengeber',
    sources: ['009 US1', '009 US4', '021 US2', '022 US3', '026 US2'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['vorlage-aendern', 'torschuetze', 'vorlage-teilen'],
  },
  {
    id: 'vorlage-aendern',
    topic: 'ereignisse',
    title: 'Wie ändere oder entferne ich eine Vorlage?',
    answer:
      'Tippe das Tor in der Torliste oder in den Spieldetails an und wähle „Vorlage ändern“. Dort wählst du einen anderen Spieler oder „Ohne Vorlage“. Bei Gegentoren, Eigentoren und Elfmetern gibt es keine Vorlage.',
    keywords: 'vorlage ändern entfernen falsch assist korrigieren',
    sources: ['009 US2', '017 US1'],
    related: ['vorlage', 'tor-entfernen'],
  },
  {
    id: 'elfmeter',
    topic: 'ereignisse',
    title: 'Wie kennzeichne ich ein Tor als Elfmeter?',
    answer:
      'Tippe das Tor in der Torliste an und wähle „Elfmeter“. Im geteilten Text steht dann zum Beispiel „Ben (Elfmeter)“.',
    keywords: 'elfer strafstoß penalty kennzeichen',
    sources: ['003 US1'],
    related: ['torschuetze', 'elfmeterschiessen'],
  },
  {
    id: 'karten',
    topic: 'ereignisse',
    title: 'Wie erfasse ich eine gelbe oder rote Karte?',
    answer:
      'Schalte zuerst in den Einstellungen unter „Im Spiel erfassen“ die „Karten“ ein. Im Spiel tippst du dann auf „Karte“, wählst die Art (Gelb, Gelb-Rot, Rot oder Zeitstrafe), danach Mannschaft und Spieler.',
    keywords: 'gelb rot gelbrot zeitstrafe karte verwarnung platzverweis',
    sources: ['003 US3'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['wechsel', 'lesezeichen'],
  },
  {
    id: 'wechsel',
    topic: 'ereignisse',
    title: 'Wie erfasse ich einen Wechsel?',
    answer:
      'Schalte in den Einstellungen unter „Im Spiel erfassen“ die „Wechsel“ ein. Im Spiel tippst du auf „Wechsel“ und wählst direkt, wer rausgeht und wer reinkommt. Im geteilten Text steht dann zum Beispiel „Leo für Paul“.',
    keywords: 'auswechseln einwechseln wechsel spieler raus rein',
    sources: ['003 US4'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['karten'],
  },
  {
    id: 'lesezeichen',
    topic: 'ereignisse',
    title: 'Wofür sind Lesezeichen?',
    answer:
      'Mit einem Lesezeichen merkst du dir eine Szene samt Minute, zum Beispiel für die Videoauswertung mit der Veo-Kamera. Schalte sie in den Einstellungen unter „Im Spiel erfassen“ ein; im Spiel genügt ein Tipp auf „Lesezeichen“. Danach kannst du einen Kommentar ergänzen. Lesezeichen sind nur für dich und erscheinen nie im geteilten Text.',
    keywords: 'lesezeichen szene video veo kamera merken markieren',
    sources: ['003 US2'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['karten'],
  },

  // Pokal
  {
    id: 'verlaengerung',
    topic: 'pokal',
    title: 'Wie spiele ich eine Verlängerung?',
    answer:
      'Steht es beim Schlusspfiff unentschieden, fragt die App „Wie geht es weiter?“. Wähle „Verlängerung“ und stell die Minuten je Hälfte ein. Mit „Unentschieden“ bleibt es beim Ergebnis.',
    keywords: 'pokal verlängerung unentschieden',
    sources: ['003 US5'],
    related: ['elfmeterschiessen'],
  },
  {
    id: 'elfmeterschiessen',
    topic: 'pokal',
    title: 'Wie erfasse ich ein Elfmeterschießen?',
    answer:
      'Wähle bei „Wie geht es weiter?“ das „Elfmeterschießen“. Tippe für jeden Schuss auf „Treffer“ oder „Verschossen“; den Schützen kannst du dazu auswählen. „Rückgängig“ nimmt den letzten Schuss zurück.',
    keywords: 'elfmeterschießen pokal penalty schießen elfer',
    sources: ['003 US6'],
    related: ['verlaengerung', 'elfmeter'],
  },

  // Teilen
  {
    id: 'ergebnis-teilen',
    topic: 'teilen',
    title: 'Wie teile ich das Ergebnis in WhatsApp?',
    answer:
      'Öffne das Spiel in der Historie und tippe in den Spieldetails auf „Ergebnis teilen“. Der Text zeigt Ergebnis, Halbzeit, den Verlauf als Anzeigetafel und die Torschützen. Die Vorschau darüber zeigt, wie es im Chat aussieht. Korrigierst du danach etwas, das im Text steht, erinnert die Leiste „Korrigiert. Ergebnis neu teilen?“; „Teilen“ schickt den neuen Text.',
    keywords: 'whatsapp teilen senden schicken ergebnis elterngruppe text korrigiert neu teilen',
    sources: ['001 US4', '005 US1', '005 US5', '017 US3'],
    open: { label: 'Historie', path: '/historie' },
    related: ['zwischenstand', 'sternchen', 'spiel-korrigieren'],
  },
  {
    id: 'zwischenstand',
    topic: 'teilen',
    title: 'Wie teile ich den Zwischenstand während des Spiels?',
    answer:
      'Tippe im Spiel oben rechts auf „…“, dann auf „Teilen“ und „Stand als Text“. Der Text nennt Stand und Minute. Im selben Blatt teilt „Live-Link für Eltern“ den Link, mit dem die Eltern live zuschauen.',
    keywords: 'zwischenstand halbzeitstand whatsapp teilen während stand als text',
    sources: ['005 US4', '020 US2'],
    related: ['ergebnis-teilen', 'live-anlegen'],
  },
  {
    id: 'vorlage-teilen',
    topic: 'teilen',
    title: 'Wo erscheinen Vorlagen?',
    answer:
      'In der Torliste, in den Spieldetails, im geteilten Text und im Spieltag für Eltern steht die Vorlage beim Tor, zum Beispiel „Max (Vorlage: Ben)“. Die Zeile mit den Torschützen am Ende des Textes bleibt, wie sie ist.',
    keywords: 'vorlage teilen whatsapp dashboard text assist zuschauer-link',
    sources: ['009 US3', '028 US6'],
    related: ['vorlage', 'ergebnis-teilen'],
  },
  {
    id: 'sternchen',
    topic: 'teilen',
    title: 'Warum stehen im geteilten Text Sternchen?',
    answer:
      'Der Text ist für WhatsApp gemacht. Dort werden Sternchen zu fetter Schrift und der Verlauf steht als Tabelle. Andere Apps wie iMessage zeigen die Zeichen so, wie sie sind.',
    keywords: 'sternchen formatierung imessage fett tabelle zeichen',
    sources: ['005 US1'],
    related: ['ergebnis-teilen'],
  },
  {
    id: 'pokal-teilen',
    topic: 'teilen',
    title: 'Was steht bei Karten, Wechseln und Elfmeterschießen im Text?',
    answer:
      'Karten und Wechsel stehen an ihrer Stelle im Verlauf, das Elfmeterschießen als Reihe aus Treffern und Fehlschüssen je Mannschaft. Lesezeichen erscheinen nie.',
    keywords: 'karten wechsel elfmeterschießen verlauf text pokal',
    sources: ['005 US2', '005 US3'],
    related: ['ergebnis-teilen', 'karten'],
  },

  // Mannschaften und Kader
  {
    id: 'mannschaft',
    topic: 'kader',
    title: 'Wie lege ich meine Mannschaft an?',
    answer:
      'In den Einstellungen tippst du unter „Meine Mannschaften“ auf „Mannschaft anlegen“. Trag den Namen ein, zum Beispiel „Sportvg Feuerbach E1“, und wähl Heimtrikot und Auswärtstrikot. Gibt es mehrere Kader, wählst du unter „Kader“, mit welchem die Mannschaft spielt; E1 und E2 können denselben haben. Beim nächsten Spiel steht alles schon da.',
    keywords: 'mannschaft team anlegen e1 e2 e3 name trikot jugend kader',
    sources: ['004 US1', '015 US5'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['trikots', 'neues-spiel'],
  },
  {
    id: 'trikots',
    topic: 'kader',
    title: 'Wie ändere ich die Trikotfarben für ein Spiel?',
    answer:
      'Beim Anlegen des Spiels stehen unter „Trikots“ die Farben deiner Mannschaft und des Gegners. Mit „Ändern“ wählst du eine andere Farbe nur für dieses Spiel. Später geht das im Spiel über „…“ und „Trikots ändern“, beim Einstieg im Blatt „Spiel läuft schon“ oder in den Spieldetails; erst „Übernehmen“ ändert die Farben. Eine neue Gegnerfarbe schlägt der Torticker beim nächsten Spiel gegen diesen Gegner vor.',
    keywords: 'trikot farbe leibchen auswärtstrikot heimtrikot falsche farbe gegner ändern',
    sources: ['004 US2', '017 US2', '023 US1'],
    open: { label: 'Neues Spiel', path: '/neu' },
    related: ['mannschaft', 'neues-spiel'],
  },
  {
    id: 'kader',
    topic: 'kader',
    title: 'Wie pflege ich den Kader?',
    answer:
      'Unter „Mehr“ und „Kader“ tippst du auf „Spieler hinzufügen“. Bitte nur Vornamen und auf Wunsch eine Rückennummer von 1 bis 99. Gibt es einen Vornamen doppelt, ergänzt die App eine Abkürzung wie „Max Mü.“. Hast du mehrere Kader, wählst du oben den Kader; ein Kind verschiebst du über „Ändern“ und die Auswahl „Kader“.',
    keywords: 'kader spieler hinzufügen namen rückennummer mannschaft verschieben',
    sources: ['001 US5', '015 US5'],
    open: { label: 'Kader', path: '/kader' },
    related: ['kader-mehrere', 'kader-liste', 'aufgebot'],
  },
  {
    id: 'kader-mehrere',
    topic: 'kader',
    title: 'Wie lege ich einen zweiten Kader an, z. B. für die E3?',
    answer:
      'Unter „Mehr“ und „Kader“ tippst du auf „Kader hinzufügen“ und gibst einen Namen ein, zum Beispiel „E3“. Der bisherige Kader heißt „Kader“; über „Kader umbenennen“ machst du daraus zum Beispiel „E1/E2“. Oben schaltest du zwischen den Kadern um. Ein Kind gehört zu genau einem Kader: über „Ändern“ und die Auswahl „Kader“ verschiebst du es. In den Einstellungen wählst du unter „Meine Mannschaften“ für jede Mannschaft ihren Kader. Im Aufgebot stehen dann die Kinder dieses Kaders, Aushilfen aus anderen Kadern unter „Weitere Kinder“. „Kader löschen“ geht nur bei einem leeren Kader. Höchstens 6 Kader.',
    keywords: 'zweiter kader mehrere kader e1 e2 e3 aufteilen verschieben aushilfe umbenennen löschen',
    sources: ['015 US5'],
    open: { label: 'Kader', path: '/kader' },
    related: ['kader', 'mannschaft', 'aufgebot'],
  },
  {
    id: 'kader-sortierung',
    topic: 'kader',
    title: 'Wie sortiere ich den Kader?',
    answer:
      'In den Einstellungen wählst du unter „Kader“ bei „Sortieren nach“ zwischen „Vorname“ und „Rückennummer“. Vorgabe ist „Vorname“. Die Reihenfolge gilt für die Kaderliste, das Aufgebot, „Kader teilen“ und alle Spieler-Auswahlen im Spiel: Torschütze, Vorlage, Karte, Wechsel und Elfmeterschießen. Bei „Rückennummer“ stehen Spieler ohne Nummer am Ende.',
    keywords: 'sortieren sortierung reihenfolge alphabetisch vorname rückennummer nummer kader torschütze',
    sources: ['013 US1'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['kader', 'torschuetze'],
  },
  {
    id: 'kader-liste',
    topic: 'kader',
    title: 'Wie übernehme ich eine Spielerliste aus WhatsApp?',
    answer:
      'Kopiere die Liste in WhatsApp. Unter „Kader“ tippst du auf „Liste einfügen“ und setzt sie ein; „Link einfügen“ auf dem Startbildschirm erkennt sie auch (mit eigener Mannschaft im Blatt von „Eltern live zuschauen lassen“). Die App erkennt Namen und Nummern und zeigt vor dem Übernehmen, was ihr auffällt. „Kader teilen“ schickt den Kader an Kollegen; Kürzel wie „Max Mü.“ bleiben erhalten. Steht in der ersten Zeile ein Kadername wie „Kader E3:“, kommen die Kinder in diesen Kader; fehlt er, legt die App ihn an. Trainer mit Trainer-Link brauchen das nicht: Geteilte Kader kommen von selbst an.',
    keywords:
      'liste einfügen import whatsapp kopieren kader teilen kollegen kürzel abkürzung kadername e3 link einfügen',
    sources: ['001 US7', '015 FR-P23', '016 US4'],
    open: { label: 'Kader', path: '/kader' },
    related: ['kader', 'kader-mehrere'],
  },
  {
    id: 'aufgebot',
    topic: 'kader',
    title: 'Wie wähle ich das Aufgebot für ein Spiel?',
    answer:
      'Beim Anlegen des Spiels tippst du unter „Aufgebot“ die Spieler an, die heute dabei sind. Ohne Auswahl steht in der Torschützen-Auswahl der ganze Kader. Mit mehreren Kadern stehen im Aufgebot die Kinder des Kaders deiner Mannschaft; Aushilfen aus anderen Kadern findest du unter „Weitere Kinder“. Ohne Auswahl gilt dann der Kader der Mannschaft.',
    keywords: 'aufgebot heute dabei spieler auswahl weitere kinder aushilfe',
    sources: ['001 US5', '015 US5'],
    open: { label: 'Neues Spiel', path: '/neu' },
    related: ['kader', 'kader-mehrere', 'torschuetze'],
  },

  // Historie
  {
    id: 'historie',
    topic: 'historie',
    title: 'Wo finde ich frühere Spiele?',
    answer:
      'Unter „Historie“ stehen alle Spiele nach Monaten, neueste zuerst, mit dem Ergebnis aus Feuerbach-Sicht: S, U oder N für Sieg, Unentschieden oder Niederlage. Oben filterst du nach Mannschaft. Ein Tipp öffnet die Spieldetails; dort kannst du das Spiel auch korrigieren.',
    keywords: 'historie alte spiele früher ergebnisse filter sieg niederlage monat',
    sources: ['001 US6', '011 US1', '014 US1', '017 US1'],
    open: { label: 'Historie', path: '/historie' },
    related: ['spiel-korrigieren', 'spiel-loeschen', 'ergebnis-teilen'],
  },
  {
    id: 'spiel-korrigieren',
    topic: 'historie',
    title: 'Wie korrigiere ich ein Spiel nach dem Schlusspfiff?',
    answer:
      'Öffne das Spiel unter „Historie“. In den Spieldetails tippst du im Spielverlauf auf ein Tor und änderst wie im Spiel Torschütze, Vorlage oder Minute oder wählst „Tor entfernen“. Ein vergessenes Tor trägst du mit „Tor nachtragen“ nach, die Farben änderst du mit „Trikots ändern“, den Namen des Gegners mit „Gegner ändern“. Das geht ohne Frist; Stand, Teilen-Text und Spieltag folgen, und war das Ergebnis schon geteilt, erinnert die Leiste „Korrigiert. Ergebnis neu teilen?“. Korrigieren kann nur das Handy, das das Spiel erfasst hat.',
    keywords:
      'korrigieren korrektur nachträglich ändern falsch später historie spieldetails torschütze minute vorlage dashboard zuschauer-link',
    sources: ['017 US1', '017 US2', '017 US3', '022 US2', '028 US6'],
    open: { label: 'Historie', path: '/historie' },
    related: ['torschuetze', 'tor-minute', 'trikots'],
  },
  {
    id: 'spiel-loeschen',
    topic: 'historie',
    title: 'Wie lösche ich ein Spiel?',
    answer:
      'Öffne das Spiel in der Historie und tippe in den Spieldetails auf „Löschen …“. Die App fragt einmal nach. Danach steht unten in der Historie 10 Sekunden lang „Rückgängig“; ein Tipp darauf holt das Spiel unverändert zurück. Später geht das nur noch aus einer Sicherung. Mehrere Spiele auf einmal löschst du mit „Auswählen“.',
    keywords: 'löschen entfernen spiel testspiel rückgängig versehentlich gelöscht zurückholen wiederherstellen',
    sources: ['001 US6', '014 US3'],
    open: { label: 'Historie', path: '/historie' },
    related: ['spiele-loeschen-mehrere', 'sichern', 'historie'],
  },
  {
    id: 'spiele-loeschen-mehrere',
    topic: 'historie',
    title: 'Wie lösche ich mehrere Spiele auf einmal?',
    answer:
      'In der Historie oben rechts „Auswählen“ tippen und die Spiele antippen, die weg sollen. „Alle auswählen“ nimmt alle beendeten Spiele, die gerade zu sehen sind; mit dem Filter „E2“ also nur die der E2. Laufende Spiele lassen sich nicht auswählen, die löschst du in den Spieldetails. Nach dem Löschen steht 10 Sekunden lang „Rückgängig“ da.',
    steps: [
      'In der Historie „Auswählen“ tippen.',
      'Spiele antippen oder „Alle auswählen“ tippen.',
      '„Löschen (3)“ tippen und mit „Löschen“ bestätigen.',
      'Versehen? Gleich danach „Rückgängig“ tippen.',
    ],
    keywords:
      'mehrere alle spiele löschen auswählen markieren aufräumen testspiele saison leeren mehrfachauswahl häkchen',
    sources: ['014 US1', '014 US2'],
    open: { label: 'Historie', path: '/historie' },
    related: ['spiel-loeschen', 'historie', 'sichern'],
  },

  // Live-Spieltag
  {
    id: 'eltern-zuschauen',
    topic: 'live',
    title: 'Wie lasse ich Eltern live zuschauen?',
    answer:
      'Tippe auf dem Startbildschirm auf „Eltern live zuschauen lassen“ oder im Spiel unter „…“ auf „Teilen“ und „Live-Link für Eltern“. Gibt es schon einen Live-Spieltag, öffnet sich gleich das Teilen-Menü mit dem Link. Sonst tippst du auf „Live-Spieltag anlegen“ oder, wenn ein anderer Trainer schon einen Link hat, auf „Link einfügen“. Danach steht unter „Mehr“ → „Live für Eltern“ die Karte „Eltern einladen“: „Link für Eltern teilen“ schickt den Link an die Elterngruppe (er gilt die ganze Saison), „QR-Code für die Halle“ zeigt ihn zum Scannen. Den Trainer-Link teilst du unter „Für Trainer“.',
    keywords:
      'eltern zuschauen live link elterngruppe schicken senden schnell neu starten mitschauen verfolgen dashboard zuschauer-link',
    sources: ['020 US1', '020 US2', '022 US4', '028 US4'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['live-anlegen', 'eltern-qr', 'trainer-link'],
  },
  {
    id: 'eltern-qr',
    topic: 'live',
    title: 'Wie zeige ich Eltern den Link als QR-Code?',
    answer:
      'Tippe unter „Mehr“ → „Live für Eltern“ auf „QR-Code für die Halle“ und halte das Handy hoch. Eltern scannen den Code mit der Kamera und sind im Spieltag dabei. Der Code zeigt denselben Link wie in WhatsApp, entsteht auf deinem Handy und geht auch ohne Netz. Wer den Code scannt, hat den Link und kann bei „Eltern dürfen tickern“ tickern und den Kader der Mannschaft sehen; zeige ihn nur dort, wo das passt.',
    steps: [
      '„Mehr“ und „Live für Eltern“ öffnen.',
      'Auf „QR-Code für die Halle“ tippen.',
      'Handy hochhalten oder an der Bande zeigen, Eltern scannen mit der Kamera.',
    ],
    keywords: 'qr code scannen halle bande kamera link eltern einladen ohne netz weitergeben',
    sources: ['028 US4'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['eltern-zuschauen', 'eltern-tickern-aus', 'trainer-link'],
  },
  {
    id: 'live-anlegen',
    topic: 'live',
    title: 'Wie richte ich einen Live-Spieltag ein?',
    answer:
      'Das macht nur einer, einmal für alle Mannschaften. Am schnellsten: „Eltern live zuschauen lassen“, dann „Live-Spieltag anlegen“. Eigenen Titel und Mannschaften (bis zu sechs) wählst du unter „Mehr“, „Live für Eltern“, „Für Trainer“ mit „Live-Spieltag anlegen“. Den Link für Eltern teilst du in der Elterngruppe; er gilt die ganze Saison. Den Trainer-Link bekommen die anderen Trainer („Trainer-Link teilen“, gleich danach oder später unter „Für Trainer“; dort fragt die App „Kader mit den Trainern teilen?“). Gibt es schon einen Live-Spieltag, tippst du auf „Link einfügen“.',
    keywords: 'live dashboard eltern zuschauer link spieltag einrichten anlegen kader teilen neu starten',
    sources: ['006 US1', '012 US1', '016 US1', '020 US1', '022 US4'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['eltern-zuschauen', 'trainer-link', 'live-senden'],
  },
  {
    id: 'trainer-link',
    topic: 'live',
    title: 'Wie kopple ich das Handy eines Trainers?',
    answer:
      'Der Trainer tippt in der Trainergruppe auf den Trainer-Link. Für den Spielfeldrand tippt er auf der Seite unten auf „Teilen“ und „Zum Home-Bildschirm“; das neue Symbol öffnet den Trainer-Link, dort „Koppeln und loslegen“. Das geht auch gleich im Browser. Danach steht auf dem Startbildschirm „Spiele verfolgen“ mit dem Titel des Live-Spieltags, und sein Handy sendet die Spiele, die es erfasst. Geteilte Kader kommen automatisch mit. Hat er den Torticker schon auf dem Home-Bildschirm, fügt er den Link dort ein:',
    steps: [
      'Den Link schickt dir der Trainer, z. B. per WhatsApp: lange drücken, Kopieren, hier einfügen.',
      'Auf dem Startbildschirm „Link einfügen“ tippen (mit Mannschaft unter „Eltern live zuschauen lassen“, sonst auf der Karte „Trainer?“).',
    ],
    keywords:
      'trainer link koppeln kollege handy einfügen zwischenablage startknopf home-bildschirm symbol whatsapp link einfügen',
    sources: ['006 US1', '012 US1', '016 US2', '016 US4', '018 US1', '022 US3'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['live-anlegen', 'trainer-kader', 'live-senden'],
  },
  {
    id: 'trainer-kader',
    topic: 'live',
    title: 'Wie bekommen Trainerkollegen die Kader?',
    answer:
      'Beim ersten Tippen auf „Trainer-Link teilen“ fragt die App „Kader mit den Trainern teilen?“; die Kader sind angekreuzt, „Teilen“ teilt sie. Unter „Kader“ zeigt der Schalter „Mit Trainern geteilt“, ob der Kader geteilt ist. Wer den Trainer-Link einfügt, bekommt die geteilten Kader automatisch; Änderungen sind in wenigen Sekunden auf allen Trainer-Handys. Eltern sehen einen geteilten Kader nur beim Tickern, solange „Eltern dürfen tickern“ für die Mannschaft an ist. Auf „Live für Eltern“ steht je Mannschaft der Status; ist der Kader nicht geteilt, verteilst du ihn mit „Kader verteilen“.',
    keywords:
      'kader teilen trainer kollegen geteilt abgleich automatisch mit trainern geteilt schalter neues kind dashboard zuschauer-link',
    sources: ['016 US1', '016 US2', '016 US3', '024 FR-E22', '028 US5'],
    open: { label: 'Kader', path: '/kader' },
    related: ['trainer-link', 'kader-liste'],
  },
  {
    id: 'live-senden',
    topic: 'live',
    title: 'Woran sehe ich, dass mein Spiel live gesendet wird?',
    answer:
      'Unter der Kopfzeile steht die Statuszeile: „Wird gesendet“, „Gesendet“, dann „Im Spieltag sichtbar“ mit dem Stand. Ohne Netz steht dort „Kein Netz. Im Spieltag steht noch …“ mit „1 Tor wartet“; Tore zählen trotzdem sofort und gehen automatisch raus. Steht dort keine Statuszeile, sondern „Nur auf diesem Handy“, sendet dieses Handy das Spiel nicht. Soll ein Spiel nicht gesendet werden, zum Beispiel ein Testspiel, tippst du auf „…“ und „Nicht live senden“ (ganz unten im Menü). „Teilen“ und „Live-Link für Eltern“ schaltet es wieder ein.',
    keywords: 'live senden netz funkloch kein netz wartet gesendet sichtbar statuszeile nicht live testspiel',
    sources: ['006 US2', '020 US1', '020 US2', '025 US2', '025 US3'],
    related: ['ticker-status', 'nur-auf-diesem-handy', 'live-anlegen'],
  },
  {
    id: 'nur-auf-diesem-handy',
    topic: 'live',
    title: 'Warum steht „Nur auf diesem Handy“ in meinem Spiel?',
    answer:
      'Das Spiel geht nicht an den Spieltag, Eltern sehen es nicht. Steht unter der Kopfzeile das Band „Nur auf diesem Handy.“, sendet dieses Handy das Spiel nicht: Es kennt keinen Link (auch die App vom Home-Bildschirm hat einen eigenen Speicher) oder die Mannschaft gehört nicht zum Live-Spieltag. Jedes Tor trägt „nur hier“. Die kleine Kennzeichnung „Nur auf diesem Handy“ heißt: „Nur auf diesem Handy lassen“, „Nicht live senden“, „Nur hier erfassen (nicht live)“ oder „Live aufs Dashboard“ aus war gewählt. Das gilt nur für dieses eine Spiel.',
    steps: [
      'Eltern: im Band auf „Eltern-Link einfügen“ tippen, den Link für Eltern aus der WhatsApp-Gruppe einfügen und „Live schalten“; Stand, Uhr und Tore bleiben.',
      'Trainer mit gekoppeltem Handy: im Band auf „Live-Link für Eltern“ tippen; fehlt die Mannschaft, kommt sie dazu.',
      'Trainer ohne Kopplung: Handy unter „Mehr“, „Live für Eltern“ mit dem Trainer-Link koppeln.',
      'Kleine Kennzeichnung zurücknehmen: im Menü „…“ auf „Eltern-Link einfügen“ bzw. „Live senden“ tippen.',
    ],
    keywords:
      'nur auf diesem handy lokal nur hier band eltern sehen nicht home bildschirm app link fehlt nicht live senden stille tore eltern-link einfügen live-link für eltern nur auf diesem handy lassen',
    sources: ['025 US1', '025 US5'],
    related: ['eltern-link-einfuegen', 'live-senden', 'eltern-home'],
  },
  {
    id: 'eltern-link-einfuegen',
    topic: 'live',
    title: 'Wie schalte ich ein Spiel live, das nur auf meinem Handy läuft?',
    answer:
      'Mit dem Link für Eltern, ohne etwas zu verlieren: „Live schalten“ übernimmt Stand, Uhr und Tore. Passt der Name deiner Mannschaft nicht, fragt die App „Für welche Mannschaft?“, beim ersten Mal auch nach deinem Vornamen. Steht „Paul tickert bereits E1.“, wähle „Zuschauen“ oder „Trotzdem live schalten“. Bei „Dieser Link gilt nicht mehr“ frag in der Elterngruppe nach dem neuen Link. Ohne Netz kann die App den Link nicht prüfen: später „Noch einmal prüfen“ tippen. „Nur auf diesem Handy lassen“ lässt das Spiel, wie es ist.',
    steps: [
      'Im Band „Nur auf diesem Handy.“ auf „Eltern-Link einfügen“ tippen.',
      'In der WhatsApp-Elterngruppe den Link lange drücken und „Kopieren“ wählen.',
      'Zurück im Torticker „Link einfügen“ tippen; die App erkennt den Spieltag.',
      '„Live schalten“ tippen. Die Statuszeile zeigt dann „Gesendet“ und „Im Spieltag sichtbar“.',
    ],
    keywords:
      'eltern-link einfügen live schalten nachträglich lokales spiel nur auf diesem handy whatsapp elterngruppe link kopieren spieltag erkannt mannschaft vorname trotzdem live schalten link gilt nicht mehr kein netz noch einmal prüfen home bildschirm',
    sources: ['025 US5'],
    related: ['nur-auf-diesem-handy', 'ticker-status', 'eltern-home'],
  },
  {
    id: 'spiel-vorabend',
    topic: 'live',
    title: 'Kann ich das Spiel schon am Vorabend anlegen?',
    answer:
      'Ja. Das angelegte Spiel geht gleich an den Dienst des Live-Spieltags, und der hebt es auf. Alle Eltern sehen es mit „noch nicht angepfiffen“, auch wer den Link für Eltern erst am Spieltag öffnet. Den Torticker musst du dafür am Spieltag nicht vorher öffnen.',
    keywords:
      'vorabend vorher anlegen vorbereiten abend früher fehlt nicht sichtbar eltern sehen nicht nur ein spiel dashboard zuschauer-link',
    sources: ['006 US2', '007 US1', '028 US6'],
    related: ['live-senden', 'eltern-dashboard'],
  },
  {
    id: 'andere-spiele',
    topic: 'live',
    title: 'Wie sehe ich während des Spiels, wie es bei den anderen steht?',
    answer:
      "Ist dein Handy mit einem Live-Spieltag gekoppelt, steht im Spiel unter der Kopfzeile eine Zeile wie „E2 2:1 · 31'“ mit den heutigen Spielen der anderen Mannschaften und am Ende „Spieltag“. Fällt dort ein Tor, leuchtet die Zeile kurz auf, ohne Ton. Ein Tipp auf die Zeile öffnet den Spieltag; mit „Spiel“ unten kommst du zurück, die Uhr läuft weiter.",
    keywords:
      'andere spiele mannschaften stand zwischenstand parallel gleichzeitig nebenan platz dashboard zuschauer-link',
    sources: ['006 US4', '028 US3', '028 US6'],
    related: ['live-senden', 'spiele-verfolgen'],
  },
  {
    id: 'spiele-verfolgen',
    topic: 'live',
    title: 'Wie verfolge ich die Spiele eines Spieltags?',
    answer:
      'Auf dem Startbildschirm „Spiele verfolgen“ antippen (dahinter steht, wie viele Spiele laufen, etwa „· 1 läuft“). Du siehst den Spieltag wie die Eltern: „Jetzt“, „Gleich“ und „Vorbei“. „Alle Tore“ öffnet ein Spiel zum Zuschauen; dein eigenes Spiel steht ganz oben unter „Dein Spiel“ mit „Du tickerst“ und „Weiter tickern“. Ein fehlendes Spiel legst du auf einem Trainer-Handy mit „Spiel nicht dabei? Selbst tickern“ an. Zurück zum Start geht es mit „‹ Start“.',
    keywords:
      'zusehen zuschauen verfolgen ergebnisse dashboard spielstand nicht tickern kollege trainer startbildschirm zuschauer-link spieltag alle tore weiter tickern selbst tickern dein spiel',
    sources: ['018 US1', '028 US1', '028 US3', '028 US6', '027 US4'],
    related: ['spiel-zuschauen', 'spiel-uebernehmen', 'andere-spiele'],
  },
  {
    id: 'spiel-zuschauen',
    topic: 'live',
    title: 'Wie schaue ich einem Spiel zu, das ein anderes Handy tickert?',
    answer:
      'Tickert ein anderes Handy ein Spiel, steht auf dem Startbildschirm statt des Wappens eine Tafel, etwa „Paul tickert“, mit „Zuschauen“. Laufen mehrere Spiele, steht dort „2 Spiele laufen“ mit „Zum Spieltag“. Die Spielseite zeigt Stand und alle Tore; darunter steht „Du schaust zu. Eingreifen nur über „…“.“ Über „…“ teilst du den Stand („Stand als Text teilen“) oder übernimmst das Spiel. Ein falsches Tor änderst du nach dem Schlusspfiff („Spiel korrigieren“) oder nach „Spiel übernehmen“.',
    keywords:
      'zuschauen zusehen tafel läuft gerade live wappen start sammeltafel spiele laufen stand text teilen whatsapp passiv',
    sources: ['028 US1', '028 US2'],
    related: ['spiel-uebernehmen', 'spiele-verfolgen', 'spiel-korrigieren'],
  },
  {
    id: 'spiel-uebernehmen',
    topic: 'live',
    title: 'Wie übernehme ich ein Spiel, das schon ein anderes Handy überträgt?',
    answer:
      'Tickert ein anderes Handy gerade ein Spiel, tippst du auf dem Startbildschirm bei der Tafel auf „Zuschauen“, dann oben rechts auf „…“ und „Spiel übernehmen“; das geht auch bei leerem Akku des anderen Handys. Die Rückfrage nennt, wer tickert („Paul erfasst nur noch für sich“, bei Trainern „Trainer Jonas“, sonst „Ein anderes Handy“). Mit „Spiel übernehmen“ kommen Gegner, Uhr und Tore mit, ab dann sendest nur du. Legst du unter „Neues Spiel“ ein Spiel derselben Mannschaft an, fragt die App ebenfalls nach. Auch Eltern können einspringen („Paul tickert bereits“).',
    keywords:
      'übernehmen übergabe doppelt zwei handys trainer wechseln gehen früher warten langsam empfang eltern zurückholen zuschauen',
    sources: ['006 US6', '018 US2', '024 US2', '025 US6', '028 US2'],
    related: ['spiel-zuschauen', 'live-senden', 'trainer-link'],
  },
  {
    id: 'live-verwalten',
    topic: 'live',
    title: 'Wie ändere ich Titel oder Mannschaften des Live-Spieltags?',
    answer:
      'Unter „Mehr“, „Live für Eltern“ und „Für Trainer“ tippst du auf „Titel ändern“ oder „Mannschaft hinzufügen“; mit „Entfernen“ nimmst du eine Mannschaft heraus. Link für Eltern und Trainer-Link bleiben gleich. Die anderen Trainer-Handys übernehmen die Änderung, sobald sie das nächste Mal Stände empfangen. Ändern zwei Trainer gleichzeitig, gilt die jüngste Änderung. Die Spiele der Saison trägst du unter „Spielplan“ ein.',
    keywords: 'titel ändern umbenennen mannschaft hinzufügen entfernen e3 neue mannschaft verwalten',
    sources: ['006 US5', '015 US1'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['live-anlegen', 'links-neu', 'spielplan'],
  },
  {
    id: 'spielplan',
    topic: 'live',
    title: 'Wie trage ich den Spielplan ein?',
    answer:
      'Unter „Mehr“, „Live für Eltern“, „Für Trainer“ und „Spielplan“ tippst du auf „Spiel hinzufügen“. Wähle Mannschaft, Datum, Anstoß, Gegner, Heim oder Auswärts, Wettbewerb und Spielzeit; Pflichtfelder sind mit * markiert; Anstoß, Gegner und Wettbewerb dürfen leer bleiben. Alle Trainer-Handys mit Trainer-Link bekommen den Plan automatisch und dürfen ihn ändern. Fällt ein Spiel aus, tippst du es an und wählst „Abgesagt“. Vergangene Spiele stehen unten unter „Vergangene Spiele“.',
    steps: [
      '„Mehr“, „Live für Eltern“, „Für Trainer“, „Spielplan“ öffnen.',
      '„Spiel hinzufügen“ tippen und die Angaben eintragen.',
      '„Speichern“ tippen. Zum Ändern, Absagen oder Löschen das Spiel antippen.',
    ],
    keywords:
      'spielplan spiele saison termine plan gegner datum anstoß uhrzeit heim auswärts wettbewerb abgesagt absage leistungsliga kreisstaffel',
    sources: ['015 US1'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['spielplan-liste', 'live-verwalten', 'live-anlegen'],
  },
  {
    id: 'spiel-vormerken',
    topic: 'live',
    title: 'Wie sage ich an, dass ich ein Spiel tickere?',
    answer:
      'Tippe im „Spielplan“ auf das Spiel und wähle „Ich tickere“. Nach der Bestätigung sehen alle Trainer-Handys „Tickert:“ mit deinem Vornamen; beim ersten Mal fragt die App danach (ändern in den Einstellungen), ohne Namen steht „vergeben“. Am Spieltag steht das Spiel oben auf deinem Startbildschirm unter „Heute tickerst du“: ein Tipp, dann „Weiter zum Anpfiff“. Will ein anderer Trainer übernehmen, fragt die App nach. „Nicht mehr tickern“ gibt das Spiel frei. Eltern sehen Vormerkungen nicht, beim Tickern aber „Trainer Jonas tickert bereits“.',
    steps: [
      '„Mehr“, „Live für Eltern“, „Für Trainer“, „Spielplan“ öffnen.',
      'Das Spiel antippen und „Ich tickere“ wählen.',
      '„Ja, ich tickere“ tippen.',
    ],
    keywords:
      'vormerken tickern lead handy wer tickert übernehmen zuständig ankündigen reservieren startbildschirm heute tickerst du name vergeben',
    sources: ['015 US6', '024 FR-E06a', '024 FR-E08'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['spielplan', 'spiel-aus-plan'],
  },
  {
    id: 'spielplan-liste',
    topic: 'live',
    title: 'Wie füge ich den ganzen Spielplan auf einmal ein?',
    answer:
      'Unter „Spielplan“ tippst du auf „Liste einfügen“ und setzt eine Liste ein, eine Zeile je Spiel, z. B. „So 15.11. 10:00 E1 auswärts SV Beispielhausen (Leistungsliga, 3×25)“. Anstoß, Wettbewerb und Spielzeit dürfen fehlen; „?“ heißt Gegner offen. Die Vorschau zeigt, was erkannt wurde; fehlerhafte Zeilen bleiben draußen. Steht ein Spiel schon im Plan (gleiche Mannschaft, gleicher Tag, gleicher Gegner), wird es aktualisiert; ein Spiel mit „?“ bekommt so seinen Gegner. „Spielplan teilen“ gibt dieselbe Liste aus, z. B. für die Elterngruppe.',
    steps: [
      '„Mehr“, „Live für Eltern“, „Für Trainer“, „Spielplan“ öffnen.',
      '„Liste einfügen“ tippen, die Liste einsetzen und „Weiter“ tippen.',
      'Vorschau prüfen, dann „Spiele übernehmen“ tippen.',
    ],
    keywords:
      'liste einfügen kopieren einsetzen whatsapp text fussball.de import mehrere spiele saison hinrunde teilen elterngruppe',
    sources: ['015 US4'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['spielplan', 'spielplan-fehlt'],
  },
  {
    id: 'spielplan-fehlt',
    topic: 'live',
    title: 'Warum fehlt ein Spiel im Spielplan?',
    answer:
      'Der Spielplan kommt über den Dienst des Live-Spieltags. Er hebt die Änderungen auf, und jedes Trainer-Handy holt sie beim Öffnen, auch nach Tagen. Fehlt trotzdem ein Spiel, hat das Handy, auf dem es eingetragen wurde, vermutlich noch kein Netz gehabt: Dort einmal den Torticker mit Netz öffnen. Schneller geht es mit „Spielplan teilen“ auf einem Handy mit vollständigem Plan und „Liste einfügen“ auf deinem. Zur Not legst du das Spiel unter „Neues Spiel“ von Hand an.',
    keywords: 'fehlt nicht da verschwunden leer abgleich synchron aktualisieren anderes handy',
    sources: ['015 FR-P07', '007 US2'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['spielplan-liste', 'spielplan', 'spiel-aus-plan'],
  },
  {
    id: 'links-neu',
    topic: 'live',
    title: 'Was tue ich, wenn ein Link in falsche Hände geraten ist?',
    answer:
      'Tippe unter „Mehr“, „Live für Eltern“ und „Für Trainer“ auf „Alle Links neu ausstellen …“. Schick den neuen Link für Eltern an die Elterngruppe und den neuen Trainer-Link an eure Trainergruppe. Handys mit dem alten Trainer-Link senden nichts mehr und bitten um den neuen; wer den alten Link für Eltern öffnet, sieht einen Hinweis. Das gilt auch, wenn jemand die Trainergruppe verlässt.',
    keywords: 'link falsch weitergeleitet geleakt sicherheit neu ausstellen trainer verlässt gruppe',
    sources: ['006 US5'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['live-verwalten', 'trainer-link'],
  },
  {
    id: 'eltern-tickern-aus',
    topic: 'live',
    title: 'Wie verhindere ich, dass Eltern tickern?',
    answer:
      'Unter „Mehr“ und „Live für Eltern“ steht die Karte „Eltern dürfen tickern“ mit einem Schalter je Mannschaft (Vorgabe an) und dem Kader-Status, z. B. „Ticker sehen den Kader (12) · vor 2 Min verteilt“; „Kader verteilen“ teilt ihn. Schaltest du aus, sehen Eltern keinen Knopf zum Tickern und keinen Kader mehr. Wer gerade tickert, sieht „Deine Tore erscheinen nicht im Spieltag.“ und „Eltern-Tickern für E2 ist aus. Sprich einen Trainer an.“ und erfasst nur noch für sich. Trainer-Tore werden nie verworfen. „Spiel übernehmen“ holt ein Spiel zurück.',
    keywords:
      'eltern tickern ausschalten verbieten sperren schalter missbrauch eltern dürfen tickern zurückholen dashboard zuschauer-link verworfen nicht sichtbar',
    sources: ['024 US4', '028 US5', '028 US6', '025 US4'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['spiel-uebernehmen', 'eltern-spiel-uebernehmen', 'links-neu'],
  },
  {
    id: 'eltern-spiel-uebernehmen',
    topic: 'live',
    title: 'Wie kommt ein Spiel, das Eltern getickert haben, in meine Historie?',
    answer:
      'Nach dem Schlusspfiff steht auf deinem Startbildschirm „Paul hat E2 gegen … getickert: 3:1. In deine Spiele übernehmen?“. „Übernehmen“ legt das Spiel mit allen Toren und Torschützen in deine Historie; in den Spieldetails steht „Getickert von Paul“. Danach ist es ein normales Spiel, das du korrigieren und teilen kannst. „Nein danke“ blendet die Frage aus.',
    keywords: 'eltern spiel historie übernehmen statistik getickert von nachholspiel startbildschirm nein danke',
    sources: ['024 US5'],
    related: ['eltern-tickern-aus', 'historie'],
  },
  {
    id: 'kopplung-beenden',
    topic: 'live',
    title: 'Wie höre ich auf, live zu senden?',
    answer:
      'Unter „Mehr“, „Live für Eltern“ und „Für Trainer“ tippst du auf „Live beenden …“. Dein Handy sendet dann nichts mehr; deine Spiele bleiben in der Historie. Die anderen Trainer-Handys und der Spieltag laufen weiter. Einzelne Spiele nimmst du im Spiel über „…“ und „Nicht live senden“ aus.',
    keywords: 'kopplung beenden live beenden aufhören live senden abmelden ausschalten handy dashboard zuschauer-link',
    sources: ['006 US5', '020 US2', '028 US6'],
    open: { label: 'Live für Eltern', path: '/live-spieltag' },
    related: ['live-senden', 'trainer-link'],
  },
  {
    id: 'eltern-dashboard',
    topic: 'live',
    title: 'Wie verfolge ich die Spiele als Elternteil?',
    answer:
      'Öffne den Link aus der Elterngruppe. Beim ersten Mal erklärt ein Hinweis die Seite; „OK“ blendet ihn aus. Oben steht „Spieltag“, darunter „Jetzt“, „Gleich“ und „Vorbei“. Tickerst du selbst, steht dein Spiel ganz oben unter „Dein Spiel“. Unter „Jetzt“ zeigt eine Tafel je laufendes Spiel den Stand, „Zuletzt:“ mit dem letzten Tor und „Paul tickert · gerade aktualisiert“. Für alle Torschützen tippe auf „Alle Tore“. Ohne Spiel steht dort „Nächstes Spiel“. Fehlt ein Spiel, gibt es „Spiel nicht dabei? Selbst tickern“. Unten steht der „Spielplan“.',
    keywords:
      'eltern zuschauen verfolgen spieltag link live jetzt gleich vorbei tafel stand zuletzt alle tore kein spiel nächstes spiel unter der woche anstoß uhrzeit spielplan termine tickert hinweis ok erstes mal',
    sources: [
      '006 US3',
      '012 US5',
      '015 US3',
      '015 US7',
      '020 US4',
      '024 US1',
      '026 US1',
      '026 US5',
      '026 US7',
      '025 US2',
      '027 US4',
    ],
    parents: true,
    related: ['alle-tore', 'eltern-tickern', 'dein-spiel'],
  },
  {
    id: 'alle-tore',
    topic: 'live',
    title: 'Wo sehe ich Torschützen und Torverlauf?',
    answer:
      'Tippe auf der Tafel auf „Alle Tore“ oder auf eine Zeile unter „Vorbei“. Die Seite zeigt alle Tore mit Minute, Torschütze, Vorlage und Stand, neuestes zuerst; die Halbzeit steht als Trenner dazwischen. Neue Tore kommen von selbst. „‹ Spieltag“ oben links führt zurück.',
    keywords: 'torschützen torschütze tore torverlauf alle tore vorlage minute halbzeit verlauf wer hat getroffen',
    sources: ['026 US2'],
    parents: true,
    related: ['eltern-dashboard', 'wer-tickert'],
  },

  {
    id: 'eltern-filter',
    topic: 'live',
    title: 'Wie sehe ich nur die Spiele einer Mannschaft?',
    answer:
      'Oben unter dem Kopf stehen „Alle“, „E1“, „E2“ und so weiter. Tippe auf deine Mannschaft: „Jetzt“, „Gleich“, „Vorbei“, „Nächstes Spiel“ und „Spielplan“ zeigen dann nur ihre Spiele. Dein Handy merkt sich die Wahl. Auch die Hinweise bei Toren gelten dann nur für diese Mannschaft. „Spiel nicht dabei? Selbst tickern“ bleibt. Hat der Spieltag nur eine Mannschaft, gibt es die Leiste nicht.',
    keywords: 'filter mannschaft nur e1 e2 alle auswählen gemerkt kind team nur meine mannschaft',
    sources: ['026 US4'],
    parents: true,
    related: ['eltern-dashboard', 'tor-hinweis', 'letzte-spiele'],
  },
  {
    id: 'eltern-tickern',
    topic: 'live',
    title: 'Wie tickere ich ein Spiel als Elternteil?',
    answer:
      'Beginnt ein Spiel in den nächsten 30 Minuten und tickert niemand, steht unter der Zeile unter „Gleich“ der Knopf „Ich tickere dieses Spiel“. Er öffnet die Spielseite mit „Noch niemand tickert“; tippe dort unten „Ich tickere dieses Spiel“. Im Blatt steht dein Vorname (sehen alle, nicht den deines Kindes), beim nächsten Mal „gemerkt“. Nach „Los geht’s“ folgen „Anpfiff“ oder „Spiel läuft schon“. Zum Starten braucht die App kurz Netz, danach nicht. Fehlt das Spiel: „Spiel nicht dabei? Selbst tickern“. „‹ Spieltag“ oben links führt zum Spieltag, „Weiter tickern“ unter „Dein Spiel“ zurück ins Spiel.',
    steps: [
      'Unter der Zeile „Ich tickere dieses Spiel“ tippen (oder „Spiel nicht dabei? Selbst tickern“).',
      'Auf der Spielseite unten „Ich tickere dieses Spiel“ tippen.',
      'Im Blatt deinen Vornamen prüfen, „Los geht’s“, dann „Anpfiff“ oder „Spiel läuft schon“.',
    ],
    keywords:
      'eltern tickern selbst einspringen kein trainer nachholspiel turnier spiel fehlt nicht dabei ich tickere dieses spiel noch niemand tickert name vorname gemerkt los gehts kader weiter tickern kein netz',
    sources: ['024 US1', '024 US3', '026 US3', '025 US2', '025 US4', '027 US1', '027 US2', '027 US5', '027 US4'],
    parents: true,
    related: ['ticker-status', 'wer-tickert', 'dein-spiel'],
  },
  {
    id: 'dein-spiel',
    topic: 'live',
    title: 'Wie komme ich zu meinem Spiel zurück?',
    answer:
      'Im Spiel führt „‹ Spieltag“ oben links zum Spieltag. Dort steht ganz oben „Dein Spiel“ mit „Du tickerst“, dem Stand und „Weiter tickern“; ein Tipp darauf bringt dich zurück ins Spiel. Fehlt das Spiel auf deinem Handy (etwa nach dem Schließen des Browsers), fragt „Weiter tickern“ erst „… Übernehmen?“, denn es könnte auch jemand mit deinem Vornamen tickern. Das Spiel läuft und sendet weiter, auch wenn du den Spieltag ansiehst. Ohne Netz steht dort, was im Spieltag noch steht, etwa „Kein Netz. Im Spieltag steht noch 0:0“. Nach dem Schlusspfiff steht das Spiel unter „Vorbei“.',
    keywords:
      'zurück spieltag dein spiel weiter tickern du tickerst zurück ins spiel pfeil verlassen spieltag ansehen mein spiel wiederfinden',
    sources: ['027 US4'],
    parents: true,
    related: ['eltern-tickern', 'eltern-dashboard'],
  },
  {
    id: 'torschuetze-eltern',
    topic: 'live',
    title: 'Wie trage ich als Elternteil den Torschützen ein?',
    answer:
      'Nach einem Tor für deine Mannschaft erscheint über den Tor-Knöpfen etwa „Tor für Feuerbach E1 · 1:0“ mit dem ganzen Kader in drei Spalten. Tippe den Torschützen an. Danach fragt die App im selben Feld „Wer hat vorgelegt?“; der Torschütze bleibt dort ausgegraut stehen. Weißt du es nicht, tippe „Weiß nicht“ bzw. „Keine / weiß nicht“ oder warte 8 bzw. 5 Sekunden. „Eigentor Gegner“ zählt als Eigentor. Bei Gegentoren erscheint keine Auswahl. „Rückgängig“ nimmt das Tor zurück. Später: Tor in der Torliste antippen, „Torschütze ändern“ oder „Vorlage ändern“.',
    keywords:
      'torschütze eltern weiß nicht keine eigentor gegner kader namen wer hat getroffen wer hat vorgelegt rückgängig',
    sources: ['027 US3'],
    parents: true,
    related: ['eltern-tickern', 'wer-tickert'],
  },

  {
    id: 'wer-tickert',
    topic: 'live',
    title: 'Wie sehe ich, ob schon jemand tickert?',
    answer:
      'Auf der Tafel steht, wer tickert, etwa „Paul tickert · gerade aktualisiert“; auf deinem Handy „Du tickerst“, danach „Getickert von Paul“. Muss Paul gehen, öffne „Alle Tore“ und tippe oben rechts auf „…“ und „Spiel übernehmen“ (nur mit Netz); die Rückfrage sagt, was danach passiert, und fragt nach deinem Vornamen, falls nötig. Startet jemand vor oder fast gleichzeitig mit dir, zeigt das Blatt „Paul tickert bereits.“ mit „Zuschauen“ und „Abbrechen“; zwei Handys geben nie zwei Spiele. Trainer starten über „Neues Spiel“.',
    keywords:
      'wer tickert schon bereits übernehmen spiel übernehmen doppelt zwei handys eltern menü getickert von ein anderes handy',
    sources: ['024 US2', '025 US6', '026 US2', '027 US2', '027 US5', '027 US6'],
    parents: true,
    related: ['eltern-tickern', 'alle-tore'],
  },

  {
    id: 'ticker-status',
    topic: 'live',
    title: 'Was bedeuten „Gesendet“ und „Im Spieltag sichtbar“?',
    answer:
      'Wer tickert, sieht unter der Kopfzeile, was mit den Toren passiert: „Wird gesendet“, dann „Gesendet“ (der Dienst hat den Stand gespeichert), dann „Im Spieltag sichtbar“ (der Spieltag auf deinem Handy zeigt ihn). Das sagt nichts über die Handys der anderen. „Kein Netz“ mit „1 Tor wartet“: weiter tickern ist ok, die Tore gehen automatisch raus. „Senden klappt gerade nicht“ heißt dasselbe bei Netz. „Deine Tore erscheinen nicht im Spieltag.“: Eltern-Tickern ist für die Mannschaft aus, sprich einen Trainer an. Jedes Tor trägt „wartet“, „gesendet“, „sichtbar“, „nicht sichtbar“ oder „nur hier“.',
    keywords:
      'gesendet im spieltag sichtbar wird gesendet status statuszeile kein netz wartet tor wartet senden klappt nicht nicht sichtbar eltern tickern aus noch nicht bestätigt halle wlan',
    sources: ['025 US2', '025 US3', '025 US4'],
    parents: true,
    related: ['eltern-tickern', 'wer-tickert', 'eltern-dashboard'],
  },
  {
    id: 'letzte-spiele',
    topic: 'live',
    title: 'Wo sehe ich frühere Ergebnisse?',
    answer:
      'Einen Block „Letzte Spiele“ gibt es nicht mehr. „Vorbei“ zeigt die Spiele von heute und füllt mit früheren Spielen auf bis zu 10 Zeilen auf, neuestes zuerst, mit Datum, Ergebnis und Gegner. Tippe oben auf „E1“, „E2“ und so weiter, dann steht dort „Vorbei · E2 · letzte 10“ mit den letzten 10 Spielen dieser Mannschaft. Ein Tipp auf eine Zeile öffnet „Alle Tore“.',
    keywords:
      'frühere ergebnisse letzte spiele vergangene spiele ergebnis woche saison verpasst filter mannschaft vorbei letzte 10',
    sources: ['007 US3', '026 US1', '026 US5'],
    parents: true,
    related: ['eltern-dashboard', 'eltern-filter', 'alle-tore'],
  },
  {
    id: 'eltern-home',
    topic: 'live',
    title: 'Wie lege ich den Spieltag auf den Home-Bildschirm?',
    answer:
      'Wer ein Spiel in der App vom Home-Bildschirm startet, ohne den Link zu kennen, sieht „Nur auf diesem Handy“: Die App hat dort einen eigenen Speicher und kennt den Link aus Safari nicht. „Eltern-Link einfügen“ schaltet es live. Der Link für Eltern gilt die ganze Saison. Lege ihn auf den Home-Bildschirm, dann bist du mit einem Tipp dabei. Zeigt ein älteres Symbol „Neues Spiel“ statt des Spieltags, lösche es und lege den Link neu ab.',
    steps: [
      'iPhone: Link in Safari öffnen, auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.',
      'Android: Link in Chrome öffnen, Menü, dann „Zum Startbildschirm hinzufügen“.',
    ],
    keywords: 'home bildschirm startbildschirm speichern lesezeichen saison nur auf diesem handy',
    sources: ['006 US3', '025 US1', '025 US5', '026 US1'],
    parents: true,
    related: ['eltern-dashboard', 'eltern-teilen'],
  },
  {
    id: 'eltern-teilen',
    topic: 'live',
    title: 'Wie teile ich den Spieltag mit Familie und Freunden?',
    answer:
      'Tippe oben im Kopf auf „Teilen“ und wähle zum Beispiel WhatsApp. Der Link für Eltern gilt die ganze Saison und zeigt nur Spielstände und Torschützen mit Vornamen. Gib ihn nur an Menschen weiter, die die Kinder kennen.',
    keywords: 'teilen weiterleiten oma opa großeltern familie freunde link schicken',
    sources: ['010 US2', '026 US1'],
    parents: true,
    related: ['eltern-dashboard', 'datenschutz'],
  },
  {
    id: 'keine-verbindung',
    topic: 'live',
    title: 'Was bedeutet „Keine Verbindung“?',
    answer:
      'Dein Handy hat gerade kein Netz. Du siehst den letzten bekannten Stand. Sobald das Netz zurück ist, aktualisiert sich die Seite von selbst; du musst nichts tun. „Keine Verbindung“ steht dann als Zeile unter dem Kopf; solange das Netz fehlt, zeigen die Tafeln keine eigene Warnung. Mit Verbindung gibt es keine solche Zeile.',
    keywords: 'keine verbindung netz offline alt stand aktualisieren automatisch',
    sources: ['006 US3', '020 US4', '026 US1'],
    parents: true,
    related: ['eltern-dashboard', 'keine-meldung'],
  },
  {
    id: 'tor-hinweis',
    topic: 'live',
    title: 'Merke ich, wenn ein Tor fällt?',
    answer:
      'Ja, solange die Seite offen ist: Im Tab steht kurz „Tor! …“ mit dem Stand, ein Screenreader sagt das Tor an, und Android-Handys vibrieren kurz (das iPhone nicht). Oben im Kopf steht „Ton aus“ oder „Ton an“: Ein Tipp darauf schaltet um und spielt den Signalton zur Probe. Zeigt er nach dem Neuladen „Ton aus“, tippe irgendwo auf die Seite, dann steht dort wieder „Ton an“. Alle Hinweise gelten für die gewählte Mannschaft. Ist die Seite zu oder verdeckt (anderer Tab, Handy gesperrt), gibt es keine Benachrichtigung.',
    keywords:
      'tor ton an aus vibrieren benachrichtigung push hinweis tab titel ton bei toren schalter probeton voiceover screenreader pfiff lautsprecher',
    sources: ['020 US3', '022 US4', '026 US4', '026 US6'],
    parents: true,
    related: ['eltern-dashboard', 'eltern-filter', 'keine-meldung'],
  },
  {
    id: 'keine-meldung',
    topic: 'live',
    title: 'Was bedeutet „keine Meldung vom Spielfeld“?',
    answer:
      'In der Zeile „Paul tickert“ auf der Tafel zeigt „vor 2 Min aktualisiert“, wie frisch der Stand ist. Steht dort „Seit 7 Min keine Meldung vom Spielfeld“, hat das Handy am Spielfeld nichts gesendet (Funkloch, leerer Akku, App zu). Die Minute läuft weiter, der Stand kann aber veraltet sein. In der Halbzeit und nach dem Spiel gibt es keine Warnung. Hat dein Handy selbst kein Netz („Keine Verbindung“), steht sie nicht dort, sondern unter dem Kopf.',
    keywords: 'keine meldung spielfeld veraltet aktualisiert funkloch akku alt stand warnung minuten frisch',
    sources: ['020 US4', '026 US1'],
    parents: true,
    related: ['keine-verbindung', 'eltern-dashboard'],
  },
  {
    id: 'selbst-trainieren',
    topic: 'live',
    title: 'Ich trainiere selbst. Wo finde ich den Torticker?',
    answer:
      'Tippe auf „Torticker öffnen“. Auf dem Startbildschirm findest du „Neues Spiel“ oder „Link einfügen“ für einen Trainer-Link (mit eigener Mannschaft unter „Eltern live zuschauen lassen“). Für den Spielfeldrand legst du den Torticker von dort auf den Home-Bildschirm.',
    keywords: 'trainer selbst trainieren torticker öffnen app startbildschirm neues spiel eltern coach',
    sources: ['020 US5'],
    parents: true,
    open: { label: 'Torticker', path: '/' },
    related: ['eltern-home'],
  },

  // Einstellungen und Sicherung
  {
    id: 'darstellung',
    topic: 'einstellungen',
    title: 'Wie stelle ich hell oder dunkel ein?',
    answer:
      'In den Einstellungen wählst du unter „Darstellung“ zwischen „Wie iPhone“, „Hell“ und „Dunkel“. In der Sonne ist „Hell“ am besten lesbar. Im dunklen Theme liegen die Abschnitte als dunkelgraue Karten auf fast schwarzem Grund.',
    keywords: 'dunkel hell dark mode sonne lesbar darstellung nachtmodus',
    sources: ['001 FR-018', '011 US2'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['kein-pfiff'],
  },
  {
    id: 'signalton',
    topic: 'einstellungen',
    title: 'Wie wähle ich den Signalton?',
    answer:
      'In den Einstellungen wählst du unter „Signalton“ zwischen Pfiff, Glocke und Gong; beim Antippen hörst du ihn sofort. Der Pfiff ist am lautesten, der Gong passt gut in die Halle. Der Ton kommt bei Spielzeitende und zu jeder vollen Nachspielminute. „Ton testen“ beim Anlegen des Spiels spielt ihn ebenfalls.',
    keywords: 'signalton ton pfiff glocke gong klang pfeife halle ändern',
    sources: ['008 US1'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['kein-pfiff', 'nachspielzeit'],
  },
  {
    id: 'sichern',
    topic: 'einstellungen',
    title: 'Wie sichere ich meine Spiele?',
    answer:
      'In den Einstellungen tippst du auf „Sichern“. Die App erstellt eine Datei mit allen Spielen und dem Kader, die du zum Beispiel in iCloud Drive ablegst.',
    keywords: 'backup sichern sicherung datei icloud export',
    sources: ['001 FR-024'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['wiederherstellen', 'daten-weg'],
  },
  {
    id: 'wiederherstellen',
    topic: 'einstellungen',
    title: 'Wie übertrage ich meine Spiele auf ein neues Handy?',
    answer:
      'Sichere auf dem alten Handy mit „Sichern“. Auf dem neuen Handy tippst du in den Einstellungen auf „Wiederherstellen“ und wählst die Datei. Spiele, die schon da sind, werden nicht doppelt angelegt.',
    keywords: 'neues handy übertragen wiederherstellen import backup umzug',
    sources: ['001 FR-024'],
    open: { label: 'Einstellungen', path: '/einstellungen' },
    related: ['sichern'],
  },

  // Probleme lösen
  {
    id: 'kein-pfiff',
    topic: 'probleme',
    title: 'Warum höre ich keinen Pfiff?',
    answer:
      'Eine Web-App kann nur Ton abspielen, solange sie im Vordergrund ist und der Bildschirm an ist. Lass den Torticker während des Spiels offen. Der Signalton kommt auch bei eingeschaltetem Lautlos-Schalter; die Lautstärke regelst du mit den Lautstärketasten. Steht oben „Ton aus · tippen“, tippe einmal irgendwo auf den Spielbildschirm. Mit „Ton testen“ beim Anlegen des Spiels prüfst du den Ton vorher.',
    keywords: 'pfiff ton signal pfeife leise lautlos lautstärke laut hören',
    sources: ['001 FR-036', '001 FR-039'],
    related: ['signalton', 'bildschirm', 'nachspielzeit'],
  },
  {
    id: 'bildschirm',
    topic: 'probleme',
    title: 'Geht der Bildschirm während des Spiels aus?',
    answer:
      'Nein, solange die Uhr läuft und die App im Vordergrund ist, bleibt der Bildschirm an. Die Uhr läuft auch richtig weiter, wenn das Handy kurz gesperrt war.',
    keywords: 'bildschirm aus sperre gesperrt auto-sperre wach',
    sources: ['001 FR-013'],
    related: ['kein-pfiff'],
  },
  {
    id: 'daten-weg',
    topic: 'probleme',
    title: 'Warum sind meine Spiele weg?',
    answer:
      'Safari löscht Daten von Webseiten, die eine Weile nicht geöffnet wurden. Das passiert nicht, wenn du den Torticker vom Home-Bildschirm startest. Hast du eine Sicherung, holst du die Spiele mit „Wiederherstellen“ zurück. Ist das Handy nicht mehr live gekoppelt, tippst du den Trainer-Link einfach noch einmal an.',
    keywords: 'weg verschwunden verloren gelöscht leer daten spiele kopplung',
    sources: ['001 FR-023', '012 US1'],
    related: ['installieren', 'wiederherstellen'],
  },

  // Datenschutz
  {
    id: 'datenschutz',
    topic: 'datenschutz',
    title: 'Welche Daten verlassen mein Handy?',
    answer:
      'Keine, solange du nichts teilst. Daten gehen nur weg, wenn du selbst teilst oder sicherst oder ein Live-Spieltag läuft. Dann gehen Mannschaften, Spielplan und Spielstände verschlüsselt an einen eigenen Dienst des Vereins bei Cloudflare (Gratis-Plan, ohne Konto). Er kann nichts davon lesen, hebt je Mannschaft die letzten 10 Spiele auf und löscht alles nach einem Jahr ohne Meldung oder beim Neu-Ausstellen der Links. Kader, Karten und Lesezeichen bleiben auf dem Handy, außer Trainer teilen Kader: Die lesen Trainer und Eltern, die tickern. Der Vorname des Tickers geht verschlüsselt mit.',
    keywords:
      'datenschutz daten privat verschlüsselt server tracking cloudflare dienst speichern löschen kader trainer',
    sources: ['006 US2', '007 FR-N05', '007 FR-N12', '016 FR-B05', '024 FR-E22', '024 FR-E23'],
    parents: true,
    related: ['eltern-teilen'],
  },
  {
    id: 'namen',
    topic: 'datenschutz',
    title: 'Welche Namen darf ich eintragen?',
    answer:
      'Im Kinder- und Jugendfußball bitte nur Vornamen, Kürzel oder Rückennummern, zum Beispiel „Max“ oder „Nr. 7“. Gibt es einen Vornamen doppelt, kürzt die App den Nachnamen ab.',
    keywords: 'namen nachname kinder vorname datenschutz',
    sources: ['001 US5'],
    related: ['datenschutz', 'kader'],
  },
];
