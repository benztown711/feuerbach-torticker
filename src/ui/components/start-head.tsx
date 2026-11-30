import { formatClockTime } from '../../domain/live-board';
import type { StartGame } from '../../domain/start-board';
import type { StartView } from '../../platform/live-watch';
import type { LiveSpieltag } from '../../domain/types';
import { navigate } from '../router';
import { EyeIcon } from './eye-icon';
import { NoSignal, Tafel, type TafelLine } from './tafel';
import { useStartWatch } from './use-start-watch';

/**
 * Spec 028 US1 (FR-C01 bis FR-C12): Kopfbereich des Starts eines gekoppelten Trainer-Handys. Zeigt bei laufenden Spielen
 * anderer Handys die Tafel (ein Spiel) bzw. die Sammeltafel (ab zwei) mit "Zuschauen" bzw. "Zum Spieltag"; sonst bleibt
 * das Wappen stehen, das `start.tsx` unverändert darunter zeigt. Nachgeladen (Hauptbundle, R-B1).
 *
 * Feste Höhe (FR-C02, R-S1): Der Behälter `.start__head` ist ein Grid mit einer Zelle. Dort liegen zwei unsichtbare
 * Platzhalter (`start-ghosts.tsx`, im Hauptbundle, schon vor dem Nachladen dieser Komponente) mit dem längsten Beispielinhalt in derselben Zelle; die Zelle ist so hoch wie das höchste Kind und wächst
 * von selbst mit Schrift, Breite und Umbruch. Wappen, Tafel und Sammeltafel stehen in jeder Lage gleich hoch.
 */

/** `view.liveAt` ist `null`, wenn noch nie eine Verbindung bestand; dann steht nur "Keine Verbindung". */
const offlineText = (liveAt: number | null): string =>
  liveAt === null ? 'Keine Verbindung' : `Keine Verbindung · Stand von ${formatClockTime(liveAt)} Uhr`;

/** Zeile der Sammeltafel; `id` ist die Spiel-Kennung (Schlüssel), `text` "<Heim> <Stand> <Gast> · <Minute>". */
interface SammelRow {
  id: string;
  text: string;
}

/** Sammeltafel (FR-C05): Marke "Live", "<n> Spiele laufen", höchstens zwei Zeilen, "Zum Spieltag". */
function Sammeltafel({ count, rows, note }: { count: number; rows: SammelRow[]; note: string | null }) {
  return (
    <section class="tafel tafel--compact tafel--sammel" aria-label="Läuft gerade" data-testid="start-sammeltafel">
      <div class="tafel__body">
        <div class="tafel__head">
          <span class="tafel__mark tafel__mark--live">
            <span class="tafel__dot" aria-hidden="true" />
            Live
          </span>
          <span class="tafel__phase sammel__count" data-testid="start-sammel-kopf">
            {count} Spiele laufen
          </span>
        </div>
        {note ? (
          <p class="tafel__line tafel__line--alert" data-testid="tafel-zeile">
            <NoSignal />
            <span>{note}</span>
          </p>
        ) : (
          <ul class="sammel__rows" data-testid="start-sammel-zeilen">
            {rows.map((r) => (
              <li key={r.id}>{r.text}</li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        class="tafel__foot tafel__foot--secondary tafel__foot--icon"
        data-testid="start-zum-spieltag"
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
    </>
  );
}
