import { describe, expect, it } from 'vitest';
import { copyFor, distributedAt, kaderStatus, type KaderStatusInput } from '../../src/domain/kader-status';
import type { ViewerSquad } from '../../src/domain/viewer-squad';

const TZ = 'Europe/Berlin';
/** Samstag, 28.11.2026, 13:00 Uhr in Berlin. */
const NOW = Date.UTC(2026, 10, 28, 12, 0, 0);
const MIN = 60_000;

const kids = (n: number): ViewerSquad['k'] => Array.from({ length: n }, (_, i) => [`Kind${i + 1}`, i + 1]);
const copy = (n: number, at: number, t = ['E1']): ViewerSquad => ({ s: 'sq1', t, k: kids(n), at });

const input = (patch: Partial<KaderStatusInput> = {}): KaderStatusInput => ({
  team: 'E1',
  on: true,
  copy: null,
  expected: null,
  local: { squad: true, shared: true, kids: 12 },
  relay: 'live',
  now: NOW,
  timeZone: TZ,
  ...patch,
});

describe('028 US5-S3 FR-C45 Zeitangaben "verteilt"', () => {
  it('unter einer Minute "gerade eben", auch bei Uhrenabweichung in die Zukunft', () => {
    expect(distributedAt(NOW, NOW, TZ)).toBe('gerade eben');
    expect(distributedAt(NOW - 59_999, NOW, TZ)).toBe('gerade eben');
    expect(distributedAt(NOW + 5_000, NOW, TZ)).toBe('gerade eben');
  });

  it('bis 59 Minuten "vor <n> Min"', () => {
    expect(distributedAt(NOW - MIN, NOW, TZ)).toBe('vor 1 Min');
    expect(distributedAt(NOW - 2 * MIN - 30_000, NOW, TZ)).toBe('vor 2 Min');
    expect(distributedAt(NOW - 59 * MIN - 59_000, NOW, TZ)).toBe('vor 59 Min');
  });

  it('später am selben Tag "heute <hh:mm> Uhr"', () => {
    expect(distributedAt(NOW - 60 * MIN, NOW, TZ)).toBe('heute 12:00 Uhr');
    expect(distributedAt(Date.UTC(2026, 10, 28, 8, 14, 0), NOW, TZ)).toBe('heute 09:14 Uhr');
  });

  it('gestern "gestern", davor "am <tt.mm.>"', () => {
    expect(distributedAt(Date.UTC(2026, 10, 27, 20, 0, 0), NOW, TZ)).toBe('gestern');
    expect(distributedAt(Date.UTC(2026, 10, 21, 9, 0, 0), NOW, TZ)).toBe('am 21.11.');
    expect(distributedAt(Date.UTC(2025, 11, 31, 9, 0, 0), NOW, TZ)).toBe('am 31.12.');
  });

  it('rechnet in der Zeitzone des Handys, ohne Angabe in der des Geräts', () => {
    // 28.11. 00:30 Berlin ist 27.11. 23:30 UTC: in Berlin heute, in UTC gestern.
    const at = Date.UTC(2026, 10, 27, 23, 30, 0);
    expect(distributedAt(at, NOW, TZ)).toBe('heute 00:30 Uhr');
    expect(distributedAt(at, NOW, 'UTC')).toBe('gestern');
    expect(typeof distributedAt(NOW - 2 * 60 * MIN, NOW)).toBe('string');
  });
});

