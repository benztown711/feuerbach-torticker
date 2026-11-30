import { describe, expect, it } from 'vitest';
import { UNDO_MS, undoAfterClose } from '../../src/ui/components/goal-steps';

describe('027 R-T6 FR-T18 Rückgängig-Fenster nach dem Schließen des Felds', () => {
  const T = 1_000_000;
  const undo = { goalId: 'g1', until: T + 2_000 };

  it('Eltern-Handy: das Fenster beginnt beim Schließen neu (10 s)', () => {
    expect(undoAfterClose(undo, 'g1', { parent: true, exists: true, now: T })).toEqual({
      goalId: 'g1',
      until: T + UNDO_MS,
    });
    expect(UNDO_MS).toBe(10_000);
  });

  it('nicht, wenn das Tor entfernt oder durch ein neues ersetzt ist, und nicht ohne Fenster', () => {
    expect(undoAfterClose(undo, 'g1', { parent: true, exists: false, now: T })).toBe(undo);
    expect(undoAfterClose({ goalId: 'g2', until: T + UNDO_MS }, 'g1', { parent: true, exists: true, now: T })).toEqual({
      goalId: 'g2',
      until: T + UNDO_MS,
    });
    expect(undoAfterClose(null, 'g1', { parent: true, exists: true, now: T })).toBeNull();
  });

  it('nur für Eltern: Trainer-Handys behalten das Fenster ab dem Tor', () => {
    expect(undoAfterClose(undo, 'g1', { parent: false, exists: true, now: T })).toBe(undo);
  });
});
