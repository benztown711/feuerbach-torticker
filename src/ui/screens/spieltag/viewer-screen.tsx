import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { linkUrl, parseLinkPath, viewerShareText } from '../../../domain/live-link';
import { DEFAULT_LIVE_TITLE } from '../../../domain/live-spieltag';
import { parseViewerSub, spielRef, spieltagView } from '../../../domain/spieltag';
import type { ViewerLink } from '../../../domain/types';
import { updateSettings } from '../../../platform/db';
import { newReceiver, type ReceiverState } from '../../../platform/live-receiver';
import { shareText } from '../../../platform/share';
import { pointManifestTo } from '../../../platform/web-manifest';
import { useGoalFlash, useNow } from '../../hooks';
import { navigate } from '../../router';
import { useGoalAlert } from '../../use-goal-alert';
import { HelpView } from '../help';

/** Ein Modul für beide Bildschirme des Live-Spieltags (eine Ladeliste im Einstieg, Bundle-Budget R-W8). */
export { TrainerSpieltagScreen } from './trainer-spieltag';
import { useDeinSpiel } from './dein-spiel';
import { ElternSpieltag } from './eltern-spieltag';
import { hinweisBestaetigt, saveHinweis } from './erster-hinweis';
import { saveFilter, savedFilter } from './filter-leiste';
import { Spielseite } from './spielseite';
import { SpieltagKopf } from './spieltag-kopf';
import { useTon } from './ton-knopf';
import { useTicker } from './use-ticker';
import '../../../styles/spieltag.css';

/**
 * Spec 026 R-W1, R-W5: `#/live/<Daten>` (Link für Eltern) mit Spieltag, Spielseite `…/tore/<Mannschaft>/<id>` und
 * Eltern-Hilfe `…/hilfe[/<id>]`. Der Spieltag bleibt bei Hilfe und Spielseite eingehängt (nur verborgen), damit die
 * Verbindung, Tor-Hinweise und Ansage weiterlaufen (US1-S14, FR-W25). Merkt sich den Link für den Start (Spec 006
 * R-L6) und nennt ihn im Manifest als Startadresse (FR-L16).
 */

const base = import.meta.env.BASE_URL;

const sameView = (a: ViewerLink | null, b: ViewerLink): boolean =>
  !!a && a.topic === b.topic && a.viewKey === b.viewKey && a.orgPub === b.orgPub && a.title === b.title;

export function ViewerScreen({ data, sub = '' }: { data: string; sub?: string }) {
  const { help, entry, goals } = parseViewerSub(sub);
  const link = useMemo(() => parseLinkPath(`/live/${data}`), [data]);
  // FR-L16: "Zum Home-Bildschirm" legt den Link für Eltern ab (iOS nimmt die Startadresse des Manifests).
  useEffect(() => (link.kind === 'view' ? pointManifestTo(`/live/${data}`) : undefined), [link, data]);
  useEffect(() => {
    if (link.kind !== 'view') return;
    // In einem Zug gelesen und geschrieben: ein gleichzeitig gemerkter Vorname (Tickern-Blatt) geht nicht verloren.
    void updateSettings((s) => (sameView(s.liveView, link.view) ? null : { ...s, liveView: link.view })).catch(
      () => undefined,
    );
  }, [link]);
  if (link.kind !== 'view') {
    return (
      <main class="page spieltag" data-testid="spieltag-ungueltig">
        <h1 class="start__bar t-kopfzeile">TORTICKER</h1>
        <p class="spieltag-leer__text spieltag__invalid">
          Dieser Link für Eltern ist nicht gültig. Bitte den ganzen Link aus der Elterngruppe öffnen.
        </p>
      </main>
    );
  }
  return <Viewer view={link.view} path={`/live/${data}`} help={help} entry={entry} goals={goals} />;
}

