import { useEffect, useRef, useState } from 'preact/hooks';
import { checkTickerName, MAX_TICKER_NAME } from '../../domain/live-parent';
import { viewerLinkPath } from '../../domain/live-link';
import { configOf } from '../../domain/live-spieltag';
import {
  busyText,
  busyTitle,
  classifyPasted,
  LINK_MESSAGES,
  linkCheck,
  linkMessage,
  recognizedLines,
  spieltagLine,
  type CardLine,
  type LinkCheck,
} from '../../domain/live-switch';
import { scoreLine } from '../../domain/ticker-status';
import type { Game, Settings, ViewerLink } from '../../domain/types';
import { isOnline } from '../../platform/net';
import { newReceiver, type LiveReceiver } from '../../platform/live-receiver';
import { ownLiveIds, switchLive } from '../../platform/parent-ticker';
import { readClipboard } from '../clipboard';
import { Tagged } from './tagged';

/**
 * Spec 025 US5 (FR-F07 bis FR-F16): Blatt "Eltern-Link einfügen", nachgeladen (Bundle-Budget). Prüft den eingefügten
 * Link mit einem eigenen Empfänger (höchstens 5 Sekunden), ordnet das Spiel einer Mannschaft zu und schaltet es mit
 * "Live schalten" live. "Nur auf diesem Handy lassen" macht es bewusst lokal. Verbindet sich erst nach "Link einfügen"
 * (Constitution II), ist der Spieltag schon bekannt, sofort (FR-F16).
 */

/** FR-F15: so lange wartet die Prüfung auf den ersten Stand des Spieltags. */
export const CHECK_MS = 5_000;

const INSTRUCTION =
  'In der WhatsApp-Elterngruppe den Link lange drücken, „Kopieren“, dann hier einfügen. Die App erkennt ihn.';

interface Props {
  game: Game;
  settings: Settings;
  /** "Nur auf diesem Handy lassen" (FR-F14): das Spiel bewusst lokal speichern. */
  onLocalOnly: () => void;
  /** "Zuschauen": Spieltag öffnen, das Spiel bleibt lokal. */
  onOpen: (path: string) => void;
  /** Nach "Live schalten": gespeichertes Spiel und Eltern-Fassung (`/live/<Link-Daten>/spiel/<id>`, Spec 024 FR-E15). */
  onLive: (game: Game, path: string) => void;
  onClose: () => void;
}

type View = ViewerLink;

/** FR-F16: zuletzt als Eltern-Handy getickerter Spieltag. */
function knownView(settings: Settings): View | null {
  const t = settings.live ? undefined : settings.liveTicker;
  if (!t) return null;
  return { topic: t.topic, viewKey: t.viewKey, orgPub: t.orgPub, title: configOf(t.config)?.title ?? '' };
}

