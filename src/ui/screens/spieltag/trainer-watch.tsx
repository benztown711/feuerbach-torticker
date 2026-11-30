import { useEffect, useMemo, useState } from 'preact/hooks';
import { teamShortLabel } from '../../../domain/history';
import { boardView, emptyBoard, goalLines, type Board, type BoardEntry } from '../../../domain/live-board';
import { tickerOf, tickerWho } from '../../../domain/live-parent';
import { sendsFor } from '../../../domain/live-spieltag';
import { spielRef } from '../../../domain/spieltag';
import { tafelOf } from '../../../domain/tafel';
import { startSentence, watchDescription } from '../../../domain/takeover-text';
import type { LiveSpieltag, ViewerLink } from '../../../domain/types';
import { parseWatchSub } from '../../../domain/watch-route';
import { watchShareText } from '../../../domain/watch-share';
import { getSettings, listGames } from '../../../platform/db';
import { newReceiver, type ReceiverState } from '../../../platform/live-receiver';
import { receiverFor } from '../../../platform/live-watch';
import { trainerTakeOver } from '../../../platform/parent-ticker';
import { shareText } from '../../../platform/share';
import { useDialogFocus } from '../../components/dialog-focus';
import type { SpielmenueItem } from '../../components/spielmenue';
import { Tagged } from '../../components/tagged';
import { useGoalFlash, useNow } from '../../hooks';
import { navigate } from '../../router';
import { useGoalAlert } from '../../use-goal-alert';
import { Spielseite, type SpielTicker, type WatchMode } from './spielseite';
import '../../../styles/spieltag.css';

/**
 * Spec 028 US2 (FR-C13 bis FR-C27): Spielseite "Zuschauen" eines Trainer-Handys. Die Spielseite aus Spec 026 mit dem
 * Spielmenü "…": "Stand als Text teilen" und "Spiel übernehmen" (nur mit Netz, nur für Mannschaften, für die dieses
 * Handy senden darf). Die Zugangsdaten kommen aus `Settings.live`; ein Empfang, solange die Seite offen ist.
 * Nachgeladen (Hauptbundle, R-B1).
 */

const OFFLINE_TAKEOVER = 'Keine Verbindung. Übernehmen geht erst wieder mit Verbindung.';
const SHARE_FAILED = 'Teilen nicht möglich.';
const ENDED_TAKEOVER = 'Das Spiel ist beendet. Übernehmen geht nicht mehr.';

interface Ask {
  team: string;
  gameId: string;
}

/** "Feuerbach E2 2:1 TSV Musterstadt · 14'" (wie die Zeilen der Sammeltafel). */
function lineOf(entry: BoardEntry, serverNow: number): string {
  const card = boardView({ ...emptyBoard(), games: [entry] }, serverNow).cards[0];
  return card ? `${card.home.name} ${card.score} ${card.away.name} · ${card.phase}` : entry.snap.opp;
}

const entryOf = (board: Board, ask: Ask): BoardEntry | undefined =>
  board.games.find((e) => e.snap.team === ask.team && e.snap.gameId === ask.gameId);

