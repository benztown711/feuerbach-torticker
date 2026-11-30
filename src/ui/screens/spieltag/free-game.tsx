import type { FreeGameState } from '../../../domain/free-game';
import { NO_NET_TEXT } from '../../components/ticker-start-sheet';

/**
 * Spec 027 US1 (FR-T01 bis FR-T03): Block "Noch niemand tickert" unter der Tafel eines freien Planspiels und der
 * Hauptknopf "Ich tickere dieses Spiel" am unteren Rand (bleibt stehen, der Block scrollt). Ohne Eltern-Tickern
 * bzw. ohne Netz ein Hinweis statt des Knopfs.
 */

export function FreeGameBlock({ state, team }: { state: Exclude<FreeGameState, 'none'>; team: string }) {
  const text =
    state === 'off'
      ? `Eltern-Tickern für ${team} ist aus. Sprich einen Trainer an.`
      : state === 'offline'
        ? NO_NET_TEXT
        : 'Bist du in der Halle? Dann trag die Tore ein. Alle mit dem Link sehen sie im Spieltag.';
  return (
    <section class="free-game" data-testid="free-game" data-state={state} aria-labelledby="free-game-title">
      <h2 class="free-game__title" id="free-game-title">
        Noch niemand tickert
      </h2>
      <p class="free-game__text" data-testid="free-game-text">
        {text}
      </p>
    </section>
  );
}

export function FreeGameTick({ onTick }: { onTick: () => void }) {
  return (
    <div class="free-game__bar">
      <button type="button" class="btn free-game__tick" data-testid="free-game-tick" onClick={onTick}>
        Ich tickere dieses Spiel
      </button>
    </div>
  );
}
