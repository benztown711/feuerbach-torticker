import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { boardView, dayKey, planSection } from '../../../domain/live-board';
import { linkUrl, parseLinkPath, viewerShareText } from '../../../domain/live-link';
import { DEFAULT_LIVE_TITLE } from '../../../domain/live-spieltag';
import { spieltagView } from '../../../domain/spieltag';
import type { ViewerLink } from '../../../domain/types';
import { getSettings, putSettings } from '../../../platform/db';
import { newReceiver, type ReceiverState } from '../../../platform/live-receiver';
import { shareText } from '../../../platform/share';
import { audioReady, playGoalSignal, unlockAudio } from '../../../platform/signal';
import { pointManifestTo } from '../../../platform/web-manifest';
import { useGoalFlash, useNow } from '../../hooks';
import { navigate } from '../../router';
import { useGoalAlert } from '../../use-goal-alert';
import { HelpView } from '../help';
import { GoalSound, saveGoalSound, savedGoalSound } from '../live-dashboard';

/** Ein Modul für beide Bildschirme des Live-Spieltags (eine Ladeliste im Einstieg, Bundle-Budget R-W8). */
export { AppDashboardScreen } from '../live-dashboard';
import { ElternSpieltag } from './eltern-spieltag';
import { Spielseite } from './spielseite';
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

/** Unteradresse des Links für Eltern: Eltern-Hilfe bzw. Spielseite (R-W5). */
export function parseSub(sub: string): {
  help: boolean;
  entry: string | null;
  goals: { team: string; id: string } | null;
} {
  const help = /^\/hilfe(?:\/([a-z0-9-]+))?$/.exec(sub);
  if (help) return { help: true, entry: help[1] ?? null, goals: null };
  // Kürzel wie "E1 (2)" oder "E1 Mädchen" (Spec 006, doppelte Mannschaft): jedes nicht leere Segment, kodiert.
  const goals = /^\/tore\/([^/]+)\/([^/]+)$/.exec(sub);
  if (!goals) return { help: false, entry: null, goals: null };
  try {
    return {
      help: false,
      entry: null,
      goals: { team: decodeURIComponent(goals[1]!), id: decodeURIComponent(goals[2]!) },
    };
  } catch {
    return { help: false, entry: null, goals: null };
  }
}

export function ViewerScreen({ data, sub = '' }: { data: string; sub?: string }) {
  const { help, entry, goals } = parseSub(sub);
  const link = useMemo(() => parseLinkPath(`/live/${data}`), [data]);
  // FR-L16: "Zum Home-Bildschirm" legt den Link für Eltern ab (iOS nimmt die Startadresse des Manifests).
  useEffect(() => (link.kind === 'view' ? pointManifestTo(`/live/${data}`) : undefined), [link, data]);
  useEffect(() => {
    if (link.kind !== 'view') return;
    void getSettings()
      .then((s) => (sameView(s.liveView, link.view) ? undefined : putSettings({ ...s, liveView: link.view })))
      .catch(() => undefined);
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
  const v = spieltagView(state.board, serverNow, { own: ticker.own });
  // Übergang F3: "Letzte Spiele" und "Spielplan" wie bisher (nur neu berechnet, wenn eine Meldung kam oder der Tag wechselt).
  const day = dayKey(serverNow);
  const old = useMemo(() => boardView(state.board, serverNow), [state.board, day]);
  const plan = useMemo(() => planSection(state.board, serverNow), [state.board, day]);
  const flash = useGoalFlash(v.alerts, now, serverNow);

  // Spec 020 FR-E25, FR-E26 (bis US6): "Ton bei Toren".
  const [soundOn, setSoundOn] = useState(savedGoalSound);
  const [, refresh] = useState(0);
  const announcement = useGoalAlert(v.alerts, serverNow, { feedback: true, sound: soundOn, ready: state.loaded });
  const toggleSound = (): void => {
    const next = !soundOn;
    setSoundOn(next);
    saveGoalSound(next);
    if (next) void playGoalSignal().then(() => refresh((n) => n + 1));
  };
  const unlock = (): void => {
    if (soundOn && !audioReady()) void unlockAudio().then(() => refresh((n) => n + 1));
  };

  const title = old.title ?? (view.title || DEFAULT_LIVE_TITLE);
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
      <ElternSpieltag
        v={v}
        title={title}
        relay={state.relay}
        liveAt={state.liveAt}
        hidden={hidden}
        flash={flash}
        ticker={ticker}
        plan={plan}
        recent={old.recent}
        sound={<GoalSound on={soundOn} locked={soundOn && !audioReady()} onToggle={toggleSound} onUnlock={unlock} />}
        helpHref={`${path}/hilfe`}
        onShare={() => void share()}
        onOpen={open}
        onTouch={unlock}
      />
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
