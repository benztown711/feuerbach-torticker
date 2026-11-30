import { useEffect, useState } from 'preact/hooks';
import type { Board, BoardEntry } from '../../../domain/live-board';
import { kitOf, parentAllowed, tickerSpieltag } from '../../../domain/live-parent';
import { sendingTeamFor } from '../../../domain/live-spieltag';
import { ownGames, type OwnGame } from '../../../domain/own-games';
import { plannedAt } from '../../../domain/spieltag';
import type { TafelData } from '../../../domain/tafel';
import { tickerKey } from '../../../domain/ticker-status';
import { tickerView } from '../../../domain/ticker-view';
import type { Game, LiveSpieltag, Settings } from '../../../domain/types';
import { getSettings, listGames, onGameWrite } from '../../../platform/db';
import { senderProgress } from '../../../platform/live-sender';
import { isOnline } from '../../../platform/net';
import type { RelayState } from '../../../platform/relay';
import { Tafel } from '../../components/tafel';

/**
 * Spec 027 US4 (FR-T30 bis FR-T35): Abschnitt "Dein Spiel" ganz oben im Spieltag, für jedes nicht beendete Spiel,
 * das dieses Handy tickert. Gemeinsame Tafel (026) mit Rahmen, Marke "Du tickerst" und dem Hauptknopf "Weiter
 * tickern" als einziger Bedienung; Stand und Phase kommen vom Handy (FR-T32). Gilt für Eltern (`viewer-screen`) und
 * für Trainer (Spec 028 Festlegung 12, `trainer-spieltag.tsx`); liest die lokale Datenbank nur.
 */

export interface DeinItem {
  id: string;
  team: string;
  tafel: TafelData;
  /** FR-T33: Zeile aus Spec 025 bei "Kein Netz" (mit Funkloch-Symbol) bzw. "verworfen", sonst `null`. */
  note: { text: string; noNet: boolean } | null;
  onResume: () => void;
}

/** Live-Spieltag, für den dieses Handy sendet (Trainer-Kopplung bzw. Eltern-Paket), wie der Sender ihn bildet. */
function sendingSpieltag(s: Settings): LiveSpieltag | null {
  if (s.live) return s.live;
  const kit = s.liveTicker ? kitOf(s.liveTicker.kit) : null;
  return s.liveTicker && kit ? tickerSpieltag(s.liveTicker, kit) : null;
}

interface Local {
  games: Game[];
  /** `null`: nicht lesbar (dann gibt es kein eigenes Spiel). */
  settings: Settings | null;
}

/**
 * Lädt die Spiele dieses Handys (nur lesend) beim Öffnen, bei jeder Änderung des Spieltags und bei jedem Speichern
 * eines Spiels. `null`: noch nicht geladen; bis dahin zeigt der Spieltag keine Tafeln, damit das eigene Spiel nie
 * kurz unter "Jetzt" erscheint.
 */
function useLocal(board: Board): Local | null {
  // Neu lesen nur, wenn sich die Spiele des Spieltags ändern (nicht bei jedem Stand); lokale Änderungen meldet
  // `onGameWrite`.
  const boardIds = board.games.map((e) => `${e.snap.team}/${e.snap.gameId}`).join('|');
  const [local, setLocal] = useState<Local | null>(null);
  const [rev, setRev] = useState(0);
  useEffect(() => onGameWrite(() => setRev((n) => n + 1)), []);
  useEffect(() => {
    let alive = true;
    Promise.all([listGames(), getSettings()])
      .then(([games, settings]) => alive && setLocal({ games, settings }))
      .catch(() => alive && setLocal((l) => l ?? { games: [], settings: null }));
    return () => {
      alive = false;
    };
  }, [boardIds, rev]);
  return local;
}

export interface OwnInput {
  board: Board;
  relay: RelayState;
  serverNow: number;
  /** Topic des angezeigten Spieltags: nur Spiele, die an diesen Spieltag gehen. */
  topic: string;
  /** Weg in den Spielbildschirm eines lokalen Spiels (Eltern: `<Link>/spiel/<id>`, Trainer: `/spiel/<id>`). */
  open: (id: string, trainer: boolean) => void;
  /**
   * FR-T34, Spec 024 FR-E14: Weg für ein lokal verlorenes Spiel (Übernehmen ohne Rückfrage), `null` ohne Recht für
   * die Mannschaft; ohne Angabe gibt es den Fall nicht (Trainer).
   */
  lost?: (entry: BoardEntry) => (() => void) | null;
  timeZone?: string;
}

