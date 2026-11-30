import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Player, Scorer } from '../../domain/types';

interface Props {
  /** Schritt 1 "scorer" (Torschütze), Schritt 2 "assist" (Vorlage); Testkennungen wie `ScorerPicker`. */
  kind: 'scorer' | 'assist';
  /** Kopfzeile "Tor für Feuerbach E1 · 1:0". */
  head: string;
  /** Minute rechts in der Kopfzeile ("4'"); leer = ohne. */
  minute: string;
  /** Frage, bei Schritt 2 "Torschütze: Max · Wer hat vorgelegt?". */
  question: string;
  /** Ganzer Kader in der Reihenfolge nach Spec 013. */
  players: Player[];
  /** Schritt 2: der Torschütze bleibt als gesperrte Zelle an seinem Platz (Raster positionsstabil). */
  blocked?: (p: Player) => boolean;
  onPick: (scorer: Scorer) => void;
  onClose: () => void;
  /** Nur direkt nach dem Tor: verbleibende Sekunden; fehlt = Korrektur aus der Torliste (FR-T28). */
  countdown?: number;
  /** Spec 021 FR-W10: über den Tor-Knöpfen angedockt (ohne Abdunkler); sonst ein Blatt. */
  docked?: boolean;
  /** Nur im Feld: "Rückgängig" in der Kopfzeile, solange das Tor zurückzunehmen ist (FR-T18). */
  onUndo?: () => void;
}

const SKIP = { scorer: 'Weiß nicht', assist: 'Keine / weiß nicht' };

/**
 * Spec 027 US3 (FR-T17 bis FR-T28, R-T3, R-T4): Torschütze und Vorlage auf Eltern-Handys. Raster mit dem ganzen
 * Kader in drei Spalten (Knöpfe mindestens 64 pt, Nummer klein über dem Namen), Fußzeile "Weiß nicht" und
 * "Eigentor Gegner" bzw. "Keine / weiß nicht". Angedockt über den Tor-Knöpfen ohne Abdunkler; aus der Torliste als
 * Blatt mit Abdunkler und "Abbrechen". Die Trainer-Auswahl (`ScorerPicker`) bleibt unberührt.
 */
export function ParentPicker({
  kind,
  head,
  minute,
  question,
  players,
  blocked = () => false,
  onPick,
  onClose,
  countdown,
  onUndo,
  docked = false,
}: Props) {
  const quick = countdown !== undefined;
  const grid = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(3);
  const [more, setMore] = useState(0);
  const titleId = `${kind}-title`;

  // FR-T26: so viele Spalten (3, 2, 1), dass jeder Name in einer Zeile steht (kein Umbruch mitten im Wort).
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el || cols === 1) return;
    // Zu breit (ein Wort passt nicht) oder umbrochen (mehr als eine Zeile hoch).
    const tooWide = [...el.querySelectorAll<HTMLElement>('.pp__name')].some(
      (n) => n.scrollWidth > n.clientWidth + 1 || n.offsetHeight > 1.5 * parseFloat(getComputedStyle(n).lineHeight),
    );
    if (tooWide) setCols(cols - 1);
  }, [cols, players]);

  // FR-T25, R-T4: Passt das Raster nicht, ist die unterste sichtbare Reihe angeschnitten, und darunter steht, wie
  // viele Namen beim Öffnen nicht ganz sichtbar sind (Zahl eingefroren, nur im Feld).
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el || !docked) return;
    el.style.maxHeight = '';
    if (el.scrollHeight <= el.clientHeight + 1) {
      setMore(0);
      return;
    }
    const first = el.firstElementChild as HTMLElement | null;
    const row = first ? first.offsetHeight : 0;
    const gap = parseFloat(getComputedStyle(el).rowGap) || 0;
    if (row > 0) {
      const k = Math.floor((el.clientHeight + gap) / (row + gap));
      const whole = Math.max(1, k * (row + gap) + row / 2 <= el.clientHeight ? k : k - 1);
      el.style.maxHeight = `${whole * (row + gap) + row / 2}px`;
    }
    const bottom = el.getBoundingClientRect().bottom;
    setMore([...el.children].filter((c) => c.getBoundingClientRect().bottom > bottom + 1).length);
  }, [docked, cols]);

  const skip = SKIP[kind];
  const panel = (
    <div
      class={docked ? 'sheet pp pp--dock' : 'sheet pp'}
      role="dialog"
      aria-modal={docked ? undefined : 'true'}
      aria-labelledby={titleId}
      data-testid={`${kind}-picker`}
    >
      {/* Reicht die Höhe nicht einmal für eine Reihe (große Schrift), scrollt dieser Teil; die Fußzeile bleibt. */}
      <div class="pp__main">
        <div class="pp__head">
          <h2 id={titleId} class="pp__title">
            {head}
          </h2>
          {minute && <span class="pp__minute">{minute}</span>}
          {onUndo && (
            <button type="button" class="btn pp__undo" data-testid="btn-undo" onClick={onUndo}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" class="icon">
                <path d="M9 14 4 9l5-5" />
                <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
              </svg>
              Rückgängig
            </button>
          )}
        </div>
        <p class="pp__question" data-testid="pick-question">
          {question}
        </p>
        <div
          ref={grid}
          class={`pp__grid pp__grid--${cols}`}
          role="group"
          aria-label={kind === 'scorer' ? 'Torschütze' : 'Vorlage'}
          data-testid="pick-grid"
        >
          {players.map((p) => {
            const off = blocked(p);
            return (
              <button
                type="button"
                key={p.id}
                class={off ? 'pp__option pp__option--off' : 'pp__option'}
                data-testid={`${kind}-option-${p.id}`}
                {...(off ? { 'aria-disabled': 'true' as const } : {})}
                onClick={() => {
                  if (!off) onPick({ kind: 'player', playerId: p.id });
                }}
              >
                {/* Sichtbarer Text = zugänglicher Name "7 Max" (Leerzeichen trennt die Zeilen). */}
                {p.number !== null && <span class="pp__number">{p.number}</span>}
                {p.number !== null && ' '}
                <span class="pp__name">{p.name}</span>
              </button>
            );
          })}
        </div>
        {more > 0 && (
          <p class="pp__more" data-testid="pick-more">
            und {more} weitere · nach unten wischen
          </p>
        )}
      </div>
      <div class={kind === 'scorer' ? 'pp__foot' : 'pp__foot pp__foot--single'}>
        <button
          type="button"
          class="pp__option pp__option--quiet"
          data-testid={quick ? `${kind}-skip` : `${kind}-clear`}
          onClick={quick ? onClose : () => onPick(null)}
        >
          {/* Geschütztes Leerzeichen: "(8 s)" bricht nie. */}
          {quick ? `${skip} (${countdown}\u00a0s)` : skip}
        </button>
        {kind === 'scorer' && (
          <button
            type="button"
            class="pp__option pp__option--quiet"
            data-testid="scorer-own-goal"
            onClick={() => onPick({ kind: 'ownGoal' })}
          >
            Eigentor Gegner
          </button>
        )}
      </div>
      {!quick && (
        <button type="button" class="btn btn--quiet" onClick={onClose}>
          Abbrechen
        </button>
      )}
    </div>
  );
  if (docked) return panel;
  return (
    <div class="overlay overlay--bottom">
      <div class="overlay__backdrop" onClick={onClose} />
      {panel}
    </div>
  );
}