function Viewer({
  view,
  path,
  help,
  entry,
  goals,
}: {
  view: ViewerLink;
  path: string;
  help: boolean;
  entry: string | null;
  goals: { team: string; id: string } | null;
}) {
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
  const hidden = help || goals !== null;
  // Hilfe offen: ein seltener Takt genügt; die Verbindung bleibt trotzdem bestehen.
  useNow(help ? 60_000 : 1000);
  const now = Date.now();
  const serverNow = now + state.skew;
  const ticker = useTicker(view, state, serverNow, path);
  // US4: gemerkte Wahl der Mannschaft; Tor-Hinweise folgen ihr (F12).
  const [filter, setFilter] = useState(() => savedFilter(view.topic));
  // FR-W25: Ist eine Spielseite offen, meldet ihr Spiel Tore auch, wenn der Filter eine andere Mannschaft zeigt.
  const ref = goals ? spielRef(state.board, goals.team, goals.id, serverNow) : null;
  const pinned = ref?.kind === 'game' ? { team: ref.entry.snap.team, gameId: ref.entry.snap.gameId } : undefined;
  // Spec 027 US4: "Dein Spiel" aus den lokalen Spielen; sie stehen nicht zusätzlich unter "Jetzt"/"Gleich" (FR-T31).
  const own = useDeinSpiel({
    board: state.board,
    relay: state.relay,
    serverNow,
    topic: view.topic,
    open: (id, trainer) => {
      leave();
      navigate(trainer ? `/spiel/${id}` : `${path}/spiel/${id}`);
    },
    lost: (e) => {
      const go = ticker.resume(e);
      return (
        go &&
        (() => {
          leave();
          go();
        })
      );
    },
  });
  const mine = own?.items.map((o) => o.id) ?? [];
  const v = spieltagView(state.board, serverNow, { own: ticker.own, mine, filter, pinned });
  const flash = useGoalFlash(v.alerts, now, serverNow);

  // US6, Spec 020 FR-E25, FR-E26: Knopf "Ton"; Tab-Titel, Ansage und Vibration unabhängig davon (US6-S9).
  const ton = useTon();
  const announcement = useGoalAlert(v.alerts, serverNow, { feedback: true, sound: ton.on, ready: state.loaded });
  // US7: einmaliger Hinweis, gemerkt auf dem Gerät.
  const [hintDone, setHintDone] = useState(hinweisBestaetigt);

  const title = state.board.config?.title ?? (view.title || DEFAULT_LIVE_TITLE);
  const [msg, setMsg] = useState('');
  const msgTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(msgTimer.current), []);
  const share = async (): Promise<void> => {
    const url = linkUrl(`${window.location.origin}${base}`, path);
    const res = await shareText(viewerShareText(title, v.teams, url));
    const text = res === 'copied' ? 'Link kopiert.' : res === 'failed' ? 'Teilen hat nicht geklappt.' : '';
    clearTimeout(msgTimer.current);
    setMsg(text);
    if (text) msgTimer.current = setTimeout(() => setMsg(''), 4000);
  };

  // US1-S16, US2-S10: Bildschirmposition des Spieltags beim Verlassen merken und bei der Rückkehr wiederherstellen.
  const scroll = useRef(0);
  const opened = useRef(false);
  const wasHidden = useRef(hidden);
  const hiddenNow = useRef(hidden);
  hiddenNow.current = hidden;
  useEffect(() => {
    const keep = (): void => {
      if (!hiddenNow.current) scroll.current = window.scrollY;
    };
    window.addEventListener('scroll', keep, { passive: true });
    return () => window.removeEventListener('scroll', keep);
  }, []);
  useEffect(() => {
    if (wasHidden.current && !hidden) window.scrollTo(0, scroll.current);
    if (!wasHidden.current && hidden && goals) window.scrollTo(0, 0);
    wasHidden.current = hidden;
  }, [hidden]);
  const leave = (): void => {
    scroll.current = window.scrollY;
  };
  const open = (team: string, id: string): void => {
    leave();
    opened.current = true;
    navigate(`${path}/tore/${encodeURIComponent(team)}/${encodeURIComponent(id)}`);
  };
  const back = (): void => {
    // Aus dem Spieltag geöffnet: zurück wie die Zurück-Geste; nach Neuladen auf der Spielseite zum Spieltag.
    if (opened.current) {
      opened.current = false;
      window.history.back();
    } else navigate(path);
  };

  return (
    <>
      {/* Bis die lokalen Spiele gelesen sind, keine Tafeln: das eigene Spiel stünde sonst kurz unter "Jetzt". */}
      {own === null ? (
        <main class="page spieltag" aria-busy="true" hidden={hidden} />
      ) : (
        <ElternSpieltag
          v={v}
          title={title}
          relay={state.relay}
          liveAt={state.liveAt}
          hidden={hidden}
          flash={flash}
          ticker={ticker}
          kopf={
            <SpieltagKopf
              date={v.head.date}
              title={v.head.title}
              helpHref={`${path}/hilfe`}
              ton={{ shown: ton.shown, onToggle: ton.toggle }}
              onShare={() => void share()}
            />
          }
          onFilter={(key) => {
            setFilter(key);
            saveFilter(view.topic, key);
          }}
          hint={{
            show: !hintDone,
            onOk: () => {
              setHintDone(true);
              saveHinweis();
            },
          }}
          onOpen={open}
          onTouch={ton.unlock}
          own={own.items}
        />
      )}
      {goals && (
        <Spielseite
          key={`${goals.team}/${goals.id}`}
          team={goals.team}
          id={goals.id}
          state={state}
          serverNow={serverNow}
          flash={flash}
          ticker={ticker}
          onBack={back}
        />
      )}
      {help && (
        <HelpView
          mode="parents"
          base={`${path}/hilfe`}
          entryId={entry}
          back={{ label: 'Spieltag', path, text: 'Spieltag' }}
        />
      )}
      {ticker.sheet}
      {msg && (
        <p class="viewer-toast spieltag-toast" role="status" data-testid="viewer-msg">
          {msg}
        </p>
      )}
      {/* FR-E23: außerhalb von `main`, damit die Ansage auch bei offener Hilfe bzw. Spielseite gelesen wird. */}
      <div class="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="dash-goal-announce">
        {announcement}
      </div>
    </>
  );
}
