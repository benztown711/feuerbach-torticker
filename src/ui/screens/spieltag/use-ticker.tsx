import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { BoardCard, BoardEntry } from '../../../domain/live-board';
import { allowedTeams, tickerLine, tickerWho, type TickerLine } from '../../../domain/live-parent';
import type { SoonRow } from '../../../domain/spieltag';
import type { PlanEntry, ViewerLink } from '../../../domain/types';
import {
  busyWith,
  canTick,
  isTrainerDevice,
  ownLiveIds,
  saveTickerName,
  startPlanned,
  takeOver,
  tickerName,
  trainerTakeOver,
} from '../../../platform/parent-ticker';
import { getSettings } from '../../../platform/db';
import type { ReceiverState } from '../../../platform/live-receiver';
import { BusySheet, ConfirmSheet, NameSheet, TakeoverSheet } from '../../components/ticker-sheets';
import type { SpielmenueItem } from '../../components/spielmenue';
import { navigate } from '../../router';

/**
 * Spec 024 US1 bis US3, Spec 026 US2, US3: Ticker-Wege der Eltern (und "Spiel übernehmen" der Trainer auf dem
 * Bildschirm "Spiele verfolgen", Spec 024 US4-S5). Aus `live-dashboard.tsx` gezogen (Spec 026 R-W1), damit der
 * Eltern-Spieltag und der eingefrorene Trainer-Bildschirm dieselben Abläufe nutzen.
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

type TickerSheet =
  | { kind: 'name'; then: (name: string) => void }
  | { kind: 'confirm'; entry: PlanEntry; name: string }
  | ({ kind: 'takeover'; name: string } & Takeover)
  | { kind: 'busy'; entry: BoardEntry };

const tickerOfSnap = (e: BoardEntry) =>
  e.snap.by !== undefined || e.snap.tr === 1 ? { name: e.snap.by ?? null, trainer: e.snap.tr === 1 } : null;

export function useTicker(view: View, state: ReceiverState, serverNow: number, parentPath?: string) {
  const board = state.board;
  const [own, setOwn] = useState<string[]>([]);
  const [trainer, setTrainer] = useState(true);
  const [me, setMe] = useState('');
  /** Spec 025 FR-F34: "Trainer Jonas" bzw. "Trainer" als Name dieses Trainer-Handys. */
  const [trainerMe, setTrainerMe] = useState('Trainer');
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
    void Promise.all([ownLiveIds(), isTrainerDevice(), tickerName(), getSettings()])
      .then(([ids, t, name, s]) => {
        if (!alive) return;
        setOwn(ids);
        setTrainer(t);
        setMe(name);
        setTrainerMe(tickerWho({ name: s.trainerName || null, trainer: true }) ?? 'Trainer');
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [board]);
  const parent = !!parentPath && !trainer;
  // Spec 024 US4-S5: Trainer-Handy holt ein Spiel auf "Live für Eltern" zurück.
  const trainerApp = !parentPath && trainer;
  const go = (id: string): void => navigate(`${parentPath}/spiel/${id}`);
  const fail = (e: unknown): void => {
    setSheet(null);
    setError(e instanceof Error ? e.message : 'Das hat nicht geklappt.');
  };
  const needName = (then: (name: string) => void): void => {
    setError('');
    if (me) then(me);
    else setSheet({ kind: 'name', then });
  };
  const takeOverNow = (entry: BoardEntry): void => once(() => takeOver(view, board, entry, state.skew).then(go, fail));

  /* ---------- Bildschirm "Spiele verfolgen" der Trainer (Spec 024, unverändert) ---------- */

  const entryOf = (c: BoardCard): BoardEntry | undefined =>
    board.games.find((e) => e.snap.team === c.key && e.snap.gameId === c.gameId);
  const isOwn = (c: BoardCard): boolean => c.group !== 'planned' && own.includes(c.gameId);
  const running = (c: BoardCard): boolean => c.group === 'running' || c.group === 'created';
  /** FR-E14: eigener Name, aber hier kein Spiel (z. B. WhatsApp-Browser geschlossen): ohne Rückfrage weiter. */
  const mineLost = (c: BoardCard): boolean =>
    !!me && !isOwn(c) && c.ticker?.name === me && !c.ticker.trainer && running(c);

  const line = (c: BoardCard): TickerLine | null =>
    c.group === 'planned'
      ? null
      : tickerLine(c.ticker ?? { name: null, trainer: false }, {
          own: isOwn(c),
          ended: c.group === 'finished',
        });

  const action = (c: BoardCard): ComponentChildren => {
    if (!parent || !canTick(board, c.key)) return null;
    if (c.group === 'planned' && c.today && c.planId) {
      const entry = board.plan.find((e) => e.id === c.planId);
      if (!entry) return null;
      return (
        <button
          type="button"
          class="btn btn--secondary btn--tall dash-tick"
          data-testid={`dash-tick-${c.key}`}
          onClick={() => needName((name) => setSheet({ kind: 'confirm', entry, name }))}
        >
          Ich tickere dieses Spiel
        </button>
      );
    }
    if ((isOwn(c) || mineLost(c)) && running(c)) {
      const entry = entryOf(c);
      return (
        <button
          type="button"
          class="btn btn--primary btn--tall dash-tick"
          data-testid={`dash-resume-${c.key}`}
          onClick={() => (isOwn(c) ? go(c.gameId) : entry && takeOverNow(entry))}
        >
          Weiter tickern
        </button>
      );
    }
    return null;
  };

  const takeover = (c: BoardCard): ComponentChildren => {
    const allowed = trainerApp ? board.config?.teams.includes(c.key) === true : parent && canTick(board, c.key);
    if (!allowed || isOwn(c) || mineLost(c) || !running(c)) return null;
    const entry = entryOf(c);
    if (!entry) return null;
    const stale = c.staleMinutes !== null && c.staleMinutes >= 5;
    const ask = (name: string): void =>
      setSheet({
        kind: 'takeover',
        entry,
        who: tickerWho(c.ticker),
        state: `${c.score}, ${c.phase}`,
        staleMinutes: stale ? c.staleMinutes : null,
        name,
      });
    return (
      <button
        type="button"
        class="btn btn--secondary btn--tall dash-takeover"
        data-testid={`dash-takeover-${c.key}`}
        onClick={() => (trainerApp ? ask(trainerMe) : needName(ask))}
      >
        {stale ? 'Weiter tickern' : 'Spiel übernehmen'}
      </button>
    );
  };

  /* ---------- Eltern-Spieltag (Spec 026) ---------- */

  /** Spiel gehört diesem Handy, oder es trägt den eigenen Namen, ist hier aber verloren (FR-E14). */
  const ownGame = (e: BoardEntry): 'own' | 'lost' | null => {
    if (own.includes(e.snap.gameId)) return 'own';
    const t = tickerOfSnap(e);
    return me && t?.name === me && !t.trainer ? 'lost' : null;
  };

  /** US1-S11, FR-W23: "Weiter tickern" als Fuß der Tafel des eigenen laufenden Spiels. */
  const resume = (e: BoardEntry): (() => void) | null => {
    if (!parent || !canTick(board, e.snap.team)) return null;
    const mine = ownGame(e);
    if (mine === 'own') return () => go(e.snap.gameId);
    return mine === 'lost' ? () => takeOverNow(e) : null;
  };

  /** FR-W21, F15: "Ich tickere dieses Spiel" unter einer "Gleich"-Zeile (Mannschaft erlaubt, Verbindung). */
  const tick = (row: SoonRow): (() => void) | null => {
    if (!parent || !row.tickable || !row.planId || state.relay !== 'live' || !canTick(board, row.team)) return null;
    const entry = board.plan.find((e) => e.id === row.planId && e.team === row.team);
    if (!entry) return null;
    return () => needName((name) => setSheet({ kind: 'confirm', entry, name }));
  };

  /**
   * FR-W34, F16: Spielmenü "…" der Spielseite eines laufenden Spiels, das ein anderes Handy sendet; nur für Eltern
   * mit Recht für die Mannschaft. Der Eintrag heißt auch nach 5 Minuten Stille "Spiel übernehmen".
   */
  const menu = (
    e: BoardEntry,
    game: { running: boolean; state: string; staleMinutes: number | null },
  ): SpielmenueItem[] => {
    if (!parent || !game.running || !canTick(board, e.snap.team) || ownGame(e)) return [];
    const ask = (name: string): void =>
      setSheet({
        kind: 'takeover',
        entry: e,
        who: tickerWho(tickerOfSnap(e)),
        state: game.state,
        staleMinutes: game.staleMinutes,
        name,
      });
    return [{ label: 'Spiel übernehmen', testId: 'spielmenue-uebernehmen', onSelect: () => needName(ask) }];
  };

  const teams = allowedTeams(board.config).filter((t) => canTick(board, t));
  const errorText = error && (
    <p class="hint" role="status" data-testid="dash-ticker-error">
      {error}
    </p>
  );
  /** Bildschirm "Spiele verfolgen": Fehler beim Übernehmen der Trainer (Spec 024 US4-S5). */
  const missing = trainerApp && error ? errorText : null;

  /** US3-S9 bis S11, FR-W22: fester Platz "Spiel nicht dabei? Selbst tickern" (Ablauf Spec 024 US3). */
  const selfTick =
    parent && teams.length > 0 ? (
      <div class="selbst-tickern">
        <button
          type="button"
          class="selbst-tickern__btn"
          data-testid="selbst-tickern"
          onClick={() => needName(() => navigate(`${parentPath}/neu`))}
        >
          <span class="selbst-tickern__title">Spiel nicht dabei? Selbst tickern</span>
          <span class="selbst-tickern__sub">z. B. Turnierspiel, das nicht im Spielplan steht</span>
        </button>
        {errorText}
      </div>
    ) : null;

  const close = (): void => setSheet(null);
  let node: ComponentChildren = null;
  if (sheet?.kind === 'name')
    node = (
      <NameSheet
        initial={me}
        onCancel={close}
        onDone={(name) =>
          void saveTickerName(name).then((n) => {
            setMe(n);
            setSheet(null);
            sheet.then(n);
          }, fail)
        }
      />
    );
  if (sheet?.kind === 'confirm') {
    const { entry, name } = sheet;
    node = (
      <ConfirmSheet
        team={entry.team}
        opponent={entry.opponent}
        name={name}
        onCancel={close}
        onRename={() => setSheet({ kind: 'name', then: (n) => setSheet({ kind: 'confirm', entry, name: n }) })}
        onGo={() =>
          once(() =>
            busyWith(board, entry.team, serverNow).then((busy) =>
              busy ? setSheet({ kind: 'busy', entry: busy }) : startPlanned(view, board, entry).then(go, fail),
            ),
          )
        }
      />
    );
  }
  if (sheet?.kind === 'takeover') {
    const { entry, who, state: score, staleMinutes, name } = sheet;
    node = (
      <TakeoverSheet
        who={who}
        state={score}
        staleMinutes={staleMinutes}
        me={name}
        team={entry.snap.team}
        onNo={close}
        onYes={() =>
          trainerApp
            ? once(() => trainerTakeOver(entry, state.skew).then((id) => navigate(`/spiel/${id}`), fail))
            : takeOverNow(entry)
        }
      />
    );
  }
  if (sheet?.kind === 'busy') {
    const { entry } = sheet;
    const s = entry.snap;
    node = (
      <BusySheet
        line={tickerLine({ name: s.by ?? null, trainer: s.tr === 1 }, { own: false, ended: false })}
        onWatch={close}
        onTake={() => needName(() => takeOverNow(entry))}
      />
    );
  }
  return { own, line, action, takeover, missing, resume, tick, menu, selfTick, errorText, sheet: node };
}
