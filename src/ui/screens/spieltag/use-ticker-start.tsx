import { useEffect, useRef, useState } from 'preact/hooks';
import { foreignStart, startSheetCase } from '../../../domain/free-game';
import { runningElsewhere, type BoardEntry } from '../../../domain/live-board';
import { parentAllowed, tickerLine } from '../../../domain/live-parent';
import { spielRef } from '../../../domain/spieltag';
import type { PlanEntry, ViewerLink } from '../../../domain/types';
import { viewerPlayers } from '../../../domain/viewer-squad';
import { deleteGames } from '../../../platform/db';
import type { ReceiverState } from '../../../platform/live-receiver';
import { startLiveSender, stopLiveSender } from '../../../platform/live-sender';
import {
  canTick,
  ownLiveIds,
  saveTickerName,
  startGame,
  startPlanned,
  tickerName,
  type NewInput,
} from '../../../platform/parent-ticker';
import { TickerStartSheet } from '../../components/ticker-start-sheet';
import { navigate } from '../../router';

/**
 * Spec 027 US2, US5 (research.md R-T5, R-T10): Ablauf des Tickern-Blatts für Eltern. Name erst mit "Los geht’s"
 * speichern (FR-T09), ein Start zur Zeit (FR-T38), nach dem Anlegen kurz auf den Dienst warten und einen fast
 * gleichzeitigen fremden Start erkennen (FR-T39), dann den Spielbildschirm mit Ersetzen des Verlaufs öffnen.
 * Nachgeladen (Spieltag bzw. "Neues Spiel"), nie im Einstieg.
 */

type View = Pick<ViewerLink, 'topic' | 'viewKey' | 'orgPub'>;

/** Planspiel von der Spielseite (US1) oder Formular aus "Neues Spiel" (US2-S11, "Selbst tickern"). */
export type StartTarget = { kind: 'plan'; plan: PlanEntry } | { kind: 'self'; input: NewInput; late: boolean };

/** R-T5: höchstens so lange nach dem Anlegen auf den Dienst warten. */
export const START_SETTLE_MS = 3000;
/** Ist der eigene Stand schon zurück, genügt diese Zeit, damit ein fast gleichzeitiger fremder Stand ankommt. */
const START_SEEN_MS = 1500;
const POLL_MS = 250;

/**
 * R-T5: Verlierer eines Doppelstarts. Planspiel (gleiche Kennung wie der Gewinner): nur hier löschen, ohne Sender kein
 * Grabstein (er würde die Tafel des anderen Handys löschen). "Selbst tickern" (eigene Kennung): löschen mit Grabstein,
 * damit keine zweite Tafel stehen bleibt. Danach läuft der Sender für andere Spiele weiter.
 */
export async function discardStarted(id: string, shared: boolean): Promise<void> {
  if (!shared) return deleteGames([id]);
  stopLiveSender();
  await deleteGames([id]);
  await startLiveSender();
}

const fail = (e: unknown): string => (e instanceof Error ? e.message : 'Das hat nicht geklappt.');