/** Rückfrage nach Spec 025 FR-F35, Zeile 1; sie folgt dem Stand (beendet, anderes Handy, Netz). */
function TakeoverAsk({
  entry,
  state,
  serverNow,
  busy,
  onYes,
  onNo,
}: {
  entry: BoardEntry;
  state: ReceiverState;
  serverNow: number;
  busy: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const dialog = useDialogFocus();
  const s = entry.snap;
  const ended = tafelOf(s, { at: entry.at, serverNow, own: false }).ended;
  const offline = state.relay !== 'live';
  return (
    <div class="overlay overlay--bottom">
      <div class="overlay__backdrop" onClick={onNo} />
      <div
        class="sheet"
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="watch-take-title"
        aria-describedby="watch-take-text"
        data-testid="watch-take-dialog"
      >
        <h2 id="watch-take-title" class="sheet__title">
          {teamShortLabel(s.own)} {s.venue === 'home' ? 'gegen' : 'bei'} {s.opp} übernehmen?
        </h2>
        <p id="watch-take-text" class="sheet__text" data-testid="watch-take-text">
          {ended ? (
            ENDED_TAKEOVER
          ) : (
            <>
              <strong>{lineOf(entry, serverNow)}</strong>. Ab dann sendet nur noch dieses Handy.{' '}
              <Tagged parts={startSentence(tickerWho(tickerOf(s)))} />
              {offline && ` ${OFFLINE_TAKEOVER}`}
            </>
          )}
        </p>
        <button
          type="button"
          class="btn btn--primary btn--tall"
          data-testid="watch-take-yes"
          disabled={busy || ended || offline}
          onClick={onYes}
        >
          Spiel übernehmen
        </button>
        <button type="button" class="btn btn--quiet btn--tall" data-testid="watch-take-cancel" onClick={onNo}>
          Abbrechen
        </button>
      </div>
    </div>
  );
}

function Watch({
  live,
  me,
  team,
  id,
  from,
}: {
  live: LiveSpieltag;
  me: string;
  team: string;
  id: string;
  from: 'start' | 'spieltag';
}) {
  const receiver = useMemo(() => receiverFor(live), [live.topic, live.orgPub]);
  const [state, setState] = useState<ReceiverState>(() => receiver.get());
  useEffect(() => {
    setState(receiver.get());
    const off = receiver.onChange(() => setState(receiver.get()));
    receiver.start();
    return () => {
      off();
      receiver.stop();
    };
  }, [receiver]);
  const now = useNow(1000);
  const serverNow = now + state.skew;

  // Spiele, die dieses Handy selbst sendet ("Du tickerst"); abgegebene zählen nicht (US2-S14). `null`: noch nicht
  // geladen, dann ist weder das Menü noch der Satz zu sehen (ein eigenes Spiel dürfte nicht "übernehmbar" erscheinen).
  const [own, setOwn] = useState<string[] | null>(null);
  useEffect(() => {
    let alive = true;
    void listGames().then((gs) => alive && setOwn(gs.filter((g) => !g.liveHandedOver).map((g) => g.id)));
    return () => {
      alive = false;
    };
  }, [state.board]);

  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // US2-S18: Hervorhebung, Tab-Titel und Ansage wie im Spieltag, ohne Vibration und Ton (Spec 020 FR-E27).
  const ref = state.board.config?.retired ? null : spielRef(state.board, team, id, serverNow);
  const current = ref?.kind === 'game' ? ref.entry : null;
  const alerts = current
    ? [{ gameId: current.snap.gameId, goals: goalLines(current.snap), updatedAt: current.at }]
    : [];
  const flash = useGoalFlash(alerts, now, serverNow);
  const announcement = useGoalAlert(alerts, serverNow, { feedback: false, sound: false, ready: state.loaded });

  const share = async (e: BoardEntry): Promise<void> => {
    const cred = live.teams.find((t) => t.key === e.snap.team);
    try {
      const r = await shareText(
        watchShareText(e, { ownTeam: cred?.name ?? e.snap.own, skew: state.skew, now: Date.now() }),
      );
      setMsg(r === 'copied' ? 'Text in die Zwischenablage kopiert.' : r === 'failed' ? SHARE_FAILED : '');
    } catch {
      setMsg(SHARE_FAILED);
    }
  };

  const takeover = async (e: BoardEntry): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      navigate(`/spiel/${await trainerTakeOver(e, state.skew)}`, true);
    } catch {
      setBusy(false);
      setAsk(null);
      setMsg('Das hat nicht geklappt.');
    }
  };

  const ticker: SpielTicker = {
    own: own ?? [],
    resume: () => null,
    errorText: msg && (
      <p class="hint" role="status" data-testid="watch-msg">
        {msg}
      </p>
    ),
    menu: (e, game) => {
      // US2-S12: beendet, kein Menü; das eigene laufende Spiel hat hier nichts zu teilen oder zu übernehmen.
      if (own === null || game.ended || own.includes(e.snap.gameId)) return [];
      const items: SpielmenueItem[] = [
        {
          label: 'Stand als Text teilen',
          detail: 'Zwischenstand für WhatsApp',
          testId: 'spielmenue-teilen',
          onSelect: () => void share(e),
        },
      ];
      // FR-C17: nur wer für die Mannschaft senden darf (Spec 018 FR-004, Spec 024 FR-E10).
      const cred = live.teams.find((t) => t.key === e.snap.team);
      if (cred && sendsFor(live, cred)) {
        const connected = state.relay === 'live';
        items.push({
          label: 'Spiel übernehmen',
          detail: connected ? (
            <Tagged parts={watchDescription(tickerWho(tickerOf(e.snap)), me, game.staleMinutes)} />
          ) : (
            OFFLINE_TAKEOVER
          ),
          testId: 'spielmenue-uebernehmen',
          disabled: !connected,
          onSelect: () => setAsk({ team: e.snap.team, gameId: e.snap.gameId }),
        });
      }
      return items;
    },
  };

  const watch: WatchMode = {
    back: from === 'spieltag' ? 'Spieltag' : 'Start',
    menuTitle: (e) => `${teamShortLabel(e.snap.own)} ${e.snap.venue === 'home' ? 'gegen' : 'bei'} ${e.snap.opp}`,
    // Das eigene Spiel hat kein "Du schaust zu".
    hint: (takeable) =>
      own === null || own.includes(id) ? '' : takeable ? 'Du schaust zu. Eingreifen nur über „…“.' : 'Du schaust zu.',
  };

  // FR-C14, US2-S2: dorthin zurück, woher die Seite geöffnet wurde (ersetzt die Seite im Verlauf, damit die
  // Zurück-Taste nicht auf dieselbe Spielseite zurückführt).
  const back = (): void => navigate(from === 'spieltag' ? '/live-spieltag/dashboard' : '/', true);

  const asked = ask ? entryOf(state.board, ask) : undefined;
  return (
    <>
      <Spielseite
        key={`${team}/${id}`}
        team={team}
        id={id}
        state={state}
        serverNow={serverNow}
        flash={flash}
        ticker={ticker}
        onBack={back}
        watch={watch}
      />
      {asked && (
        <TakeoverAsk
          entry={asked}
          state={state}
          serverNow={serverNow}
          busy={busy}
          onYes={() => void takeover(asked)}
          onNo={() => setAsk(null)}
        />
      )}
      {/* FR-C24: außerhalb von `main`, damit die Ansage auch bei offenem Blatt gelesen wird. */}
      <div class="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="dash-goal-announce">
        {announcement}
      </div>
    </>
  );
}

