import { LOCAL_BAND, LOCAL_HELP, LOCAL_TAG } from '../../domain/ticker-status';
import { PhoneIcon } from './event-icons';

/**
 * Spec 025 US1: Oberfläche für lokale Spiele, nachgeladen (Bundle-Budget, research.md R-09). Der Spielbildschirm lädt
 * das Modul beim Öffnen vorab; es liegt im Precache des Service Workers.
 */

/**
 * FR-F02: Band direkt unter der Kopfzeile für ein lokales Spiel. Nicht schließbar, ohne Frage, in jedem Zustand bis zum
 * Schlusspfiff. Der Knopf ("Eltern-Link einfügen" bzw. "Live-Link für Eltern") folgt mit US5 (FR-F03).
 */
export function LocalBand() {
  return (
    <div class="local-band" data-testid="local-band">
      <p class="local-band__text">
        <span class="local-band__icon">
          <PhoneIcon size={20} />
        </span>
        <span>
          <strong>{LOCAL_BAND.lead}</strong>
          {LOCAL_BAND.rest}
        </span>
      </p>
      <LocalHelp />
    </div>
  );
}

/** Eigene Zeile im Band, volle Breite; ab US5 steht an dieser Stelle der Knopf "Eltern-Link einfügen" (FR-F03). */
export function LocalHelp() {
  return (
    <a class="btn btn--secondary btn--tall local-band__action" href={LOCAL_HELP.href} data-testid="local-band-help">
      {LOCAL_HELP.label}
    </a>
  );
}

/** FR-F06: kleine Kennzeichnung bei bewusst lokalem Spiel ("Nicht live senden"), ohne Knopf und ohne Rand. */
export function LocalTag() {
  return (
    <p class="local-tag" data-testid="local-tag">
      <PhoneIcon size={14} />
      {LOCAL_TAG}
    </p>
  );
}
