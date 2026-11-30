import { formatClockTime } from '../../domain/live-board';
import type { StartGame } from '../../domain/start-board';
import type { TafelTicker } from '../../domain/tafel';
import type { StartView } from '../../platform/live-watch';
import type { LiveSpieltag } from '../../domain/types';
import '../../styles/start-head.css';
import { navigate } from '../router';
import { EyeIcon } from './eye-icon';
import { NoSignal, Tafel, type TafelLine } from './tafel';
import { useStartWatch } from './use-start-watch';

/**
 * Spec 028 US1 (FR-C01 bis FR-C12): Kopfbereich des Starts eines gekoppelten Trainer-Handys. Zeigt bei laufenden Spielen
 * anderer Handys die Tafel (ein Spiel) bzw. die Sammeltafel (ab zwei) mit "Zuschauen" bzw. "Zum Spieltag"; sonst bleibt
 * das Wappen stehen, das `start.tsx` unverändert darunter zeigt. Nachgeladen (Hauptbundle, R-B1).
 *
 * Feste Höhe (FR-C02, R-S1): Der Behälter `.start__head` ist ein Grid mit einer Zelle. Hier liegen zwei unsichtbare
 * Platzhalter mit dem längsten Beispielinhalt in derselben Zelle; die Zelle ist so hoch wie das höchste Kind und wächst
 * von selbst mit Schrift, Breite und Umbruch. Wappen, Tafel und Sammeltafel stehen in jeder Lage gleich hoch.
 */

const noop = (): void => undefined;

/** Längstes Beispiel der einzelnen Tafel: lange Namen, zweistelliger Stand, zweizeilige Warnzeile. */
const GHOST_TICKER: TafelTicker = { before: 'Trainer ', tag: 'Jonas', after: ' tickert' };

function GhostTafel() {
  return (
    <Tafel
      ghost
      compact
      home={{ name: 'Feuerbach E1 Mädchen', color: 'rot' }}
      away={{ name: 'FV Zuffenhausen II', color: 'schwarz' }}
      score="10:9"
      mark={{ kind: 'live' }}
      phase="2. Halbzeit · 14'"
      line={{ kind: 'ticker', ticker: GHOST_TICKER, fresh: { kind: 'silent', minutes: 35 } }}
      foot={{ kind: 'secondary', label: 'Zuschauen', icon: <EyeIcon class="tafel__foot-icon" />, onClick: noop }}
    />
  );
}

/** Zeile der Sammeltafel; `id` ist die Spiel-Kennung (Schlüssel), `text` "<Heim> <Stand> <Gast> · <Minute>". */
interface SammelRow {
  id: string;
  text: string;
}

/** Längstes Beispiel der Sammeltafel: zwei lange Zeilen. */
const GHOST_ROWS: SammelRow[] = [
  { id: 'a', text: "Feuerbach E1 Mädchen 10:9 FV Zuffenhausen II · 14'" },
  { id: 'b', text: "Feuerbach E2 Mädchen 10:9 TSV Musterstadt II · 14'" },
];

/** `view.liveAt` ist `null`, wenn noch nie eine Verbindung bestand; dann steht nur "Keine Verbindung". */
const offlineText = (liveAt: number | null): string =>
  liveAt === null ? 'Keine Verbindung' : `Keine Verbindung · Stand von ${formatClockTime(liveAt)} Uhr`;

/** Sammeltafel (FR-C05): Marke "Live", "<n> Spiele laufen", höchstens zwei Zeilen, "Zum Spieltag". */
function Sammeltafel({
  count,
  rows,
  note,
  ghost = false,
}: {
  count: number;
  rows: SammelRow[];
  note: string | null;
  ghost?: boolean;
}) {
  const id = (testId: string): string | undefined => (ghost ? undefined : testId);
  return (
    <section
      class="tafel tafel--compact tafel--sammel"
      aria-label={ghost ? undefined : 'Läuft gerade'}
      data-testid={id('start-sammeltafel')}
    >
      <div class="tafel__body">
        <div class="tafel__head">
          <span class="tafel__mark tafel__mark--live">
            <span class="tafel__dot" aria-hidden="true" />
            Live
          </span>
          <span class="tafel__phase sammel__count" data-testid={id('start-sammel-kopf')}>
            {count} Spiele laufen
          </span>
        </div>
        {note && !ghost ? (
          <p class="tafel__line tafel__line--alert" data-testid="tafel-zeile">
            <NoSignal />
            <span>{note}</span>
          </p>
        ) : (
          <ul class="sammel__rows" data-testid={id('start-sammel-zeilen')}>
            {(ghost ? GHOST_ROWS : rows).map((r) => (
              <li key={r.id}>{r.text}</li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        class="tafel__foot tafel__foot--secondary tafel__foot--icon"
        data-testid={id('start-zum-spieltag')}
        tabIndex={ghost ? -1 : undefined}
        onClick={() => navigate('/live-spieltag/dashboard')}
      >
        <EyeIcon class="tafel__foot-icon" />
        Zum Spieltag
      </button>
    </section>
  );
}

function SingleTafel({ game, view }: { game: StartGame; view: StartView }) {
  const t = game.tafel;
  const s = game.entry.snap;
  // FR-C04, FR-C09: Offline trägt die Tafel selbst die Zeile, ohne Alter und ohne Warnung, an Stelle der Namenszeile.
  const line: TafelLine = view.offline
    ? { kind: 'note', text: offlineText(view.liveAt), alert: true, icon: 'no-signal' }
    : { kind: 'ticker', ticker: t.ticker, fresh: t.freshness };
  return (
    <Tafel
      compact
      label="Läuft gerade"
      home={t.home}
      away={t.away}
      score={t.score}
      mark={t.mark}
      phase={t.phase}
      line={line}
      foot={{
        kind: 'secondary',
        label: 'Zuschauen',
        icon: <EyeIcon class="tafel__foot-icon" />,
        ariaLabel: `Zuschauen: ${s.own} gegen ${s.opp}`,
        testId: 'start-zuschauen',
        onClick: () =>
          navigate(`/live-spieltag/tore/${encodeURIComponent(t.team)}/${encodeURIComponent(t.gameId)}/start`),
      }}
      team={t.team}
      gameId={t.gameId}
    />
  );
}

/** Platzhalter: nur das Maß der Höhe, nie sichtbar, nie bedienbar (FR-C12). */
function Ghosts() {
  return (
    <div class="start__ghost" aria-hidden="true" inert>
      <GhostTafel />
      <Sammeltafel ghost count={3} rows={[]} note={null} />
    </div>
  );
}

export function StartHead({ live }: { live: LiveSpieltag }) {
  const { watch, localIds } = useStartWatch(live);
  const view = watch && localIds ? watch.view(localIds) : null;
  const board = view?.board ?? { kind: 'none' as const };
  return (
    <>
      {view && board.kind === 'single' && (
        <div class="start__tafel">
          <SingleTafel game={board.game} view={view} />
        </div>
      )}
      {view && board.kind === 'group' && (
        <div class="start__tafel">
          <Sammeltafel
            count={board.count}
            rows={board.rows.map((text, i) => ({ id: board.games[i]?.tafel.gameId ?? text, text }))}
            note={view.offline ? offlineText(view.liveAt) : null}
          />
        </div>
      )}
      <Ghosts />
    </>
  );
}
