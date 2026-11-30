import { TonKnopf } from './ton-knopf';

const base = import.meta.env.BASE_URL;

/**
 * Spec 026 US1-S1, US6-S1, FR-W03: Kopf des Eltern-Spieltags mit Wappen, "Spieltag", Datum (und geändertem Titel), Ton,
 * Teilen und Hilfe als Knöpfe (mindestens 64 × 64 pt). Der Kopf darf zweizeilig werden, nichts verschwindet (US1-S5).
 */
export function SpieltagKopf({
  date,
  title,
  helpHref,
  ton,
  onShare,
}: {
  date: string;
  title: string | null;
  helpHref: string;
  ton: { shown: boolean; onToggle: () => void };
  onShare: () => void;
}) {
  return (
    <header class="spieltag-kopf" data-testid="spieltag-kopf">
      <div class="spieltag-kopf__text">
        <img
          class="spieltag-kopf__wappen"
          src={`${base}brand/wappen.svg`}
          alt="Wappen der Sportvg Feuerbach"
          width={26}
          height={31}
        />
        <div>
          <h1 class="spieltag-kopf__title">Spieltag</h1>
          <p class="spieltag-kopf__date" data-testid="spieltag-datum">
            {title ? `${date} · ${title}` : date}
          </p>
        </div>
      </div>
      <div class="spieltag-kopf__actions">
        <TonKnopf shown={ton.shown} onToggle={ton.onToggle} />
        <button type="button" class="spieltag-kopf__btn" data-testid="kopf-teilen" onClick={onShare}>
          <svg class="spieltag-kopf__icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3v12M8 7l4-4 4 4M6 11H4v10h16V11h-2" />
          </svg>
          <span>Teilen</span>
        </button>
        <a class="spieltag-kopf__btn" href={`#${helpHref}`} data-testid="kopf-hilfe">
          <svg class="spieltag-kopf__icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.6M12 17.5h.01" />
          </svg>
          <span>Hilfe</span>
        </a>
      </div>
    </header>
  );
}
