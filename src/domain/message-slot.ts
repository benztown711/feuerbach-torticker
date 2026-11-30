/**
 * Spec 019 FR-A03, FR-A04 (research.md R-A1): Der Spielbildschirm hat genau einen Meldeplatz.
 * Aus den offenen Meldungen wird höchstens eine gezeigt, dazu höchstens ein kurzer Hinweis.
 * Spec 025 FR-F27, FR-F30: Die Bänder "<n> Tor wartet" und "Eltern-Tickern … ist aus" stehen im selben Platz, solange
 * keine Meldung und kein kurzer Hinweis Vorrang hat (US4-S2).
 */
export type SlotMessage = 'goal' | 'entry' | 'mark' | 'event' | 'reshare';
export type SlotHint = 'handedOver' | 'shareResult' | 'doubleTap' | 'parentOff' | 'waiting';

export interface SlotInput {
  /** Tor, das noch rückgängig gemacht werden kann (10 s). */
  goalUndo: boolean;
  /** Torschützen-Auswahl offen: das Tor-Rückgängig ruht so lange. */
  pickerOpen: boolean;
  /** Eben gesetztes Lesezeichen. */
  markUndo: boolean;
  /** Eben erfasste Karte oder eben erfasster Wechsel. */
  eventUndo: boolean;
  /** "Korrigiert. Ergebnis neu teilen?" (Spec 017 FR-C21). */
  reshare: boolean;
  /** Spec 023 FR-J05: eben übernommener Einstieg ins laufende Spiel. */
  entryUndo: boolean;
  /** Ein anderes Handy überträgt jetzt (Spec 006 US6). */
  handedOver: boolean;
  /** Ergebnis der Teilen-Aktion, z. B. "kopiert". */
  shareResult: boolean;
  /** Zweiter Tipp in der Doppeltipp-Sperre. */
  doubleTap: boolean;
  /** Spec 025 FR-F27: Tore warten auf Netz bzw. auf den Dienst. */
  waiting: boolean;
  /** Spec 025 FR-F30: Eltern-Tickern für die Mannschaft ist aus (Rang 2). */
  parentOff: boolean;
}

export interface Slot {
  message: SlotMessage | null;
  hint: SlotHint | null;
}

export function messageSlot(s: SlotInput): Slot {
  const message: SlotMessage | null =
    s.goalUndo && !s.pickerOpen
      ? 'goal'
      : s.entryUndo
        ? 'entry'
        : s.markUndo
          ? 'mark'
          : s.eventUndo
            ? 'event'
            : s.reshare
              ? 'reshare'
              : null;
  // Die Bänder stehen, solange der Zustand gilt; eine Meldung (z. B. "Tor …, Rückgängig") hat Vorrang.
  const band: SlotHint | null = message !== null ? null : s.parentOff ? 'parentOff' : s.waiting ? 'waiting' : null;
  const hint: SlotHint | null = s.handedOver
    ? 'handedOver'
    : s.shareResult
      ? 'shareResult'
      : s.doubleTap
        ? 'doubleTap'
        : band;
  return { message, hint };
}
