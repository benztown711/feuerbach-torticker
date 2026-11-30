import { useEffect, useState } from 'preact/hooks';
import { DEFAULT_LIVE_TITLE, viewerOf } from '../../../domain/live-spieltag';
import { spieltagView } from '../../../domain/spieltag';
import type { BoardEntry } from '../../../domain/live-board';
import type { LiveSpieltag, ViewerLink } from '../../../domain/types';
import { getSettings, listGames } from '../../../platform/db';
import { newReceiver, type LiveReceiver, type ReceiverState } from '../../../platform/live-receiver';
import { useGoalFlash, useNow } from '../../hooks';
import { navigate } from '../../router';
import { useGoalAlert } from '../../use-goal-alert';
import { ElternSpieltag } from './eltern-spieltag';
import { saveFilter, savedFilter } from './filter-leiste';
import '../../../styles/spieltag.css';

/**
 * Spec 028 US3 (FR-C28 bis FR-C33a), US6-S6: `#/live-spieltag/dashboard`, der Spieltag aus Spec 026 in der App eines
 * Trainer-Handys ("Spiele verfolgen" auf dem Start). Kopf "‹ Start" und "Spieltag" mit Datum und Anlass, ohne "Ton",
 * "Teilen" und Hilfe (Festlegung 12); unten die Leiste "Spiel · Historie · Mehr". Kein "Ich tickere dieses Spiel"
 * (Trainer starten über "Heute tickerst du" und "Neues Spiel"); "Spiel nicht dabei? Selbst tickern" öffnet "Neues
 * Spiel". Das eigene laufende Spiel steht als Tafel "Du tickerst" mit "Weiter tickern"; "Alle Tore" öffnet die
 * Spielseite "Zuschauen" mit "‹ Spieltag". Ersetzt den früheren Bildschirm "Spiele verfolgen" (Spec 006 FR-L17).
 */

const base = import.meta.env.BASE_URL;

/** Retired-Text der App (Spec 020 FR-E42): der Weg zum neuen Trainer-Link. */
const retiredText = (title: string): string =>
  `„${title}“ wurde neu ausgestellt. Füge den neuen Trainer-Link aus eurer Trainergruppe ein (Mehr → Live für Eltern → Für Trainer).`;

/** Spielseite "Zuschauen" mit Herkunft "Spieltag" (Spec 028 FR-C14). */
const openWatch = (team: string, id: string): void =>
  navigate(`/live-spieltag/tore/${encodeURIComponent(team)}/${encodeURIComponent(id)}/spieltag`);

const noTick = (): null => null;

/** Festlegung 12: Kopf mit "‹ Start", Wappen, "Spieltag" und Unterzeile; keine Knöpfe rechts. */
function TrainerKopf({ date, title }: { date: string; title: string | null }) {
  return (
    <>
      <div class="spielseite__top">
        <button type="button" class="spielseite__back" data-testid="spieltag-zurueck" onClick={() => navigate('/')}>
          <span aria-hidden="true">‹</span> Start
        </button>
      </div>
      <header class="spieltag-kopf" data-testid="spieltag-kopf">
        <div class="spieltag-kopf__text">
          <img
            class="spieltag-kopf__wappen"
            src={`${base}brand/wappen.svg`}
            alt="Wappen der Sportvg Feuerbach"
            width={26}
            height={31}
          />
          <div>
            <h1 class="spieltag-kopf__title" data-testid="spieltag-titel">
              Spieltag
            </h1>
            <p class="spieltag-kopf__date" data-testid="spieltag-datum">
              {title ? `${date} · ${title}` : date}
            </p>
          </div>
        </div>
      </header>
    </>
  );
}

