import { addGoalAt, minuteOptions, setGoalMinute } from '../../domain/corrections';
import { formatTime } from '../../domain/format';
import {
  canHaveAssist,
  goalRows,
  goalWho,
  removeGoal,
  restoreGoal,
  scorerLabel,
  scorerPlayerId,
  setAssist,
  setPenalty,
  setScorer,
} from '../../domain/goals';
import { formatMinute } from '../../domain/minute';
import { activePlayers, otherPlayers, squadPlayers } from '../../domain/roster';
import { shortTeamName } from '../../domain/team-name';
import type { Game, Player, Scorer, Settings, Side } from '../../domain/types';
import { Confirm } from './confirm';
import { ASSIST_MS, PICKER_MS, type EditStep } from './goal-steps';
import { ParentPicker } from './parent-picker';
import { ScorerPicker } from './scorer-picker';
import { Sheet } from './sheet';
import { TeamMark } from './team-mark';

/** Spec 012 FR-S11: Auswahl der gespielten Minuten (Wert = Bezeichnung wie "25+1'"). */
function MinuteSelect(p: { id: string; options: { label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div class="field">
      <label class="field__label t-label" for={p.id}>
        MINUTE
      </label>
      <select
        id={p.id}
        class="select"
        data-testid={p.id}
        value={p.value}
        onChange={(e) => p.onChange(e.currentTarget.value)}
      >
        {p.options.map((o) => (
          <option key={o.label} value={o.label}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface Props {
  game: Game;
  players: Player[];
  settings: Settings | null;
  step: EditStep | null;
  onStep: (step: EditStep | null) => void;
  /** Neuester Stand für Handler: schnelle Taps hintereinander dürfen sich nicht überschreiben. */
  cur: () => Game;
  update: (game: Game) => void;
  now: number;
  /** Nur Spielbildschirm: "Rückgängig" in der Schnellauswahl, solange das Tor noch zurückzunehmen ist. */
  undoGoalId?: string | undefined;
  onUndo?: (goalId: string) => void;
  /**
   * Spec 021 FR-W10: Die Seite dockt die Schnellauswahl über den Tor-Knöpfen an. Ohne Andocken (z. B. im
   * Elfmeterschießen ohne Tor-Knöpfe) erscheint sie als Blatt mit Abdunkler, Countdown bleibt.
   */
  docked?: boolean;
  /** Spec 027 US3: Eltern-Handy, Torschütze und Vorlage im Eltern-Raster (`ParentPicker`). */
  parent?: boolean;
}

export function GoalEditor({
  game,
  players,
  settings,
  step,
  onStep,
  cur,
  update,
  now,
  undoGoalId,
  onUndo,
  docked = false,
  parent = false,
}: Props) {
  if (!step) return null;
  const goalOf = (id: string) => game.goals.find((g) => g.id === id);
  const close = (): void => onStep(null);
  const [homeSide, awaySide]: [Side, Side] = game.venue === 'home' ? ['own', 'opp'] : ['opp', 'own'];
  const buttonName = (side: Side): string => (side === 'own' ? shortTeamName(game.ownTeam) : game.opponent);
  const colorOf = (side: Side): string => (side === 'own' ? game.ownColor : game.oppColor);

  if (step.kind === 'add') {
    const options = minuteOptions(game, now);
    const save = (): void => {
      const t = Date.now();
      const opt = minuteOptions(cur(), t).find((o) => o.label === step.label);
      if (!opt) return;
      const r = addGoalAt(cur(), step.side, opt, t, () => globalThis.crypto.randomUUID());
      update(r.game);
      // FR-S10: eigenes Tor mit Kader: Torschützen-Auswahl ohne Countdown.
      onStep(step.side === 'own' && activePlayers(players).length > 0 ? { kind: 'scorer', goalId: r.goal.id } : null);
    };
    return (
      <Sheet title="Tor nachtragen" testId="add-goal-sheet" onClose={close}>
        <div class="chips" role="group" aria-label="Mannschaft">
          {[homeSide, awaySide].map((side) => (
            <button
              type="button"
              key={side}
              class="chip chip--wide add-goal__side"
              aria-pressed={step.side === side}
              data-testid={`add-goal-side-${side}`}
              onClick={() => onStep({ ...step, side })}
            >
              <TeamMark colorId={colorOf(side)} />
              {buttonName(side)}
            </button>
          ))}
        </div>
        <MinuteSelect
          id="add-goal-minute"
          options={options}
          value={step.label}
          onChange={(label) => onStep({ ...step, label })}
        />
        <p class="field__help">Nur gespielte Minuten. Die Uhr bleibt, wie sie ist.</p>
        <button type="button" class="btn btn--primary" data-testid="add-goal-save" onClick={save}>
          Eintragen
        </button>
      </Sheet>
    );
  }

  const goal = goalOf(step.goalId);
  if (!goal) return null;

  if (step.kind === 'goal') {
    return (
      <Sheet
        title={`${goal.beforeTicker ? 'Vor Tickerbeginn:' : formatMinute(goal.minute, goal.stoppage)} ${goalWho(game, goal, players)}`}
        subtitle={`${goal.beforeTicker ? 'Minute unbekannt' : `erfasst um ${formatTime(goal.at)} Uhr`}${goal.deletedAt !== null ? ' · entfernt' : ''}`}
        testId="goal-actions"
        onClose={close}
      >
        {goal.deletedAt === null && (
          <div class="chips" role="group" aria-label="Kennzeichen">
            <button
              type="button"
              class="chip"
              aria-pressed={!!goal.penalty}
              data-testid="goal-penalty"
              onClick={() => update(setPenalty(cur(), goal.id, !goal.penalty))}
            >
              Elfmeter
            </button>
          </div>
        )}
        {goal.deletedAt === null ? (
          <button
            type="button"
            class="btn btn--primary"
            data-testid="goal-remove"
            onClick={() => onStep({ kind: 'remove', goalId: goal.id })}
          >
            Tor entfernen
          </button>
        ) : (
          <button
            type="button"
            class="btn btn--primary"
            data-testid="goal-restore"
            onClick={() => {
              update(restoreGoal(cur(), goal.id));
              close();
            }}
          >
            Tor wiederherstellen
          </button>
        )}
        <button
          type="button"
          class="btn btn--secondary"
          data-testid="goal-edit-scorer"
          onClick={() =>
            onStep(
              goal.side === 'own'
                ? { kind: 'scorer', goalId: goal.id }
                : { kind: 'text', goalId: goal.id, value: goal.scorer?.kind === 'text' ? goal.scorer.text : '' },
            )
          }
        >
          Torschütze ändern
        </button>
        {goal.deletedAt === null && (
          <button
            type="button"
            class="btn btn--secondary"
            data-testid="goal-edit-minute"
            onClick={() => onStep({ kind: 'minute', goalId: goal.id, label: formatMinute(goal.minute, goal.stoppage) })}
          >
            Minute ändern
          </button>
        )}
        {settings?.features.assists && goal.deletedAt === null && canHaveAssist(goal, parent) && (
          <button
            type="button"
            class="btn btn--secondary"
            data-testid="goal-edit-assist"
            onClick={() => onStep({ kind: 'assist', goalId: goal.id })}
          >
            Vorlage ändern
          </button>
        )}
      </Sheet>
    );
  }

  if (step.kind === 'remove') {
    return (
      <Confirm
        title="Tor wirklich entfernen?"
        text="Es zählt nicht mehr, bleibt durchgestrichen in der Liste und lässt sich wiederherstellen."
        yesLabel="Entfernen"
        onYes={() => {
          update(removeGoal(cur(), goal.id, Date.now()));
          close();
        }}
        onNo={() => onStep({ kind: 'goal', goalId: goal.id })}
      />
    );
  }

  if (step.kind === 'scorer' || step.kind === 'assist') {
    const { until } = step;
    // Abgelaufene Schnellauswahl: zu (die Seite setzt den Schritt zurück).
    if (until !== undefined && now >= until) return null;
    // Spec 013 FR-K05: Reihenfolge aus den Einstellungen; Spec 009 FR-V02: bei der Vorlage ohne den Torschützen.
    const sort = settings?.rosterSort ?? 'name';
    // Spec 027 R-T2: Auf Eltern-Handys steht der Torschütze als Text (Name aus der Kader-Kopie).
    const notScorer = (p: Player): boolean =>
      step.kind !== 'assist' ||
      (scorerPlayerId(goal) !== p.id && !(goal.scorer?.kind === 'text' && goal.scorer.text === p.name));
    const pick = (scorer: Scorer): void => {
      if (step.kind === 'assist') {
        update(setAssist(cur(), goal.id, scorer?.kind === 'player' ? scorer.playerId : null));
        close();
        return;
      }
      const next = setScorer(cur(), goal.id, scorer);
      update(next);
      // Spec 009 FR-V02, FR-V03: in der Schnellauswahl mit Schalter "Vorlagen" folgt "Vorlage von?".
      const g = next.goals.find((x) => x.id === goal.id);
      if (until !== undefined && settings?.features.assists && g && canHaveAssist(g, parent))
        onStep({ kind: 'assist', goalId: goal.id, until: Date.now() + ASSIST_MS });
      else close();
    };
    const countdown =
      until !== undefined
        ? // `now` läuft im 250-ms-Takt bis zu einem Takt nach: nie mehr als 8 bzw. 5 s anzeigen.
          Math.min(
            (step.kind === 'scorer' ? PICKER_MS : ASSIST_MS) / 1000,
            Math.max(1, Math.ceil((until - now) / 1000)),
          )
        : undefined;
    const undoProp = until !== undefined && onUndo && undoGoalId === goal.id ? { onUndo: () => onUndo(goal.id) } : {};
    if (parent) {
      const at = goalRows(game).find((r) => r.goal.id === goal.id)?.score ?? '';
      return (
        <ParentPicker
          key={`${step.kind}-${goal.id}`}
          kind={step.kind}
          head={`Tor für ${shortTeamName(game.ownTeam)}${at ? ` · ${at}` : ''}`}
          minute={goal.beforeTicker ? '' : formatMinute(goal.minute, goal.stoppage)}
          question={
            step.kind === 'assist'
              ? `Torschütze: ${scorerLabel(goal, players)} · Wer hat vorgelegt?`
              : 'Wer hat getroffen?'
          }
          players={squadPlayers(players, game.squad, sort)}
          blocked={(p) => !notScorer(p)}
          onPick={pick}
          onClose={close}
          docked={docked && until !== undefined}
          {...(countdown !== undefined ? { countdown, ...undoProp } : {})}
        />
      );
    }
    return (
      <ScorerPicker
        // Neuer Schritt oder neues Tor (Spec 021 FR-W11), neuer Zustand ("Andere …" wieder zu).
        key={`${step.kind}-${goal.id}`}
        kind={step.kind}
        subtitle={`${goal.beforeTicker ? 'Tor vor Tickerbeginn' : `Tor in Minute ${formatMinute(goal.minute, goal.stoppage)}`}${
          step.kind === 'assist' ? ` · ${scorerLabel(goal, players)}` : ''
        }`}
        squad={squadPlayers(players, game.squad, sort).filter(notScorer)}
        others={otherPlayers(players, game.squad, sort).filter(notScorer)}
        onPick={pick}
        onClose={close}
        docked={docked && until !== undefined}
        {...(countdown !== undefined ? { countdown, ...undoProp } : {})}
      />
    );
  }

  if (step.kind === 'text') {
    return (
      <Sheet title="Torschütze Gegner" testId="scorer-text" onClose={close}>
        <form
          class="scorer-text"
          onSubmit={(e) => {
            e.preventDefault();
            update(setScorer(cur(), goal.id, { kind: 'text', text: step.value }));
            close();
          }}
        >
          <label class="visually-hidden" for="scorer-text-input">
            Torschütze des Gegners
          </label>
          <input
            id="scorer-text-input"
            class="input"
            data-testid="scorer-text-input"
            value={step.value}
            maxLength={30}
            autocomplete="off"
            placeholder="Name oder Rückennummer"
            onInput={(e) => onStep({ ...step, value: e.currentTarget.value })}
          />
          <div class="button-row">
            <button
              type="button"
              class="btn btn--secondary"
              data-testid="scorer-text-clear"
              onClick={() => {
                update(setScorer(cur(), goal.id, null));
                close();
              }}
            >
              Ohne Torschütze
            </button>
            <button type="submit" class="btn btn--primary" data-testid="scorer-text-save">
              Speichern
            </button>
          </div>
        </form>
      </Sheet>
    );
  }

  // step.kind === 'minute'
  const save = (): void => {
    const t = Date.now();
    const current = cur().goals.find((g) => g.id === goal.id);
    const opt = minuteOptions(cur(), t).find((o) => o.label === step.label);
    // Unveränderte Minute: nichts tun, damit Tore derselben Minute ihre Reihenfolge behalten.
    // Spec 023 R-J3: ein Tor vor Tickerbeginn bekommt seine Minute, auch wenn sie gleich lautet.
    const same = current && !current.beforeTicker && formatMinute(current.minute, current.stoppage) === step.label;
    if (opt && !same) update(setGoalMinute(cur(), goal.id, opt, t));
    close();
  };
  return (
    <Sheet title="Minute ändern" subtitle={`Tor ${goalWho(game, goal, players)}`} testId="minute-sheet" onClose={close}>
      <MinuteSelect
        id="goal-minute-select"
        options={minuteOptions(game, now)}
        value={step.label}
        onChange={(label) => onStep({ ...step, label })}
      />
      <button type="button" class="btn btn--primary" data-testid="goal-minute-save" onClick={save}>
        Übernehmen
      </button>
    </Sheet>
  );
}

// Spec 023: Blätter "Spiel läuft schon" und "Uhr korrigieren" im selben nachgeladenen Teil (Bundle-Budget).
export {
  ClockFixSheet,
  joinGame,
  lateDraft,
  lateInput,
  LateStartSheet,
  lateSummary,
  setRest,
} from './late-start-sheet';