describe('028 US5-S1 US5-S8 FR-C44 Status je Mannschaft', () => {
  it('Aus: "Aus. Ticker sehen den Kader nicht." (auch mit alter Kopie)', () => {
    const s = kaderStatus(input({ on: false, copy: copy(12, NOW - MIN) }));
    expect(s).toEqual({ kind: 'off', text: 'Aus. Ticker sehen den Kader nicht.', action: null });
  });

  it('028 US5-S2 Kopie beim Dienst so jung wie erwartet: "Ticker sehen den Kader (12) · vor 2 Min verteilt"', () => {
    const at = NOW - 2 * MIN;
    const s = kaderStatus(input({ copy: copy(12, at), expected: copy(12, at) }));
    expect(s).toEqual({
      kind: 'distributed',
      text: 'Ticker sehen den Kader (12) · vor 2 Min verteilt',
      action: null,
    });
  });

  it('028 US5-S2 Kopie jünger als erwartet (anderes Handy hat später gesendet) zählt als verteilt', () => {
    const s = kaderStatus(input({ copy: copy(11, NOW - MIN), expected: copy(12, NOW - 5 * MIN) }));
    expect(s.kind).toBe('distributed');
    expect(s.text).toBe('Ticker sehen den Kader (11) · vor 1 Min verteilt');
  });

  it('028 US5-S2 Kopie ohne erwartete Kopie (Mannschaft kennt dieses Handy nicht): verteilt, Echo hat Vorrang', () => {
    const s = kaderStatus(input({ copy: copy(8, NOW - 90 * MIN), local: { squad: false, shared: false, kids: 0 } }));
    expect(s.kind).toBe('distributed');
    expect(s.text).toBe('Ticker sehen den Kader (8) · heute 11:30 Uhr verteilt');
  });

  it('028 US5-S6 Kopie fehlt oder ist älter als erwartet: "Kader (12) wird verteilt …"', () => {
    const expected = copy(12, NOW - 5_000);
    expect(kaderStatus(input({ expected }))).toEqual({
      kind: 'pending',
      text: 'Kader (12) wird verteilt …',
      action: null,
    });
    const older = kaderStatus(input({ expected, copy: copy(10, NOW - 10 * MIN) }));
    expect(older.kind).toBe('pending');
    expect(older.text).toBe('Kader (12) wird verteilt …');
  });

  it('028 US5-S6 SC-028-06 "verteilt" steht nie ohne Kopie beim Dienst', () => {
    for (const relay of ['connecting', 'live', 'offline'] as const) {
      const s = kaderStatus(input({ relay, expected: copy(12, NOW), copy: null }));
      expect(s.kind, relay).not.toBe('distributed');
      expect(s.text.endsWith(' verteilt'), relay).toBe(false);
    }
  });

  it('028 US5-S6 eine Kopie einer anderen Mannschaft zählt nicht', () => {
    const s = kaderStatus(input({ copy: copy(12, NOW, ['E2']), expected: copy(12, NOW) }));
    expect(s.kind).toBe('pending');
  });

  it('028 US5-S5 Kader angelegt, aber nicht geteilt: Hinweis und Knopf "Kader verteilen"', () => {
    const s = kaderStatus(input({ local: { squad: true, shared: false, kids: 11 } }));
    expect(s).toEqual({
      kind: 'unshared',
      text: 'Kader (11) ist nicht geteilt. Ticker wählen Torschützen ohne Liste.',
      action: 'share',
    });
  });

  it('028 US5-S4 kein Kader angelegt (keine Zuordnung oder keine Kinder)', () => {
    const none = {
      kind: 'none',
      text: 'Kein Kader angelegt. Ticker wählen Torschützen ohne Liste.',
      action: null,
    };
    expect(kaderStatus(input({ local: { squad: false, shared: false, kids: 0 } }))).toEqual(none);
    expect(kaderStatus(input({ local: { squad: true, shared: false, kids: 0 } }))).toEqual(none);
    expect(kaderStatus(input({ local: { squad: true, shared: true, kids: 0 } }))).toEqual(none);
  });

  it('028 US5-S6 FR-C44 direkt nach dem Einschalten (geteilt, Kinder, erwartete Kopie fehlt noch): "wird verteilt …", nicht "Kein Kader"', () => {
    expect(kaderStatus(input({ local: { squad: true, shared: true, kids: 12 }, expected: null }))).toEqual({
      kind: 'pending',
      text: 'Kader (12) wird verteilt …',
      action: null,
    });
    expect(kaderStatus(input({ relay: 'offline', local: { squad: true, shared: true, kids: 12 } })).kind).toBe('noNet');
  });

  it('028 US5-S4 FR-C44 ein geteilter Kader ohne Kinder (lokal, erwartet oder Kopie) gilt als "kein Kader"', () => {
    const none = { kind: 'none', text: 'Kein Kader angelegt. Ticker wählen Torschützen ohne Liste.', action: null };
    expect(
      kaderStatus(
        input({
          copy: copy(0, NOW - MIN),
          expected: copy(0, NOW - MIN),
          local: { squad: true, shared: true, kids: 0 },
        }),
      ),
    ).toEqual(none);
    expect(kaderStatus(input({ expected: copy(0, NOW), local: { squad: true, shared: true, kids: 0 } }))).toEqual(none);
    // Kopie ohne Kinder, aber der Kader hat inzwischen Kinder: wird verteilt
    expect(kaderStatus(input({ copy: copy(0, NOW - MIN), expected: copy(5, NOW) })).kind).toBe('pending');
  });
});

