import type { Part } from '../../domain/takeover-text';

/** Spec 025 FR-F34: Satz aus Teilen, der Name des Tickernden steht farbig hervorgehoben (Spec 024 FR-E06). */
export function Tagged({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((p, i) =>
        typeof p === 'string' ? (
          p
        ) : (
          <span key={i} class="ticker-tag">
            {p.tag}
          </span>
        ),
      )}
    </>
  );
}
