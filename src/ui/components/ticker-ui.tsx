import { useEffect, useState } from 'preact/hooks';
import { LOCAL_ACTION, LOCAL_BAND, LOCAL_TAG, type TickerRank, type TickerView } from '../../domain/ticker-status';
import { bandText } from '../../domain/ticker-view';
import type { Game, Settings } from '../../domain/types';
import { navigate } from '../router';
import { PhoneIcon, StateIcon, type StateIconName } from './event-icons';

/** Spec 025 PR 2: das Statusmodell kommt mit der Oberfläche, nicht im Hauptbundle (research.md R-09). */
export { tickerView } from '../../domain/ticker-view';

/**
 * Spec 025 US1: Oberfläche für lokale Spiele, nachgeladen (Bundle-Budget, research.md R-09). Der Spielbildschirm lädt
 * das Modul beim Öffnen vorab; es liegt im Precache des Service Workers.
 */

/** Spec 025 US5: Blatt "Eltern-Link einfügen", erst bei Bedarf nachgeladen (Bundle-Budget). */
const loadLinkSheet = () => import('./eltern-link-sheet');

/**
 * FR-F02: Band direkt unter der Kopfzeile für ein lokales Spiel. Nicht schließbar, ohne Frage, in jedem Zustand bis zum
 * Schlusspfiff. FR-F03: Knopf neben dem Text (bei großer Schrift darunter über die volle Breite), ohne Trainer-Kopplung
 * "Eltern-Link einfügen", auf gekoppelten Trainer-Handys "Live-Link für Eltern".
 */
export function LocalBand({ trainer, onTap }: { trainer: boolean; onTap: () => void }) {
  // Das Blatt liegt bereit, bevor jemand tippt (auch offline aus dem Precache).
  useEffect(() => {
    if (!trainer) void loadLinkSheet().catch(() => undefined);
  }, [trainer]);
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
      <button
        type="button"
        class="btn btn--secondary btn--tall local-band__action"
        data-testid="local-band-action"
        onClick={onTap}
      >
        {trainer ? LOCAL_ACTION.share : LOCAL_ACTION.paste}
      </button>
    </div>
  );
}

type LinkSheetModule = Awaited<ReturnType<typeof loadLinkSheet>>;

/**
 * Spec 025 US5: Blatt "Eltern-Link einfügen" am Spielbildschirm. "Nur auf diesem Handy lassen" speichert das Spiel
 * bewusst lokal (FR-F14); "Live schalten" und "Zuschauen" öffnen die Eltern-Fassung bzw. den Spieltag.
 */
export function LinkSheet({
  game,
  settings,
  onSave,
  onClose,
}: {
  game: Game;
  settings: Settings;
  onSave: (g: Game) => void;
  onClose: () => void;
}) {
  const [m, setM] = useState<LinkSheetModule | null>(null);
  useEffect(() => void loadLinkSheet().then(setM, () => undefined), []);
  if (!m) return null;
  return (
    <m.ElternLinkSheet
      game={game}
      settings={settings}
      onClose={onClose}
      onLocalOnly={() => {
        onClose();
        onSave({ ...game, localOnly: true });
      }}
      onOpen={(path) => {
        onClose();
        navigate(path);
      }}
      onLive={(saved, path) => {
        onClose();
        // Auch auf derselben Route (Spieltag schon bekannt) zeigt der Bildschirm den gespeicherten Stand.
        onSave(saved);
        navigate(path);
      }}
    />
  );
}

const RANK_ICON: Record<TickerRank, StateIconName | 'phone'> = {
  1: 'phone',
  2: 'warn',
  3: 'off',
  4: 'warn',
  5: 'wait',
  6: 'send',
  7: 'check',
};

/**
 * Spec 025 US2 (FR-F19, FR-F38): Statuszeile unter der Kopfzeile, Symbol und zwei Zeilen; Rang 1 bis 4 rot-hell.
 * Zeile 1 (Stufe und Stand) ist die Live-Region: je Stufe und Stand höchstens eine Ansage; "verworfen" (Rang 2) sofort.
 * Nennt nur den Ticker-Namen, nie Kindernamen (FR-F39).
 */
export function StatusLine({ view }: { view: TickerView }) {
  const rank = view.rank ?? 7;
  const icon = RANK_ICON[rank];
  return (
    <div
      class={view.tone === 'alert' ? 'ticker-status ticker-status--alert' : 'ticker-status'}
      data-testid="ticker-status"
      data-rank={rank}
    >
      <span class="ticker-status__icon">
        {icon === 'phone' ? <PhoneIcon size={18} /> : <StateIcon name={icon} size={18} />}
      </span>
      <p class="ticker-status__text">
        <span aria-live={view.announce} aria-atomic="true" data-testid="ticker-status-live">
          <strong data-testid="ticker-status-line1">{view.line1}</strong>
        </span>
        {/* FR-F27: bei geringer Höhe einzeilig; der Zusatz ersetzt dann Zeile 2 (per CSS, Zeile 2 bleibt im Baum). */}
        {view.short !== '' && (
          <span class="ticker-status__short" data-testid="ticker-status-short">
            {' '}
            {view.short}
          </span>
        )}
        <span class="ticker-status__line2" data-testid="ticker-status-line2">
          {view.line2}
        </span>
      </p>
    </div>
  );
}

/**
 * Spec 025 FR-F30: Band "Eltern-Tickern für E1 ist aus …" mit "Zum Spieltag" (eigene Zeile, volle Breite) über den
 * Tor-Flächen. Wartende Tore meldet allein die Statuszeile (FR-F27). Steht im Meldeplatz, blockiert nie die Tor-Flächen.
 */
export function TickerBand({ view, onSpieltag }: { view: TickerView; onSpieltag: () => void }) {
  const text = bandText(view);
  if (!text) return null;
  return (
    <div class="band band--warn" data-testid="ticker-band" data-band={view.band} role="status">
      <StateIcon name="warn" size={20} />
      <p class="ticker-band__text">
        <strong>{text.lead}</strong>
        {text.rest}
      </p>
      <button type="button" class="band__btn" data-testid="ticker-band-spieltag" onClick={onSpieltag}>
        Zum Spieltag
      </button>
    </div>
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