/**
 * Spec 028 US3-S8, Festlegung 10: Handy mit nur gemerktem Link für Eltern (nicht gekoppelt). "Alle Tore" im Spieltag der
 * App öffnet die Eltern-Spielseite aus Spec 026 ohne "…" ("‹ Spieltag", "Tore kommen von selbst.").
 */
function ViewOnly({ view, team, id }: { view: ViewerLink; team: string; id: string }) {
  const receiver = useMemo(() => newReceiver(view, {}), [view.topic, view.viewKey, view.orgPub]);
  const [state, setState] = useState<ReceiverState>(() => receiver.get());
  useEffect(() => {
    setState(receiver.get());
    const off = receiver.onChange(() => setState(receiver.get()));
    receiver.start();
    return () => {
      off();
      receiver.stop();
    };
  }, [receiver]);
  const now = useNow(1000);
  const serverNow = now + state.skew;
  const ref = state.board.config?.retired ? null : spielRef(state.board, team, id, serverNow);
  const current = ref?.kind === 'game' ? ref.entry : null;
  const alerts = current
    ? [{ gameId: current.snap.gameId, goals: goalLines(current.snap), updatedAt: current.at }]
    : [];
  const flash = useGoalFlash(alerts, now, serverNow);
  const announcement = useGoalAlert(alerts, serverNow, { feedback: false, sound: false, ready: state.loaded });
  const ticker: SpielTicker = { own: [], resume: () => null, menu: () => [], errorText: null };
  return (
    <>
      <Spielseite
        key={`${team}/${id}`}
        team={team}
        id={id}
        state={state}
        serverNow={serverNow}
        flash={flash}
        ticker={ticker}
        onBack={() => navigate('/live-spieltag/dashboard', true)}
      />
      <div class="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="dash-goal-announce">
        {announcement}
      </div>
    </>
  );
}

/** `#/live-spieltag/tore/<Mannschaft>/<Spiel-ID>/<von>`: Spielseite "Zuschauen" auf einem Trainer-Handy. */
export function TrainerWatchScreen({ sub }: { sub: string }) {
  const route = parseWatchSub(sub);
  const [ctx, setCtx] = useState<{ live: LiveSpieltag | null; view: ViewerLink | null; me: string } | undefined>(
    undefined,
  );
  useEffect(() => {
    getSettings()
      .then((s) =>
        setCtx({
          live: s.live,
          view: s.liveView,
          // Spec 025 FR-F34: Name dieses Handys in der Beschreibung ("Trainer Jonas" bzw. "Trainer").
          me: tickerWho({ name: s.trainerName || null, trainer: true }) ?? 'Trainer',
        }),
      )
      .catch(() => setCtx({ live: null, view: null, me: 'Trainer' }));
  }, []);
  useEffect(() => {
    // Unbekannte Adresse: zum Start.
    if (!route) navigate('/', true);
  }, [route === null]);
  if (ctx === undefined || !route) return <main class="page" aria-busy="true" />;
  if (!ctx.live && ctx.view) return <ViewOnly view={ctx.view} team={route.team} id={route.id} />;
  if (!ctx.live) {
    return (
      <main class="page spieltag spielseite" data-testid="watch-none">
        <p class="spieltag-leer__text">Noch kein Live-Spieltag auf diesem Handy.</p>
        <button type="button" class="btn btn--secondary btn--tall" onClick={() => navigate('/', true)}>
          Zum Start
        </button>
      </main>
    );
  }
  return <Watch live={ctx.live} me={ctx.me} team={route.team} id={route.id} from={route.from} />;
}
