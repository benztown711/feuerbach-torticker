import { useState } from 'preact/hooks';
import type { SpielplanView } from '../../../domain/spieltag';

/**
 * Spec 026 US5-S7, F17: Abschnitt "Spielplan" am Ende, beim Öffnen zugeklappt; Tage ab morgen, gefiltert, "abgesagt"
 * wie Spec 015 FR-P29. "Vergangene Spiele" gibt es nicht mehr ("Vorbei" zeigt sie). Fehlt der Plan, fehlt der Abschnitt.
 */
export function SpielplanAbschnitt({ plan }: { plan: SpielplanView }) {
  const [open, setOpen] = useState(false);
  if (plan.days.length === 0) return null;
  return (
    <section class="spielplan" data-testid="spielplan" aria-labelledby="spielplan-titel">
      <h2 class="spielplan__title" id="spielplan-titel">
        <button
          type="button"
          class="spielplan__toggle"
          data-testid="spielplan-toggle"
          aria-expanded={open}
          aria-controls="spielplan-inhalt"
          onClick={() => setOpen(!open)}
        >
          <span>Spielplan</span>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" class="spielplan__chev">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h2>
      {open && (
        <div class="spielplan__body" id="spielplan-inhalt">
          {plan.days.map((d) => (
            <section key={d.date} class="spielplan__tag" data-testid={`spielplan-tag-${d.date}`}>
              <h3 class="spielplan__datum">{d.head}</h3>
              <ul class="spielplan__list">
                {d.rows.map((r) => (
                  <li
                    key={r.id}
                    class={`spielplan__row${r.cancelled ? ' spielplan__row--off' : ''}`}
                    data-testid={`spielplan-zeile-${r.id}`}
                  >
                    <span class="spielplan__zeit">{r.lead}</span>
                    <span class="spielplan__text">
                      <strong>{r.title}</strong>
                      {r.detail && <span class="spielplan__detail">{r.detail}</span>}
                    </span>
                    {r.state && <span class="spielplan__state">{r.state}</span>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