function Spieltag({
  receiver,
  topic,
  fallbackTitle,
  coupled,
}: {
  receiver: LiveReceiver;
  topic: string;
  fallbackTitle: string;
  /** Gekoppeltes Trainer-Handy (Trainer-Link); sonst nur gemerkter Link für Eltern (US3-S8). */
  coupled: boolean;
}) {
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

  // US3-S6: Spiele, die dieses Handy selbst sendet ("Du tickerst"); abgegebene zählen nicht (wie US2-S14, dieselbe
  // Regel wie `trainer-watch.tsx`). `null`: noch nicht geladen; bis dahin keine Tafeln, damit das eigene Spiel nie kurz
  // als fremdes mit "Alle Tore" erscheint. Neu gelesen nur, wenn sich die Spiele des Spieltags ändern.
  const [own, setOwn] = useState<string[] | null>(null);
  const boardIds = state.board.games.map((e) => e.snap.gameId).join('|');
  useEffect(() => {
    let alive = true;
    listGames()
      .then((gs) => alive && setOwn(gs.filter((g) => !g.liveHandedOver).map((g) => g.id)))
      .catch(() => alive && setOwn([]));
    return () => {
      alive = false;
    };
  }, [boardIds]);

  const [filter, setFilter] = useState(() => savedFilter(topic));
  const v = spieltagView(state.board, serverNow, { own: own ?? [], filter });
  const flash = useGoalFlash(v.alerts, now, serverNow);
  // Spec 020 US3, FR-E27: Tab-Titel und Ansage auch in der App, aber weder Vibration noch Ton (US3-S12).
  const announcement = useGoalAlert(v.alerts, serverNow, { feedback: false, sound: false, ready: state.loaded });

  const ticker = {
    // US3-S6: eigenes laufendes Spiel mit "Weiter tickern" (Spielbildschirm dieses Spiels), ohne "Alle Tore".
    resume: (e: BoardEntry): (() => void) | null =>
      own?.includes(e.snap.gameId) ? () => navigate(`/spiel/${e.snap.gameId}`) : null,
    // US3-S3: kein "Ich tickere dieses Spiel" auf Trainer-Handys.
    tick: noTick,
    // US3-S4: "Spiel nicht dabei? Selbst tickern" öffnet "Neues Spiel" der Trainer.
    selfTick: coupled ? (
      <div class="selbst-tickern">
        <button type="button" class="selbst-tickern__btn" data-testid="selbst-tickern" onClick={() => navigate('/neu')}>
          <span class="selbst-tickern__title">Spiel nicht dabei? Selbst tickern</span>
          <span class="selbst-tickern__sub">z. B. Turnierspiel, das nicht im Spielplan steht</span>
        </button>
      </div>
    ) : null,
  };

  const title = state.board.config?.title ?? fallbackTitle;
  if (own === null) return <main class="page spieltag" aria-busy="true" />;
  return (
    <>
      <ElternSpieltag
        v={v}
        title={title}
        relay={state.relay}
        liveAt={state.liveAt}
        hidden={false}
        flash={flash}
        ticker={ticker}
        kopf={<TrainerKopf date={v.head.date} title={v.head.title} />}
        retiredText={coupled ? retiredText(title) : undefined}
        onFilter={(key) => {
          setFilter(key);
          saveFilter(topic, key);
        }}
        hint={{ show: false, onOk: () => undefined }}
        onOpen={openWatch}
      />
      {/* FR-E23: außerhalb von `main`, wie im Spieltag der Eltern. */}
      <div class="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="dash-goal-announce">
        {announcement}
      </div>
    </>
  );
}

type Source = { kind: 'live'; live: LiveSpieltag } | { kind: 'view'; view: ViewerLink } | { kind: 'none' };

/** `#/live-spieltag/dashboard`: Spieltag in der App (Spec 006 FR-L17, Spec 018 US1, Spec 028 US3). */
export function TrainerSpieltagScreen() {
  const [src, setSrc] = useState<Source | undefined>(undefined);
  useEffect(() => {
    getSettings()
      .then((s) =>
        setSrc(
          s.live ? { kind: 'live', live: s.live } : s.liveView ? { kind: 'view', view: s.liveView } : { kind: 'none' },
        ),
      )
      .catch(() => setSrc({ kind: 'none' }));
  }, []);
  // Der Empfänger der Trainer (übernimmt Konfiguration und Spielplan) wird nachgeladen: dieses Modul liegt im Chunk des
  // Eltern-Spieltags, der den Code zum Übernehmen nicht braucht.
  const [receiver, setReceiver] = useState<LiveReceiver | undefined>(undefined);
  useEffect(() => {
    if (src?.kind === 'view') setReceiver(newReceiver(src.view, {}));
    if (src?.kind !== 'live') return;
    let alive = true;
    import('../../../platform/live-watch')
      .then((m) => alive && setReceiver(m.receiverFor(src.live)))
      .catch(() => alive && setReceiver(newReceiver(viewerOf(src.live), {})));
    return () => {
      alive = false;
    };
  }, [src]);
  if (src === undefined || (src.kind !== 'none' && !receiver)) return <main class="page" aria-busy="true" />;
  if (src.kind === 'none' || !receiver) {
    return (
      <main class="page spieltag" data-testid="spieltag-none">
        <p class="spieltag-leer__text spieltag__invalid">Noch kein Live-Spieltag auf diesem Handy.</p>
        <button type="button" class="btn btn--secondary btn--tall" onClick={() => navigate('/live-spieltag')}>
          Zu „Live für Eltern“
        </button>
      </main>
    );
  }
  const view = src.kind === 'live' ? viewerOf(src.live) : src.view;
  return (
    <Spieltag
      receiver={receiver}
      topic={view.topic}
      fallbackTitle={view.title || DEFAULT_LIVE_TITLE}
      coupled={src.kind === 'live'}
    />
  );
}
