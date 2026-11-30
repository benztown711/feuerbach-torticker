import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { dayKey, stateOf, type BoardEntry } from '../../../domain/live-board';
import { allowedTeams, tickerWho } from '../../../domain/live-parent';
import type { SoonRow } from '../../../domain/spieltag';
import { tafelOf } from '../../../domain/tafel';
import type { PlanEntry, ViewerLink } from '../../../domain/types';
import {
  canTick,
  isTrainerDevice,
  ownLiveIds,
  saveTickerName,
  takeOver,
  tickerName,
} from '../../../platform/parent-ticker';
import type { ReceiverState } from '../../../platform/live-receiver';
import { TakeoverSheet } from '../../components/ticker-sheets';
import type { SpielmenueItem } from '../../components/spielmenue';
import { navigate } from '../../router';
import { useTickerStart } from './use-ticker-start';

/**
 * Spec 024 US1 bis US3, Spec 026 US2, US3: Ticker-Wege der Eltern im Spieltag (Spec 026 R-W1). Der frühere Bildschirm
 * "Spiele verfolgen" der Trainer ist mit Spec 028 US3 entfallen (Trainer: `trainer-spieltag.tsx`). Spec 027: Der Ticker-Knopf öffnet
 * die Spielseite, gestartet wird über das Tickern-Blatt (`use-ticker-start.tsx`); "Wie heißt du?" und die
 * Bestätigung entfallen (FR-T06, FR-T07).
 */

export type View = Pick<ViewerLink, 'topic' | 'viewKey' | 'orgPub' | 'title'>;

/** Rückfrage vor dem Übernehmen (025 FR-F35, Zeile 2 bzw. Spec 024 US4-S5). */
interface Takeover {
  entry: BoardEntry;
  /** Name des bisherigen Tickers ("Paul", "Trainer Jonas"); null = "Ein anderes Handy" (025 FR-F35). */
  who: string | null;
  /** "1:0, 12'". */
  state: string;
  staleMinutes: number | null;
}

/** `ask`: ohne gemerkten Namen fragt die Rückfrage ihn mit ab (027 US6-S3). */
type TickerSheet = { kind: 'takeover'; name: string; ask: boolean } & Takeover;

const tickerOfSnap = (e: BoardEntry) =>
  e.snap.by !== undefined || e.snap.tr === 1 ? { name: e.snap.by ?? null, trainer: e.snap.tr === 1 } : null;

