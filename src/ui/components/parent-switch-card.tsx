import { useEffect, useState } from 'preact/hooks';
import { getColor } from '../../domain/jersey-colors';
import { copyFor, kaderStatus } from '../../domain/kader-status';
import { configOf } from '../../domain/live-spieltag';
import { shortTeamName } from '../../domain/team-name';
import type { LiveSpieltag } from '../../domain/types';
import { onLiveSettings, onSquadsChanged } from '../../platform/live-events';
import type { KaderLocal } from '../../platform/squad-sync';

/**
 * Spec 028 US5 (FR-C43 bis FR-C52, research.md R-S4): Karte "Eltern dürfen tickern" auf "Live für Eltern". Je
 * Mannschaft eine ganze Zeile als Schalter (Spec 024 FR-E18) mit dem Kader-Status darunter; bei nicht geteiltem Kader
 * ein eigener Knopf "Kader verteilen". Der Status kommt aus dem Echo des Dienstes (`copyView`), "verteilt" steht nie
 * ohne Kopie beim Dienst.
 */

type SquadSync = typeof import('../../platform/squad-sync');

/** Kader und erwartete Kopie je Mannschaft; neu geladen, wenn sich Konfiguration, Kader oder Einstellungen ändern. */
function useKaderLocal(live: LiveSpieltag): KaderLocal[] | null {
  const [list, setList] = useState<KaderLocal[] | null>(null);
  const config = live.config.d;
  useEffect(() => {
    let alive = true;
    // Ein älterer Ladevorgang darf einen neueren nicht überschreiben: nur das Ergebnis der letzten Anfrage zählt.
    let latest = 0;
    const load = (): void => {
      const mine = ++latest;
      void import('../../platform/squad-sync')
        .then((m) => m.kaderLocal())
        .then((l) => alive && mine === latest && setList(l))
        .catch(() => undefined);
    };
    load();
    const offSquads = onSquadsChanged(load);
    const offSettings = onLiveSettings(load);
    return () => {
      alive = false;
      offSquads();
      offSettings();
    };
  }, [live.topic, config]);
  return list;
}

/** Die Kopien beim Dienst und die Verbindung; meldet jede Änderung, auch ein neu aufgebauter Empfänger. */
function useCopies(): SquadSync | null {
  const [sync, setSync] = useState<SquadSync | null>(null);
  const [, setTick] = useState(0);
  useEffect(() => {
    let off: (() => void) | undefined;
    let alive = true;
    void import('../../platform/squad-sync')
      .then((m) => {
        if (!alive) return;
        setSync(m);
        off = m.onCopies(() => setTick((n) => n + 1));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      off?.();
    };
  }, []);
  // "vor 2 Min" läuft ohne Neuladen weiter.
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 15_000);
    return () => clearInterval(id);
  }, []);
  return sync;
}

export function ParentSwitchCard({
  live,
  onParent,
  onDistribute,
}: {
  live: LiveSpieltag;
  onParent: (key: string, on: boolean) => void;
  /** "Kader verteilen": öffnet "Kader mit den Trainern teilen?" mit dem Kader dieser Mannschaft vorangekreuzt. */
  onDistribute: (squadId: string) => void;
}) {
  const off = configOf(live.config)?.x ?? [];
  const locals = useKaderLocal(live);
  const sync = useCopies();
  const view = sync?.copyView() ?? null;
  return (
    <section class="field card parent" data-testid="live-parent-card">
      <span class="t-label card__title">ELTERN DÜRFEN TICKERN</span>
      <ul class="live__rows parent__rows">
        {live.teams.map((t) => {
          const on = !off.includes(t.key);
          const local = locals?.find((l) => l.key === t.key);
          const copy = copyFor(view?.copies ?? [], t.key, local?.expected ?? null);
          const status =
            local && sync
              ? kaderStatus({
                  team: t.key,
                  on,
                  copy,
                  expected: local.expected,
                  local: local.local,
                  relay: view?.relay ?? 'connecting',
                  now: Date.now(),
                })
              : null;
          return (
            <li key={t.key} class="parent__row" data-testid={`live-parent-row-${t.key}`}>
              {/* Review C 024: die ganze Zeile schaltet, nicht nur der Schalter (nichts verschachtelt, 028 FR-C56). */}
              <button
                type="button"
                class="parent__switch"
                role="switch"
                aria-checked={on}
                aria-labelledby={`parent-name-${t.key}`}
                aria-describedby={status ? `parent-status-${t.key}` : undefined}
                data-testid={`parent-allow-${t.key}`}
                onClick={() => onParent(t.key, !on)}
              >
                <span class="team__mark" style={{ background: getColor(t.homeColor)?.value }} aria-hidden="true" />
                <span class="parent__text">
                  <strong id={`parent-name-${t.key}`}>{shortTeamName(t.name)}</strong>
                  {status && (
                    <span class="parent__status" id={`parent-status-${t.key}`} data-testid={`parent-status-${t.key}`}>
                      {status.text}
                    </span>
                  )}
                </span>
                <span class="switch" aria-hidden="true" />
              </button>
              {status?.action === 'share' && local?.squadId && (
                <button
                  type="button"
                  class="btn btn--secondary parent__share"
                  data-testid={`parent-share-${t.key}`}
                  onClick={() => onDistribute(local.squadId!)}
                >
                  Kader verteilen
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div class="parent__help" data-testid="parent-help">
        <p class="field__help">Aus: Tore von Eltern erscheinen nicht. Tickernde Eltern sehen dann einen Hinweis.</p>
        <p class="field__help">An: Ticker sehen den Kader der Mannschaft (nur Vornamen und Rückennummern).</p>
      </div>
    </section>
  );
}