export function useTickerStart(o: {
  view: View | null;
  state: ReceiverState | null;
  /** Link für Eltern (`/live/<Daten>`). */
  parentPath: string;
}) {
  const [target, setTarget] = useState<StartTarget | null>(null);
  const [saved, setSaved] = useState('');
  const [name, setName] = useState('');
  const [squad, setSquad] = useState(0);
  const [own, setOwn] = useState<string[]>([]);
  const [starting, setStarting] = useState(false);
  const [lost, setLost] = useState<BoardEntry | null>(null);
  /** Spec 024 US3-S3: "Trotzdem neues Spiel" (weiteres Spiel derselben Mannschaft, Turniertag). */
  const [force, setForce] = useState(false);
  const [error, setError] = useState('');
  const working = useRef(false);
  /** Hook noch eingehängt (Wartefenster läuft nach dem Verlassen nicht weiter, holt nicht zurück ins Spiel). */
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  const stateRef = useRef(o.state);
  stateRef.current = o.state;
  useEffect(() => {
    void tickerName()
      .then(setSaved)
      .catch(() => undefined);
  }, []);
  /** Adresse beim Öffnen; das Blatt gehört zu ihr. */
  const openHash = useRef('');
  /**
   * US2-S5: Die Zurück-Geste schließt das Blatt wie "Abbrechen" (nicht während des Starts). Der Beobachter steht ab dem
   * Einhängen, nicht erst nach dem Öffnen: eine sehr schnelle Zurück-Geste direkt nach dem Öffnen ließ das Blatt sonst
   * über dem Spieltag stehen (Effekte laufen erst nach dem Zeichnen).
   */
  useEffect(() => {
    const off = (): void => {
      if (!working.current) setTarget(null);
    };
    window.addEventListener('hashchange', off);
    return () => window.removeEventListener('hashchange', off);
  }, []);
  const moved = (): boolean => window.location.hash !== openHash.current;

  /** Eigene Spiele und gemerkten Namen vor dem Öffnen lesen: sonst gälte das eigene Spiel kurz als fremd. */
  const open = (t: StartTarget): void => {
    openHash.current = window.location.hash;
    void Promise.all([ownLiveIds(), tickerName()])
      .catch((): [string[], string] => [[], saved])
      .then(([ids, me]) => {
        // Während des Lesens verlassen (Zurück-Geste): nicht mehr öffnen.
        if (!alive.current || moved()) return;
        const board = stateRef.current?.board;
        const team = t.kind === 'plan' ? t.plan.team : t.input.team;
        setSquad(board ? viewerPlayers(board.squads, team).length : 0);
        setOwn(ids);
        setSaved(me);
        setName(me);
        setLost(null);
        setForce(false);
        setError('');
        setStarting(false);
        setTarget(t);
      });
  };
  const close = (): void => setTarget(null);

  const state = o.state;
  const board = state?.board ?? null;
  const serverNow = Date.now() + (state?.skew ?? 0);
  const team = target ? (target.kind === 'plan' ? target.plan.team : target.input.team) : '';

  /** R-T5: am Ende des Wartefensters (bzw. wenn der eigene Stand zurück ist) nach einem fremden Start fragen. */
  const settle = (t: StartTarget, id: string, me: string, startedAt: number): Promise<BoardEntry | null> =>
    new Promise((resolve) => {
      const t0 = Date.now();
      const step = (): void => {
        if (!alive.current) return resolve(null);
        const s = stateRef.current;
        const passed = Date.now() - t0;
        const seen = !!s?.board.games.some((e) => e.snap.team === team && e.snap.gameId === id);
        if (s && (passed >= START_SETTLE_MS || (seen && passed >= START_SEEN_MS))) {
          const now = Date.now() + s.skew;
          resolve(
            foreignStart({
              board: s.board,
              team,
              gameId: id,
              me,
              startedAt,
              serverNow: now,
              anyGame: t.kind === 'self',
              ownIds: own,
            }),
          );
          return;
        }
        setTimeout(step, POLL_MS);
      };
      step();
    });

  const go = (): void => {
    const t = target;
    const s = stateRef.current;
    if (working.current || !t || !s || !o.view) return;
    const view = o.view;
    working.current = true;
    setStarting(true);
    setError('');
    void (async () => {
      try {
        const me = await saveTickerName(name);
        setSaved(me);
        const startedAt = Date.now() + s.skew;
        const id =
          t.kind === 'plan' ? await startPlanned(view, s.board, t.plan) : await startGame(view, s.board, t.input);
        const rival = force ? null : await settle(t, id, me, startedAt);
        if (!alive.current) return;
        if (rival) {
          await discardStarted(id, t.kind === 'plan');
          setLost(rival);
          setStarting(false);
        } else {
          // R-T10: Ersetzen, damit die Zurück-Geste aus dem Spiel zum Spieltag führt (nicht zurück ins Blatt).
          navigate(`${o.parentPath}/spiel/${id}${t.kind === 'self' && t.late ? '/einstieg' : ''}`, true);
        }
      } catch (e) {
        setError(fail(e));
        setStarting(false);
      } finally {
        working.current = false;
      }
    })();
  };

  let node = null;
  if (target && board && (working.current || !moved())) {
    let gone = false;
    let busy = lost;
    if (!busy && target.kind === 'plan') {
      const p = board.plan.find((e) => e.team === team && e.id === target.plan.id);
      const ref = spielRef(board, team, target.plan.id, serverNow);
      if (!p || p.deleted || p.cancelled) gone = true;
      else if (ref?.kind === 'game') {
        if (ref.state.group === 'finished') gone = true;
        else if (!own.includes(ref.entry.snap.gameId)) busy = ref.entry;
      }
    } else if (!busy && !force && target.kind === 'self') busy = runningElsewhere(board, team, own, serverNow);
    const kase = startSheetCase({
      starting,
      gone,
      allowed: parentAllowed(board.config, team),
      busy: busy !== null,
      online: state?.relay === 'live' && canTick(board, team),
    });
    const opponent = target.kind === 'plan' ? target.plan.opponent : target.input.opponent.trim();
    node = (
      <TickerStartSheet
        title={`${team} gegen ${opponent} tickern`}
        team={team}
        kase={kase}
        name={name}
        saved={saved}
        squad={squad}
        busy={
          busy && tickerLine({ name: busy.snap.by ?? null, trainer: busy.snap.tr === 1 }, { own: false, ended: false })
        }
        error={error}
        onName={setName}
        onGo={() => go()}
        onCancel={close}
        onWatch={() => (target.kind === 'self' ? navigate(o.parentPath) : close())}
        onNew={target.kind === 'self' && !lost ? () => setForce(true) : undefined}
      />
    );
  }
  return { open, node, saved };
}