export function useTicker(view: View, state: ReceiverState, serverNow: number, parentPath?: string) {
  const board = state.board;
  const [own, setOwn] = useState<string[]>([]);
  const [trainer, setTrainer] = useState(true);
  const [me, setMe] = useState('');
  const [sheet, setSheet] = useState<TickerSheet | null>(null);
  const [error, setError] = useState('');
  /** Gegen Doppeltipps: ein Anlegen bzw. Übernehmen zur Zeit. */
  const working = useRef(false);
  const once = (task: () => Promise<void>): void => {
    if (working.current) return;
    working.current = true;
    void task().finally(() => {
      working.current = false;
    });
  };
  useEffect(() => {
    let alive = true;
    void Promise.all([ownLiveIds(), isTrainerDevice(), tickerName()])
      .then(([ids, t, name]) => {
        if (!alive) return;
        setOwn(ids);
        setTrainer(t);
        setMe(name);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [board]);
  const parent = !!parentPath && !trainer;
  const go = (id: string): void => navigate(`${parentPath}/spiel/${id}`);
  const fail = (e: unknown): void => {
    setSheet(null);
    setError(e instanceof Error ? e.message : 'Das hat nicht geklappt.');
  };
  const takeOverNow = (entry: BoardEntry, name = me): void =>
    once(() =>
      (name === me ? Promise.resolve(me) : saveTickerName(name))
        .then((n) => {
          setMe(n);
          return takeOver(view, board, entry, state.skew);
        })
        .then(go, fail),
    );
  // Spec 027 US2, US5: Tickern-Blatt (nur Eltern-Handys, FR-T42).
  const start = useTickerStart({ view, state, parentPath: parentPath ?? '' });

  /* ---------- Eltern-Spieltag (Spec 026) ---------- */

  /** Spiel gehört diesem Handy, oder es trägt den eigenen Namen, ist hier aber verloren (FR-E14). */
  const ownGame = (e: BoardEntry): 'own' | 'lost' | null => {
    if (own.includes(e.snap.gameId)) return 'own';
    const t = tickerOfSnap(e);
    return me && t?.name === me && !t.trainer ? 'lost' : null;
  };

  /** Rückfrage vor dem Übernehmen (025 FR-F35 Zeile 2) mit Stand und Minute wie auf der Spielseite. */
  const askTakeover = (e: BoardEntry, info?: { state: string; staleMinutes: number | null }): void => {
    let game = info;
    if (!game) {
      const t = tafelOf(e.snap, { at: e.at, serverNow, own: false });
      const silent = serverNow - e.at;
      game = {
        state: `${t.score ?? '0:0'}, ${stateOf(e, serverNow, dayKey(serverNow)).phase}`,
        staleMinutes: silent >= 5 * 60_000 ? Math.floor(silent / 60_000) : null,
      };
    }
    setError('');
    setSheet({
      kind: 'takeover',
      entry: e,
      who: tickerWho(tickerOfSnap(e)),
      state: game.state,
      staleMinutes: game.staleMinutes,
      name: me,
      ask: !me,
    });
  };

  /** US1-S11, FR-W23: "Weiter tickern" als Fuß der Tafel des eigenen laufenden Spiels. */
  const resume = (e: BoardEntry): (() => void) | null => {
    if (!parent || !canTick(board, e.snap.team)) return null;
    const mine = ownGame(e);
    if (mine === 'own') return () => go(e.snap.gameId);
    // Spec 027 US4-S8 (Entscheidung zu #122): Nur am Vornamen erkannt, kann es auch das Spiel eines anderen Handys
    // mit gleichem Vornamen sein. Darum die Rückfrage aus 025 FR-F35 Zeile 2, kein stilles Übernehmen.
    return mine === 'lost' ? () => askTakeover(e) : null;
  };

  /**
   * FR-W21, F15: "Ich tickere dieses Spiel" unter einer "Gleich"-Zeile (Mannschaft erlaubt, Verbindung). Spec 027
   * FR-T06: Er öffnet die Spielseite des Planspiels, dort steht der Hauptknopf (US1-S3).
   */
  const tick = (row: SoonRow, open: (team: string, id: string) => void): (() => void) | null => {
    const planId = row.planId;
    if (!parent || !row.tickable || !planId || state.relay !== 'live' || !canTick(board, row.team)) return null;
    return () => open(row.team, planId);
  };

  /** Spec 027 US1-S4: "Ich tickere dieses Spiel" auf der Spielseite öffnet das Blatt. */
  const startPlan = (plan: PlanEntry): void => {
    setError('');
    start.open({ kind: 'plan', plan });
  };

  /**
   * FR-W34, F16: Spielmenü "…" der Spielseite eines laufenden Spiels, das ein anderes Handy sendet; nur für Eltern
   * mit Recht für die Mannschaft. Der Eintrag heißt auch nach 5 Minuten Stille "Spiel übernehmen".
   */
  const menu = (
    e: BoardEntry,
    game: { running: boolean; state: string; staleMinutes: number | null },
  ): SpielmenueItem[] => {
    // Spec 027 US6-S4: ohne Netz kein Menü (Übernehmen braucht den Dienst).
    if (!parent || !game.running || state.relay !== 'live' || !canTick(board, e.snap.team) || ownGame(e)) return [];
    return [{ label: 'Spiel übernehmen', testId: 'spielmenue-uebernehmen', onSelect: () => askTakeover(e, game) }];
  };

  const teams = allowedTeams(board.config).filter((t) => canTick(board, t));
  const errorText = error && (
    <p class="hint" role="status" data-testid="dash-ticker-error">
      {error}
    </p>
  );

  /**
   * US3-S9 bis S11, FR-W22: fester Platz "Spiel nicht dabei? Selbst tickern". Spec 027 FR-T14: "Neues Spiel" ohne
   * Namensfrage, das Blatt folgt nach "Weiter zum Anpfiff".
   */
  const selfTick =
    parent && teams.length > 0 ? (
      <div class="selbst-tickern">
        <button
          type="button"
          class="selbst-tickern__btn"
          data-testid="selbst-tickern"
          onClick={() => {
            setError('');
            navigate(`${parentPath}/neu`);
          }}
        >
          <span class="selbst-tickern__title">Spiel nicht dabei? Selbst tickern</span>
          <span class="selbst-tickern__sub">z. B. Turnierspiel, das nicht im Spielplan steht</span>
        </button>
        {errorText}
      </div>
    ) : null;

  const close = (): void => setSheet(null);
  let node: ComponentChildren = null;
  if (sheet?.kind === 'takeover') {
    const { entry, who, state: score, staleMinutes, name, ask } = sheet;
    node = (
      <TakeoverSheet
        who={who}
        state={score}
        staleMinutes={staleMinutes}
        me={name}
        team={entry.snap.team}
        askName={ask ? (n) => setSheet({ ...sheet, name: n }) : undefined}
        onNo={close}
        onYes={() => takeOverNow(entry, name)}
      />
    );
  }
  if (start.node) node = start.node;
  return {
    own,
    resume,
    tick,
    startPlan,
    menu,
    selfTick,
    errorText,
    trainer,
    sheet: node,
  };
}