export interface Dein {
  items: DeinItem[];
  /** Alle hier liegenden, nicht abgegebenen Spiele (auch ohne "Dein Spiel", etwa bei anderer Kopplung). */
  local: string[];
}

/** FR-T30 bis FR-T35: die Tafeln für "Dein Spiel"; `null`, solange die lokalen Spiele noch laden. */
export function useDeinSpiel(o: OwnInput): Dein | null {
  const local = useLocal(o.board);
  if (!local) return null;
  const s = local.settings;
  const live = s ? sendingSpieltag(s) : null;
  const trainer = !!s?.live;
  const me = trainer ? '' : (s?.tickerName ?? '');
  const ours = live !== null && live.topic === o.topic;
  const sends = (g: Game): string | null => (ours ? (sendingTeamFor(g, live)?.key ?? null) : null);
  const now = Date.now();
  const planned = (team: string, id: string): number | null => {
    const e = o.board.plan.find((p) => p.team === team && !p.deleted && (p.id === id || p.gameId === id));
    return e ? plannedAt(e, o.serverNow, o.timeZone) : null;
  };
  const list = ownGames(local.games, sends, o.board, {
    // Lokal verloren gibt es nur für Eltern, die das Spiel hier übernehmen dürfen (FR-T34).
    me: o.lost ? me : '',
    now,
    serverNow: o.serverNow,
    plannedAt: planned,
    timeZone: o.timeZone,
  });
  const online = isOnline() && o.relay !== 'offline';
  const items: DeinItem[] = [];
  for (const g of list) {
    const base = { id: g.id, team: g.team, tafel: g.tafel };
    if (g.kind === 'local') {
      const note = noteOf(g, { trainer, online, config: o.board.config, me, now });
      items.push({ ...base, note, onResume: () => o.open(g.id, trainer) });
      continue;
    }
    const resume = o.lost?.(g.entry) ?? null;
    if (resume) items.push({ ...base, note: null, onResume: resume });
  }
  return { items, local: local.games.filter((g) => !g.liveHandedOver).map((g) => g.id) };
}

/** FR-T33: dieselbe Zeile wie die Statuszeile aus Spec 025, aber nur bei "Kein Netz" (Rang 3) und "verworfen" (2). */
function noteOf(
  g: Extract<OwnGame, { kind: 'local' }>,
  c: { trainer: boolean; online: boolean; config: Board['config']; me: string; now: number },
): DeinItem['note'] {
  const progress = senderProgress(g.id);
  const view = tickerView({
    game: g.game,
    device: c.trainer ? 'trainer' : 'parent',
    sending: true,
    team: g.team,
    handedOver: false,
    handedBy: null,
    config: c.trainer ? 'allowed' : c.config === null ? 'unknown' : parentAllowed(c.config, g.team) ? 'allowed' : 'off',
    rememberedOff: false,
    online: c.online,
    pending: progress.pending,
    ack: progress.ack,
    echoAt: null,
    currentKey: tickerKey(g.game, g.team),
    tickerName: c.me,
    now: c.now,
  });
  return view.rank === 2 || view.rank === 3 ? { text: view.line1, noNet: view.rank === 3 } : null;
}

/** FR-T30, FR-T35: Abschnitt "Dein Spiel"; mehrere Spiele kompakt, neuestes zuerst. */
export function DeinSpiel({ items }: { items: DeinItem[] }) {
  if (items.length === 0) return null;
  const compact = items.length > 1;
  return (
    <section class="abschnitt own-games" data-testid="own-games" aria-labelledby="abschnitt-dein-spiel-titel">
      <h2 class="abschnitt__title" id="abschnitt-dein-spiel-titel">
        Dein Spiel
      </h2>
      <div class="abschnitt__list">
        {items.map((i) => {
          const t = i.tafel;
          // FR-W17 (US4-S5): vor dem Anpfiff steht "Beginnt 12:30" an der Stelle der Phase, die Marke bleibt.
          const phase = t.mark.kind === 'begins' ? t.mark.text : t.phase;
          return (
            <div class="own-game" data-testid={`own-game-${i.id}`} key={`${i.team}/${i.id}`}>
              <Tafel
                home={t.home}
                away={t.away}
                score={t.score}
                mark={{ kind: 'custom', text: 'Du tickerst' }}
                phase={phase}
                line={
                  i.note
                    ? { kind: 'note', text: i.note.text, alert: true, icon: i.note.noNet ? 'no-signal' : undefined }
                    : null
                }
                foot={{
                  kind: 'primary',
                  label: 'Weiter tickern',
                  onClick: i.onResume,
                  testId: `own-game-resume-${i.id}`,
                }}
                framed
                compact={compact}
                team={t.team}
                gameId={t.gameId}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
