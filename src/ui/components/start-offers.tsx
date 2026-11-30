import { useEffect, useState } from 'preact/hooks';
import type { BoardEntry } from '../../domain/live-board';
import type { LiveSpieltag, Team } from '../../domain/types';
import { normalizeName } from '../../domain/validation';
import { getPlayers, getSettings, putGame } from '../../platform/db';
import { markParentGameDone } from '../../platform/parent-ticker';
import { useStartWatch } from './use-start-watch';

/**
 * Spec 024 US5: Karte "VON ELTERN GETICKERT" auf dem Startbildschirm. Spec 028 FR-C07: "<Mannschaft> übernehmen"
 * (Spec 018 US2) ist hier entfallen; der Weg ist "Zuschauen", "…", "Spiel übernehmen" (Spielseite). Nachgeladen
 * (R-L7); hört über den gemeinsamen Empfang des Starts mit, solange der Startbildschirm sichtbar ist (Spec 018 FR-006).
 */
export function StartOffers({ live, teams = [] }: { live: LiveSpieltag; teams?: Team[] }) {
  const { watch, localIds, allIds, addGame } = useStartWatch(live);

  /** Spec 024 US5: beantwortete Übernahme-Fragen. */
  const [done, setDone] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    void getSettings().then((s) => setDone(s.parentGamesDone ?? []));
  }, []);

  // Erst wenn die eigenen Spiele geladen sind: sonst bote die Karte ein Spiel an, das schon hier liegt.
  if (!watch || !localIds) return null;

  // Spec 024 US5: Eltern-Spiele der eigenen Mannschaften ("Meine Mannschaften") zum Übernehmen in die Historie.
  const mine = new Set(teams.map((t) => normalizeName(t.name)));
  const parentGames = watch
    .parentGames(allIds, done)
    .filter((e) => mine.has(normalizeName(live.teams.find((t) => t.key === e.snap.team)?.name ?? '')));
  const answer = async (e: BoardEntry, take: boolean): Promise<void> => {
    const id = `${e.snap.team}/${e.snap.gameId}`;
    if (take) {
      const team = live.teams.find((t) => t.key === e.snap.team);
      const game = watch.toHistory(e, team?.name ?? e.snap.own, await getPlayers(), () =>
        globalThis.crypto.randomUUID(),
      );
      await putGame(game);
      addGame(game.id);
      setMsg('In deine Spiele übernommen.');
    }
    setDone(await markParentGameDone(id));
  };

  return (
    <>
      {parentGames.map((e) => {
        const s = e.snap;
        const own = s.goals.filter((g) => g.side === 'own').length;
        const opp = s.goals.filter((g) => g.side === 'opp').length;
        return (
          <section key={s.gameId} class="card start__parent" data-testid={`start-parent-${s.team}`}>
            <span class="t-label card__title">VON ELTERN GETICKERT</span>
            <p class="start__parent-text">
              <span class="ticker-tag">{s.by ?? 'Eltern'}</span> {s.by ? 'hat' : 'haben'} {s.team} gegen {s.opp}{' '}
              getickert: {own}:{opp}. In deine Spiele übernehmen?
            </p>
            <div class="start__parent-row">
              <button
                type="button"
                class="btn btn--secondary"
                data-testid="start-parent-yes"
                onClick={() => void answer(e, true)}
              >
                Übernehmen
              </button>
              <button
                type="button"
                class="btn btn--quiet"
                data-testid="start-parent-no"
                onClick={() => void answer(e, false)}
              >
                Nein danke
              </button>
            </div>
          </section>
        );
      })}
      {msg && (
        <p class="hint" role="status" data-testid="start-parent-msg">
          {msg}
        </p>
      )}
    </>
  );
}