describe('028 US5-S7 FR-C44 kein Netz', () => {
  it('offene Änderung ohne Netz: "Kein Netz. Geht raus, sobald Netz da ist."', () => {
    const expected = copy(12, NOW - 1_000);
    expect(kaderStatus(input({ relay: 'offline', expected }))).toEqual({
      kind: 'noNet',
      text: 'Kein Netz. Geht raus, sobald Netz da ist.',
      action: null,
    });
    // auch mit älterer Kopie: die Änderung ist noch offen
    expect(kaderStatus(input({ relay: 'offline', expected, copy: copy(10, NOW - 9 * MIN) })).kind).toBe('noNet');
  });

  it('nichts Offenes ohne Netz: letzter Status mit "· Stand unklar (kein Netz)"', () => {
    const at = NOW - 2 * MIN;
    const s = kaderStatus(input({ relay: 'offline', copy: copy(12, at), expected: copy(12, at) }));
    expect(s.kind).toBe('distributed');
    expect(s.text).toBe('Ticker sehen den Kader (12) · vor 2 Min verteilt · Stand unklar (kein Netz)');
  });

  it('beim Verbinden gilt der gemerkte Stand ohne Zusatz', () => {
    const at = NOW - 2 * MIN;
    const s = kaderStatus(input({ relay: 'connecting', copy: copy(12, at), expected: copy(12, at) }));
    expect(s.text).toBe('Ticker sehen den Kader (12) · vor 2 Min verteilt');
  });

  it('ohne Netz bleibt "nicht geteilt" und "kein Kader" ohne Zusatz (nichts wurde verteilt)', () => {
    expect(kaderStatus(input({ relay: 'offline', local: { squad: true, shared: false, kids: 11 } })).text).toBe(
      'Kader (11) ist nicht geteilt. Ticker wählen Torschützen ohne Liste.',
    );
    expect(kaderStatus(input({ relay: 'offline', local: { squad: false, shared: false, kids: 0 } })).kind).toBe('none');
  });
});

describe('028 US5 SC-028-06 copyFor: Kopie, die zum erwarteten Kader gehört', () => {
  const other = (n: number, at: number, t = ['E1']): ViewerSquad => ({ ...copy(n, at, t), s: 'sq2' });

  it('jüngste Kopie der Mannschaft; Kopien anderer Mannschaften zählen nicht', () => {
    const a = copy(10, NOW - 5 * MIN);
    const b = copy(11, NOW - MIN);
    const c = copy(12, NOW, ['E2']);
    expect(copyFor([a, b, c], 'E1', null)).toBe(b);
    expect(copyFor([b, a, c], 'E1', null)).toBe(b);
    expect(copyFor([c], 'E1', null)).toBeNull();
    expect(copyFor([], 'E1', null)).toBeNull();
  });

  it('mit erwarteter Kopie zählt nur die Kopie desselben Kaders, auch wenn die eines anderen jünger ist', () => {
    const mine = copy(12, NOW - 10 * MIN);
    const foreign = other(5, NOW - MIN);
    expect(copyFor([mine, foreign], 'E1', copy(12, NOW - 10 * MIN))).toBe(mine);
    expect(copyFor([foreign], 'E1', copy(12, NOW))).toBeNull();
    // ohne erwartete Kopie (anderes Handy hat verteilt) zählt die jüngste
    expect(copyFor([mine, foreign], 'E1', null)).toBe(foreign);
    // Status: die fremde Kopie allein zeigt nie "verteilt"
    const s = kaderStatus(input({ copy: copyFor([foreign], 'E1', copy(12, NOW)), expected: copy(12, NOW) }));
    expect(s.kind).toBe('pending');
  });
});
