import { useEffect, useState } from 'preact/hooks';
import type { FunctionComponent } from 'preact';
import { NavBar } from './components/nav-bar';
import { UpdatePrompt } from './components/update-prompt';
import { useRoute } from './router';
import { onSquadNotice } from '../platform/live-events';
import { GameScreen } from './screens/game';
import { StartScreen } from './screens/start';

/** Spec 006 R-L7: selten genutzte Bildschirme werden nachgeladen (Bundle-Budget). */
function Lazy<P extends object>({ load, props }: { load: () => Promise<FunctionComponent<P>>; props: P }) {
  const [Comp, setComp] = useState<FunctionComponent<P> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    load()
      .then((c) => alive && setComp(() => c))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [load]);
  if (failed) {
    return (
      <main class="page form" data-testid="lazy-failed">
        <p class="hint">Dieser Bereich konnte nicht geladen werden. Mit Netz neu laden.</p>
        <button type="button" class="btn btn--primary" onClick={() => window.location.reload()}>
          Neu laden
        </button>
      </main>
    );
  }
  return Comp ? <Comp {...props} /> : <main class="page" aria-busy="true" />;
}

/** Spec 025 R-09 (Bundle-Budget): Spieldetails sind selten und werden nachgeladen (liegen im Precache). */
const loadDetails = () => import('./screens/game-details').then((m) => m.GameDetailsScreen);
/** Spec 028 R-B1 (Bundle-Budget): "Mehr" ist eine kleine Liste und wird nachgeladen (liegt im Precache). */
const loadMore = () => import('./screens/more').then((m) => m.MoreScreen);
const loadHistory = () => import('./screens/history').then((m) => m.HistoryScreen);
const loadLive = () => import('./screens/live').then((m) => m.LiveScreen);
const loadPlan = () => import('./screens/spielplan').then((m) => m.PlanScreen);
/** Spec 010: Hilfe mit rund 40 Einträgen wird nachgeladen (Bundle-Budget), offline aus dem Service Worker. */
const loadHelp = () => import('./screens/help').then((m) => m.HelpScreen);
const loadLeadLink = () => import('./screens/lead-link').then((m) => m.LeadLinkScreen);
/** Spec 015 US5: Kader-Bildschirm mit "Liste einfügen" wird nachgeladen (Bundle-Budget). */
const loadRoster = () => import('./screens/roster').then((m) => m.RosterScreen);
/** Spec 017 R-C6: Einstellungen (mit Sicherung) werden nachgeladen (Bundle-Budget). */
const loadSettings = () => import('./screens/settings').then((m) => m.SettingsScreen);
/** Spec 026: Eltern-Spieltag (Link für Eltern) mit Spielseite und Eltern-Hilfe. */
const loadViewer = () => import('./screens/spieltag/viewer-screen').then((m) => m.ViewerScreen);
/** Spec 028 US3: "Spiele verfolgen" zeigt den Spieltag in der App (Trainer-Fassung, im selben Modul). */
const loadAppDashboard = () => import('./screens/spieltag/viewer-screen').then((m) => m.TrainerSpieltagScreen);
/** Spec 028 US2: Spielseite "Zuschauen" der Trainer. */
const loadWatch = () => import('./screens/spieltag/trainer-watch').then((m) => m.TrainerWatchScreen);
/** Spec 024 US3: "Neues Spiel" für Eltern (nachgeladen wie das Dashboard). */
const loadParentNew = () => import('./screens/parent-new').then((m) => m.ParentNewScreen);

/** Spec 025 R-09: "Neues Spiel" wird nachgeladen (Einstieg 4 KB kleiner), liegt im Precache. */
const loadNewGame = () => import('./screens/new-game').then((m) => m.NewGameScreen);

export function App() {
  const route = useRoute();
  return (
    <>
      {route.name === 'start' && <StartScreen />}
      {route.name === 'new' && (
        <Lazy
          key={route.plan ?? route.after ?? ''}
          load={loadNewGame}
          props={{ plan: route.plan, after: route.after }}
        />
      )}
      {route.name === 'roster' && <Lazy load={loadRoster} props={{}} />}
      {route.name === 'history' && <Lazy load={loadHistory} props={{}} />}
      {route.name === 'more' && <Lazy load={loadMore} props={{}} />}
      {route.name === 'settings' && <Lazy load={loadSettings} props={{}} />}
      {route.name === 'help' && <Lazy load={loadHelp} props={{ entry: route.entry }} />}
      {route.name === 'game' && <GameScreen key={route.id} id={route.id} join={route.join === true} />}
      {route.name === 'details' && <Lazy key={route.id} load={loadDetails} props={{ id: route.id }} />}
      {route.name === 'live' && <Lazy load={loadLive} props={{}} />}
      {route.name === 'plan' && <Lazy load={loadPlan} props={{}} />}
      {route.name === 'leadLink' && <Lazy load={loadLeadLink} props={{ data: route.data, kind: route.kind }} />}
      {route.name === 'liveView' && (
        <Lazy key={route.data} load={loadViewer} props={{ data: route.data, sub: route.sub }} />
      )}
      {route.name === 'liveDash' && <Lazy load={loadAppDashboard} props={{}} />}
      {route.name === 'liveWatch' && <Lazy key={route.sub} load={loadWatch} props={{ sub: route.sub }} />}
      {route.name === 'liveGame' && (
        <GameScreen key={route.id} id={route.id} join={route.join === true} parent={route.data} />
      )}
      {route.name === 'liveNew' && <Lazy load={loadParentNew} props={{ data: route.data }} />}
      {route.name !== 'leadLink' &&
        route.name !== 'liveView' &&
        route.name !== 'liveWatch' &&
        route.name !== 'liveGame' &&
        route.name !== 'liveNew' && <NavBar route={route} />}
      <UpdatePrompt route={route.name} />
      <SquadNotice />
    </>
  );
}

/** Spec 016 FR-B09: kurzer Hinweis, wenn geteilte Kader angekommen sind. */
function SquadNotice() {
  const [text, setText] = useState('');
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onSquadNotice((t) => {
      setText(t);
      clearTimeout(timer);
      timer = setTimeout(() => setText(''), 6000);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);
  if (!text) return null;
  return (
    <p class="update-prompt squad-notice" role="status" data-testid="squad-notice">
      {text}
    </p>
  );
}
