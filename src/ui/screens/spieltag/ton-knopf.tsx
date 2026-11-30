import { useState } from 'preact/hooks';
import { audioReady, playGoalSignal, unlockAudio } from '../../../platform/signal';

/** Spec 020 FR-E25: "Ton bei Toren" auf diesem Gerät merken (nur Eltern-Ansicht); Fehler (privates Surfen) egal. */
const GOAL_SOUND = 'torticker-goal-sound';

export function savedGoalSound(): boolean {
  try {
    return window.localStorage.getItem(GOAL_SOUND) === '1';
  } catch {
    return false;
  }
}

export function saveGoalSound(on: boolean): void {
  try {
    window.localStorage.setItem(GOAL_SOUND, on ? '1' : '0');
  } catch {
    // Speicher gesperrt: der Schalter gilt nur bis zum Neuladen.
  }
}

/**
 * Spec 026 US6, FR-W27, R-W6: Knopf "Ton" im Kopf statt des Schalters "Ton bei Toren". Gleicher Speicherschlüssel wie
 * bisher (`torticker-goal-sound`), damit ein gemerktes "Ton bei Toren" weiter gilt (F21).
 *
 * Angezeigt wird "Ton an", solange die Wahl "an" ist und der Browser den Ton freigegeben hat; ein gesperrter Ton
 * (nach Neuladen, iOS) zeigt ehrlich "Ton aus", die gemerkte Wahl bleibt "an".
 */
export function useTon() {
  const [on, setOn] = useState(savedGoalSound);
  const [, refresh] = useState(0);
  // Nach dem Abspielen neu zeichnen, damit der Knopf sofort den neuen Zustand zeigt (nicht erst mit dem Sekundentakt).
  const settle = (task: Promise<void>): void => void task.then(() => refresh((n) => n + 1));
  const set = (next: boolean): void => {
    setOn(next);
    saveGoalSound(next);
  };
  /** Probeton, der zugleich freischaltet; lehnt der Browser ab, wird "aus" gemerkt (Anzeige und Wahl bleiben gleich). */
  const trial = (): void =>
    settle(
      playGoalSignal().then(() => {
        if (!audioReady()) set(false);
      }),
    );
  return {
    /** Gemerkte Wahl: steuert den Ton bei Toren. */
    on,
    /** Angezeigter Zustand (F21). */
    shown: on && audioReady(),
    /** US6-S2, S4, S6: einschalten mit Probeton, ausschalten, bei gesperrtem Ton freischalten mit Probeton. */
    toggle: (): void => {
      if (!on) {
        set(true);
        trial();
      } else if (audioReady()) set(false);
      else trial();
    },
    /** US6-S6: Berührung irgendwo auf der Seite schaltet einen gesperrten Ton frei (ohne Probeton). */
    unlock: (): void => {
      if (on && !audioReady()) settle(unlockAudio());
    },
  };
}

/** Tipp nur hier verarbeiten, nicht zusätzlich auf der Seite (FR-E26): sonst schaltet die Berührung zuerst frei. */
const stop = (e: Event): void => e.stopPropagation();

export function TonKnopf({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      class="spieltag-kopf__btn spieltag-kopf__ton"
      role="switch"
      aria-checked={shown}
      data-testid="ton"
      onClick={(e) => {
        stop(e);
        onToggle();
      }}
      onTouchEnd={stop}
    >
      <svg class="spieltag-kopf__icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11 5 6 9H2v6h4l5 4z" class={shown ? 'spieltag-kopf__fill' : undefined} />
        {shown ? <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /> : <path d="m22 9-6 6M16 9l6 6" />}
      </svg>
      {/* Name "Ton"; "an" bzw. "aus" sagt der Schalter selbst an (US6-S7). */}
      <span>
        Ton <span aria-hidden="true">{shown ? 'an' : 'aus'}</span>
      </span>
    </button>
  );
}
