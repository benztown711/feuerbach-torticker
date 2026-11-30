import { useEffect, useMemo, useState } from 'preact/hooks';
import { allowedTeams } from '../../domain/live-parent';
import { parseLinkPath } from '../../domain/live-link';
import { shortTeamName } from '../../domain/team-name';
import type { Schema, Venue } from '../../domain/types';
import { newReceiver, type ReceiverState } from '../../platform/live-receiver';
import { canTick } from '../../platform/parent-ticker';
import { navigate } from '../router';
import { useTickerStart } from './spieltag/use-ticker-start';

/**
 * Spec 024 US3: "Neues Spiel" in der Eltern-Fassung (Nachholspiel ohne Spielplan). Nur Mannschaften, für die Eltern
 * tickern dürfen; ohne Spielplan und ohne "Live aufs Dashboard" (immer live). Spec 027 US2-S11, FR-T14: ohne
 * Namensfrage vorab; "Weiter zum Anpfiff" öffnet das Tickern-Blatt (Name, "tickert bereits" mit "Trotzdem neues
 * Spiel", Schutz vor Doppelstart).
 */

const SCHEMAS: Schema[] = [
  { sections: 2, sectionMinutes: 20 },
  { sections: 2, sectionMinutes: 25 },
  { sections: 2, sectionMinutes: 30 },
  { sections: 3, sectionMinutes: 15 },
];
const label = (s: Schema): string => `${s.sections} × ${s.sectionMinutes}`;

export function ParentNewScreen({ data }: { data: string }) {
  const link = useMemo(() => parseLinkPath(`/live/${data}`), [data]);
  const back = `/live/${data}`;
  const view = link.kind === 'view' ? link.view : null;
  const receiver = useMemo(() => (view ? newReceiver(view) : null), [data]);
  const [state, setState] = useState<ReceiverState | null>(() => receiver?.get() ?? null);
  useEffect(() => {
    if (!receiver) return;
    const off = receiver.onChange(() => setState(receiver.get()));
    receiver.start();
    return () => {
      off();
      receiver.stop();
    };
  }, [receiver]);
  const start = useTickerStart({ view, state, parentPath: back });
  const board = state?.board;
  const teams = board ? allowedTeams(board.config).filter((t) => canTick(board, t)) : [];
  const [team, setTeam] = useState<string | null>(null);
  const chosen = team ?? (teams.length === 1 ? teams[0]! : null);
  const [opponent, setOpponent] = useState('');
  const [venue, setVenue] = useState<Venue>('home');
  const [schema, setSchema] = useState<Schema>(SCHEMAS[1]!);
  const [late, setLate] = useState(false);

  if (!view || !receiver || !state || !board) {
    return (
      <main class="page" data-testid="parent-new-invalid">
        <p class="hint">Dieser Link ist nicht gültig. Bitte den ganzen Link aus der Elterngruppe öffnen.</p>
      </main>
    );
  }
  const detail = (key: string) => (board.config?.m ?? []).find(([k]) => k === key);
  const ready = chosen !== null && opponent.trim() !== '';
  const submit = (): void => {
    if (!ready || !chosen) return;
    start.open({ kind: 'self', input: { team: chosen, opponent, venue, schema }, late });
  };

  return (
    <main class="page" data-testid="parent-new">
      <header class="topbar">
        <button type="button" class="icon-btn" aria-label="Zum Spieltag" onClick={() => navigate(back)}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" class="icon">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 class="topbar__title t-zwischentitel">Neues Spiel</h1>
      </header>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <section class="card" aria-labelledby="pn-team">
          <h2 id="pn-team" class="t-label card__title">
            MANNSCHAFT
          </h2>
          <div class="chips" role="group" aria-labelledby="pn-team">
            {teams.map((t) => (
              <button
                type="button"
                key={t}
                class="chip chip--wide"
                aria-pressed={t === chosen}
                data-testid={`parent-team-${t}`}
                onClick={() => setTeam(t)}
              >
                {shortTeamName(detail(t)?.[1] ?? t)}
              </button>
            ))}
          </div>
          <p class="field__help" data-testid="parent-teams-help">
            {teams.length > 0
              ? 'Nur Mannschaften, für die Eltern tickern dürfen.'
              : 'Noch keine Verbindung zum Live-Spieltag, oder die Trainer haben das Tickern für Eltern ausgeschaltet.'}
          </p>
        </section>
        <section class="card" aria-labelledby="pn-match">
          <h2 id="pn-match" class="t-label card__title">
            BEGEGNUNG
          </h2>
          <div class="field">
            <label class="field__label t-label" for="pn-opponent">
              GEGNER
            </label>
            <input
              id="pn-opponent"
              class="input"
              data-testid="parent-opponent"
              value={opponent}
              maxLength={40}
              autocomplete="off"
              placeholder="z. B. SV Beispielstadt"
              onInput={(e) => setOpponent(e.currentTarget.value)}
            />
          </div>
          <div class="chips" role="group" aria-label="Heim oder Gast">
            {(['home', 'away'] as Venue[]).map((v) => (
              <button
                type="button"
                key={v}
                class="chip chip--wide"
                aria-pressed={venue === v}
                data-testid={`parent-venue-${v}`}
                onClick={() => setVenue(v)}
              >
                {v === 'home' ? 'Wir sind Heim' : 'Wir sind Gast'}
              </button>
            ))}
          </div>
          <p class="field__help">Trikots kannst du im Spiel über „…“ → „Trikots ändern“ anpassen.</p>
        </section>
        <section class="card" aria-labelledby="pn-time">
          <h2 id="pn-time" class="t-label card__title">
            SPIELZEIT
          </h2>
          <div class="chips" role="group" aria-labelledby="pn-time">
            {SCHEMAS.map((sc) => (
              <button
                type="button"
                key={label(sc)}
                class="chip"
                aria-pressed={label(sc) === label(schema)}
                data-testid={`parent-schema-${sc.sections}x${sc.sectionMinutes}`}
                onClick={() => setSchema(sc)}
              >
                {label(sc)}
              </button>
            ))}
          </div>
          <div class="switch-row">
            <div class="switch-row__text">
              <span class="switch-row__title" id="pn-late">
                Spiel läuft schon
              </span>
              <p class="switch-row__help">Abschnitt, Restzeit und Spielstand gleich danach einstellen.</p>
            </div>
            <button
              type="button"
              class="switch"
              role="switch"
              aria-checked={late}
              aria-labelledby="pn-late"
              data-testid="parent-late"
              onClick={() => setLate(!late)}
            />
          </div>
        </section>
        <div class="form__bar">
          <p class="field__help" data-testid="parent-go-help">
            Das Spiel steht gleich live im Spieltag.
          </p>
          <button type="submit" class="btn btn--primary btn--large" data-testid="parent-go" disabled={!ready}>
            Weiter zum Anpfiff
          </button>
        </div>
      </form>
      {start.node}
    </main>
  );
}