export function ElternLinkSheet({ game, settings, onLocalOnly, onOpen, onLive, onClose }: Props) {
  const known = useRef(knownView(settings)).current;
  const [view, setView] = useState<View | null>(known);
  /** Startbild: Einfügefeld (Ausweichweg, Spec 020 FR-E63) und Meldung zum eingefügten Text. */
  const [field, setField] = useState(false);
  const [text, setText] = useState('');
  const [pasteMsg, setPasteMsg] = useState('');
  const [result, setResult] = useState<LinkCheck | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [force, setForce] = useState(false);
  const [name, setName] = useState(settings.tickerName ?? '');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const receiver = useRef<LiveReceiver | null>(null);
  const [round, setRound] = useState(0);

  const stop = (): void => {
    receiver.current?.stop();
    receiver.current = null;
  };
  useEffect(() => stop, []);

  /** Prüfung (neu) starten; Auswahl und "Trotzdem" bleiben erhalten, solange es derselbe Spieltag ist. */
  useEffect(() => {
    if (!view) return;
    let alive = true;
    stop();
    setError('');
    if (!isOnline()) {
      setResult({ ...linkCheck({ ...inputOf(null), online: false }) });
      return;
    }
    setResult(null);
    const r = newReceiver(view);
    receiver.current = r;
    r.start();
    void r.whenSettled(CHECK_MS).then(async () => {
      const ownIds = await ownLiveIds().catch(() => [game.id]);
      if (alive) setResult(evaluate(r, ownIds));
    });
    return () => {
      alive = false;
    };
  }, [view?.topic, view?.viewKey, view?.orgPub, round]);

  function inputOf(r: LiveReceiver | null, ownIds: string[] = [game.id]) {
    const st = r?.get();
    return {
      online: isOnline(),
      loaded: st?.loaded === true,
      board: st?.board ?? { config: null, games: [], removed: [], plan: [], signedConfig: null, kit: null, squads: [] },
      game,
      pick,
      force,
      ownIds,
      serverNow: r ? r.serverNow() : Date.now(),
      tickerName: settings.tickerName ?? '',
    };
  }
  const ids = useRef<string[]>([game.id]);
  function evaluate(r: LiveReceiver, ownIds: string[]): LinkCheck {
    ids.current = ownIds;
    return linkCheck(inputOf(r, ownIds));
  }
  // Auswahl und "Trotzdem live schalten" neu bewerten, ohne neu zu verbinden.
  useEffect(() => {
    const r = receiver.current;
    if (r && result && result.state !== 'offline' && result.state !== 'timeout') setResult(evaluate(r, ids.current));
  }, [pick, force]);

  const paste = async (): Promise<void> => {
    setPasteMsg('');
    const raw = field && text.trim() !== '' ? text : await readClipboard();
    if (raw === null) {
      // Zwischenablage nicht lesbar: Einfügefeld (Spec 020 FR-E63).
      setField(true);
      return;
    }
    const pasted = classifyPasted(raw);
    if (pasted.kind === 'view') {
      setPick(null);
      setForce(false);
      setView(pasted.view);
      setRound((n) => n + 1);
      return;
    }
    setField(true);
    setPasteMsg(LINK_MESSAGES[pasted.kind]);
  };

  const other = (): void => {
    stop();
    setView(null);
    setResult(null);
    setPick(null);
    setForce(false);
    setField(false);
    setText('');
  };

  const nameCheck = checkTickerName(name);
  /** Design-Check #118: ein angefangener, ungültiger Vorname bekommt einen Hinweis am Feld. */
  const nameHint = name.trim() !== '' && !nameCheck.ok;
  const go = (): void => {
    const r = receiver.current;
    if (!view || !r || !result?.team || working || !nameCheck.ok) return;
    setWorking(true);
    setError('');
    const board = r.get().board;
    const full = { ...view, title: board.config?.title ?? view.title };
    void switchLive(view, board, game.id, result.team, nameCheck.name).then(
      (saved) => {
        stop();
        onLive(saved, `${viewerLinkPath(full)}/spiel/${saved.id}`);
      },
      () => {
        setWorking(false);
        setError('Live schalten hat nicht geklappt. Versuche es noch einmal.');
      },
    );
  };

  /**
   * FR-F14, Design-Check #118: der Ausweg steht abgesetzt vom Hauptbereich als ruhiger Textknopf (64 pt), damit er
   * nicht wie eine weitere Wahl aussieht; ist er die einzige Wahl (US5-S13), als Zweitknopf.
   */
  const localButton = (quiet: boolean) => (
    <button
      type="button"
      class={quiet ? 'btn btn--tall eltern-link__text-btn' : 'btn btn--secondary btn--tall'}
      data-testid="eltern-link-local"
      onClick={onLocalOnly}
    >
      Nur auf diesem Handy lassen
    </button>
  );
  const local = <div class="eltern-link__ausweg">{localButton(true)}</div>;
  const otherLink = (
    <button type="button" class="btn btn--secondary btn--tall" data-testid="eltern-link-other" onClick={other}>
      Anderen Link einfügen
    </button>
  );
  const message = (text: string, alert = true) => (
    <p
      class={alert ? 'eltern-link__msg eltern-link__msg--alert' : 'eltern-link__msg'}
      role={alert ? 'alert' : 'status'}
      data-testid="eltern-link-msg"
    >
      {text}
    </p>
  );

  /** FR-F08 (Design-Check #118): Erkannt-Karte in kurzen Zeilen, der Wert fett. */
  const card = (lines: CardLine[]) => (
    <div class="eltern-link__card" data-testid="eltern-link-erkannt">
      <p class="eltern-link__card-head t-label">ERKANNT</p>
      <dl class="eltern-link__lines">
        {lines.map(([label, value]) => (
          <div key={label} class="eltern-link__line" data-testid="eltern-link-zeile">
            <dt>{label}:</dt> <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );

  let title: preact.ComponentChildren = 'Eltern-Link einfügen';
  let body: preact.ComponentChildren;
  if (!view) {
    body = (
      <>
        <p class="sheet__subtitle" data-testid="eltern-link-anleitung">
          {INSTRUCTION}
        </p>
        {pasteMsg && message(pasteMsg)}
        {field && (
          <div class="field">
            <label class="field__label t-label" for="eltern-link-field">
              LINK FÜR ELTERN
            </label>
            <textarea
              id="eltern-link-field"
              class="textarea"
              rows={3}
              data-testid="eltern-link-field"
              placeholder="Link aus der Elterngruppe hier einfügen"
              value={text}
              onInput={(e) => {
                setText((e.target as HTMLTextAreaElement).value);
                setPasteMsg('');
              }}
            />
          </div>
        )}
        <button
          type="button"
          class="btn btn--primary btn--tall"
          data-testid="eltern-link-paste"
          onClick={() => void paste()}
        >
          Link einfügen
        </button>
        {local}
      </>
    );
  } else if (!result) {
    body = (
      <>
        {message(LINK_MESSAGES.checking, false)}
        {local}
      </>
    );
  } else {
    const c = result;
    const retry = (
      <button
        type="button"
        class="btn btn--primary btn--tall"
        data-testid="eltern-link-retry"
        onClick={() => setRound((n) => n + 1)}
      >
        Noch einmal prüfen
      </button>
    );
    switch (c.state) {
      case 'offline':
      case 'timeout':
        body = (
          <>
            {message(linkMessage(c))}
            {retry}
            {local}
          </>
        );
        break;
      case 'gone':
      case 'noKit':
        body = (
          <>
            {message(linkMessage(c))}
            {otherLink}
            {local}
          </>
        );
        break;
      case 'pick':
        body = (
          <>
            {card([spieltagLine(c.title, c.teams)])}
            <p class="eltern-link__question" id="eltern-link-pick-label">
              <strong>Für welche Mannschaft?</strong>
            </p>
            <div class="eltern-link__teams" role="group" aria-labelledby="eltern-link-pick-label">
              {c.choices.map((t) => (
                <button
                  key={t}
                  type="button"
                  class="btn btn--secondary btn--tall"
                  data-testid={`eltern-link-pick-${t}`}
                  onClick={() => setPick(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {local}
          </>
        );
        break;
      case 'busy': {
        const busy = c.busy as NonNullable<LinkCheck['busy']>;
        title = <Tagged parts={busyTitle(busy.who, c.team ?? '')} />;
        body = (
          <>
            <p class="sheet__subtitle" data-testid="eltern-link-busy">
              {busyText(busy, scoreLine(game))}
            </p>
            <button
              type="button"
              class="btn btn--primary btn--tall"
              data-testid="eltern-link-watch"
              onClick={() => {
                const r = receiver.current;
                const full = { ...view, title: r?.get().board.config?.title ?? view.title };
                stop();
                onOpen(viewerLinkPath(full));
              }}
            >
              Zuschauen
            </button>
            <button
              type="button"
              class="btn btn--secondary btn--tall"
              data-testid="eltern-link-force"
              onClick={() => setForce(true)}
            >
              Trotzdem live schalten
            </button>
            {local}
          </>
        );
        break;
      }
      case 'ready':
        body = (
          <>
            {card(
              recognizedLines({
                title: c.title,
                teams: c.teams,
                team: c.team ?? '',
                game,
                name: c.needsName ? (nameCheck.ok ? nameCheck.name : '') : (settings.tickerName ?? ''),
              }),
            )}
            {c.needsName && (
              <div class="field">
                <label class="field__label t-label" for="eltern-link-name">
                  VORNAME
                </label>
                <input
                  id="eltern-link-name"
                  class="input"
                  data-testid="eltern-link-name"
                  value={name}
                  maxLength={MAX_TICKER_NAME}
                  autocomplete="given-name"
                  placeholder="z. B. Paul"
                  aria-describedby={nameHint ? 'eltern-link-name-error eltern-link-name-help' : 'eltern-link-name-help'}
                  aria-invalid={nameHint ? 'true' : undefined}
                  onInput={(e) => setName(e.currentTarget.value)}
                />
                {nameHint && (
                  <p class="field__error" id="eltern-link-name-error" role="alert" data-testid="eltern-link-name-error">
                    {nameCheck.error}
                  </p>
                )}
                <p class="field__help" id="eltern-link-name-help">
                  Dein Vorname mit 2 bis 20 Zeichen, nicht den deines Kindes. Er bleibt auf diesem Handy gespeichert.
                </p>
              </div>
            )}
            {error && message(error)}
            <button
              type="button"
              class="btn btn--primary btn--tall"
              data-testid="eltern-link-go"
              disabled={!nameCheck.ok || working}
              aria-busy={working ? 'true' : undefined}
              onClick={go}
            >
              {working ? 'Schalte live …' : 'Live schalten'}
            </button>
            {known && view.topic === known.topic && otherLink}
            {local}
          </>
        );
        break;
      default:
        // "teamOff", "allOff" (US5-S13): nur der Ausweg.
        body = (
          <>
            {message(linkMessage(c))}
            {localButton(false)}
          </>
        );
    }
  }

  return (
    <div class="overlay overlay--bottom">
      <div class="overlay__backdrop" onClick={onClose} />
      <div
        class="sheet eltern-link"
        role="dialog"
        aria-modal="true"
        aria-labelledby="eltern-link-sheet-title"
        data-testid="eltern-link-sheet"
        data-state={view ? (result?.state ?? 'checking') : 'start'}
      >
        <h2 id="eltern-link-sheet-title" class="sheet__title" data-testid="eltern-link-sheet-title">
          {title}
        </h2>
        {body}
        <button type="button" class="btn btn--quiet" data-testid="eltern-link-close" onClick={onClose}>
          Schließen
        </button>
      </div>
    </div>
  );
}
