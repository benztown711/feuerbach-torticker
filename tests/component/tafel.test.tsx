import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/preact';
import { Tafel, type TafelProps } from '../../src/ui/components/tafel';

const home = { name: 'Feuerbach E2', color: 'rot' };
const away = { name: 'TSV Musterstadt', color: 'schwarz' };
const paul = { before: '', tag: 'Paul', after: ' tickert' };

const base: TafelProps = { home, away, score: '2:1' };

function normal(over: Partial<TafelProps> = {}): TafelProps {
  return {
    ...base,
    mark: { kind: 'live' },
    phase: "2. Halbzeit · 14'",
    last: "Tor Max (12'), Vorlage Ben",
    line: { kind: 'ticker', ticker: paul, fresh: { kind: 'fresh' } },
    foot: { kind: 'secondary', label: 'Alle Tore', onClick: () => undefined },
    team: 'E2',
    gameId: 'g1',
    ...over,
  };
}

const board = (): HTMLElement => screen.getByTestId('tafel');
const texts = (el: HTMLElement): string => el.textContent ?? '';

describe('026 FR-W06 FR-W10 Tafel im Spieltag (normal)', () => {
  it('zeigt Marke, Phase, Mannschaften, Stand, "Zuletzt", Zeile und Fuß in dieser Reihenfolge', () => {
    render(<Tafel {...normal()} />);
    const t = board();
    expect(t.getAttribute('data-team')).toBe('E2');
    expect(t.getAttribute('data-game')).toBe('g1');
    expect(screen.getByTestId('tafel-marke').textContent).toBe('Live');
    expect(screen.getByTestId('tafel-phase').textContent).toBe("2. Halbzeit · 14'");
    expect(screen.getByTestId('tafel-stand').textContent).toBe('2:1');
    expect(screen.getByTestId('tafel-zuletzt').textContent).toBe("Zuletzt: Tor Max (12'), Vorlage Ben");
    const line = screen.getByTestId('tafel-zeile');
    expect(line.textContent).toBe('Paul tickert · gerade aktualisiert');
    expect(within(line).getByText('Paul').className).toContain('ticker-tag');
    const foot = screen.getByTestId('tafel-fuss');
    expect(foot.textContent).toBe('Alle Tore');
    expect(foot.tagName).toBe('BUTTON');
    expect(foot.className).toContain('tafel__foot--secondary');
    const names = t.textContent ?? '';
    for (const [a, b] of [
      ['Feuerbach E2', 'TSV Musterstadt'],
      ['TSV Musterstadt', 'Zuletzt'],
      ['Zuletzt', 'Paul tickert'],
      ['Paul tickert', 'Alle Tore'],
    ] as const)
      expect(names.indexOf(a)).toBeLessThan(names.indexOf(b));
  });

  it('zeigt die Marke "Live" mit Punkt, andere Marken ohne', () => {
    const { unmount } = render(<Tafel {...normal()} />);
    expect(screen.getByTestId('tafel-marke').querySelector('.tafel__dot')).not.toBeNull();
    unmount();
    render(<Tafel {...normal({ mark: { kind: 'end', text: 'Ende n. V.' } })} />);
    expect(screen.getByTestId('tafel-marke').textContent).toBe('Ende n. V.');
    expect(screen.getByTestId('tafel-marke').querySelector('.tafel__dot')).toBeNull();
  });

  it('zeigt "Beginnt 12:30 · in 10 Min" und den Stand "–:–" vor dem Anpfiff', () => {
    render(
      <Tafel
        {...normal({
          mark: { kind: 'begins', text: 'Beginnt 12:30 · in 10 Min' },
          score: null,
          phase: null,
          last: null,
        })}
      />,
    );
    expect(screen.getByTestId('tafel-marke').textContent).toBe('Beginnt 12:30 · in 10 Min');
    expect(screen.getByTestId('tafel-marke').querySelector('.tafel__dot')).toBeNull();
    expect(screen.getByTestId('tafel-stand').textContent).toBe('–:–');
    expect(screen.queryByTestId('tafel-phase')).toBeNull();
    expect(screen.queryByTestId('tafel-zuletzt')).toBeNull();
  });
});

describe('026 FR-W08 US1-S20 Kompaktform', () => {
  it('zeigt kein "Zuletzt", auch wenn `last` gesetzt ist, und behält den Rest', () => {
    render(<Tafel {...normal({ compact: true })} />);
    expect(board().className).toContain('tafel--compact');
    expect(board().getAttribute('data-compact')).toBe('1');
    expect(screen.queryByTestId('tafel-zuletzt')).toBeNull();
    expect(texts(board())).not.toContain('Zuletzt');
    expect(screen.getByTestId('tafel-marke')).toBeTruthy();
    expect(screen.getByTestId('tafel-phase')).toBeTruthy();
    expect(screen.getByTestId('tafel-zeile')).toBeTruthy();
    expect(screen.getByTestId('tafel-fuss')).toBeTruthy();
  });

  it('ist ohne `compact` nicht kompakt', () => {
    render(<Tafel {...normal()} />);
    expect(board().className).not.toContain('tafel--compact');
    expect(board().hasAttribute('data-compact')).toBe(false);
  });
});

describe('026 FR-W11 FR-W13 US1-S20 Rahmen, Marke und Hauptknopf ("Dein Spiel")', () => {
  it('zeigt Rahmen, Marke "Du tickerst" und Hauptknopf "Weiter tickern"', () => {
    const onClick = vi.fn();
    render(
      <Tafel
        {...normal({
          framed: true,
          mark: { kind: 'custom', text: 'Du tickerst' },
          foot: { kind: 'primary', label: 'Weiter tickern', onClick },
          line: null,
        })}
      />,
    );
    expect(board().className).toContain('tafel--framed');
    const mark = screen.getByTestId('tafel-marke');
    expect(mark.textContent).toBe('Du tickerst');
    expect(mark.className).toContain('tafel__mark--custom');
    expect(mark.querySelector('.tafel__dot')).toBeNull();
    const foot = screen.getByRole('button', { name: 'Weiter tickern' });
    expect(foot.className).toContain('tafel__foot--primary');
    fireEvent.click(foot);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('ist ohne `framed` nicht gerahmt', () => {
    render(<Tafel {...normal()} />);
    expect(board().className).not.toContain('tafel--framed');
  });
});

describe('026 FR-W11 Fuß "Zuschauen" mit Beschriftung für Screenreader', () => {
  it('nutzt `ariaLabel` und `testId`', () => {
    render(
      <Tafel
        {...normal({
          foot: {
            kind: 'primary',
            label: 'Zuschauen',
            onClick: () => undefined,
            ariaLabel: 'Zuschauen: Feuerbach E2 gegen TSV Musterstadt',
            testId: 'zuschauen-E2',
          },
        })}
      />,
    );
    const foot = screen.getByRole('button', { name: 'Zuschauen: Feuerbach E2 gegen TSV Musterstadt' });
    expect(foot.textContent).toBe('Zuschauen');
    expect(foot.getAttribute('data-testid')).toBe('zuschauen-E2');
    expect(screen.queryByTestId('tafel-fuss')).toBeNull();
  });

  it('setzt ohne `ariaLabel` kein aria-label', () => {
    render(<Tafel {...normal()} />);
    expect(screen.getByTestId('tafel-fuss').hasAttribute('aria-label')).toBe(false);
  });
});

describe('026 FR-W11 US1-S20 SC-026-06 jeder Teil einzeln setzbar und weglassbar', () => {
  /** Reihenfolge der vorhandenen Teile, wie sie in der Tafel stehen. */
  const parts = (): string[] =>
    ['tafel-marke', 'tafel-phase', 'tafel-stand', 'tafel-zuletzt', 'tafel-zeile', 'tafel-fuss'].filter(
      (id) => screen.queryByTestId(id) !== null,
    );

  const omissions: [string, Partial<TafelProps>, string][] = [
    ['Marke', { mark: null }, 'tafel-marke'],
    ['Phase', { phase: null }, 'tafel-phase'],
    ['"Zuletzt"', { last: null }, 'tafel-zuletzt'],
    ['Zeile', { line: null }, 'tafel-zeile'],
    ['Fuß', { foot: null }, 'tafel-fuss'],
  ];

  for (const [name, over, id] of omissions) {
    it(`lässt ${name} ganz weg, die übrigen Teile bleiben in Reihenfolge, Klassen und Text`, () => {
      const { unmount } = render(<Tafel {...normal()} />);
      const full = parts();
      const html = (i: string): string | null => screen.queryByTestId(i)?.outerHTML ?? null;
      const before = new Map(full.map((i) => [i, html(i)]));
      unmount();
      render(<Tafel {...normal(over)} />);
      expect(screen.queryByTestId(id)).toBeNull();
      expect(parts()).toEqual(full.filter((i) => i !== id));
      for (const i of parts()) expect(html(i)).toBe(before.get(i));
    });
  }

  it('lässt alle optionalen Teile zugleich weg: nur Mannschaften und Stand bleiben', () => {
    render(<Tafel {...base} />);
    expect(parts()).toEqual(['tafel-stand']);
    expect(board().querySelector('.tafel__head')).toBeNull();
    expect(board().querySelectorAll('button')).toHaveLength(0);
  });

  it('zeigt die Zeile "Ticker" ohne Angabe nicht', () => {
    render(<Tafel {...normal({ line: { kind: 'ticker', ticker: null, fresh: null } })} />);
    expect(screen.queryByTestId('tafel-zeile')).toBeNull();
  });

  it('zeigt ohne Tickernden nur den Teil nach "·"', () => {
    render(<Tafel {...normal({ line: { kind: 'ticker', ticker: null, fresh: { kind: 'age', minutes: 3 } } })} />);
    expect(screen.getByTestId('tafel-zeile').textContent).toBe('vor 3 Min aktualisiert');
    expect(board().querySelector('.ticker-tag')).toBeNull();
  });

  it('zeigt "Getickert von <Name>" ohne Aktualität', () => {
    render(
      <Tafel
        {...normal({
          line: { kind: 'ticker', ticker: { before: 'Getickert von ', tag: 'Paul', after: '' }, fresh: null },
        })}
      />,
    );
    expect(screen.getByTestId('tafel-zeile').textContent).toBe('Getickert von Paul');
  });

  it('bildet unterschiedliche Teile nicht auf andere ab (Phase ohne Marke, Marke ohne Phase)', () => {
    render(<Tafel {...base} mark={{ kind: 'live' }} />);
    expect(parts()).toEqual(['tafel-marke', 'tafel-stand']);
    expect(board().querySelector('.tafel__phase')).toBeNull();
  });
});

describe('026 FR-W10 Warnung ab 5 Minuten (F9)', () => {
  it('zeigt "Seit 7 Min keine Meldung vom Spielfeld" hervorgehoben mit Funkloch-Symbol', () => {
    render(<Tafel {...normal({ line: { kind: 'ticker', ticker: paul, fresh: { kind: 'silent', minutes: 7 } } })} />);
    const line = screen.getByTestId('tafel-zeile');
    expect(line.textContent).toBe('Paul tickert · Seit 7 Min keine Meldung vom Spielfeld');
    expect(line.className).toContain('tafel__line--warn');
    expect(line.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('zeigt bei normaler Aktualität kein Funkloch-Symbol, aber den Stift', () => {
    render(<Tafel {...normal()} />);
    const line = screen.getByTestId('tafel-zeile');
    expect(line.className).not.toContain('tafel__line--warn');
    expect(line.querySelector('svg')).not.toBeNull();
    expect(line.querySelector('.tafel__icon--no-signal')).toBeNull();
  });
});

describe('026 FR-W11 einziges Bedienelement ist der Fuß', () => {
  it('ruft `onClick` nur über den Fuß auf, nicht über die Tafel', () => {
    const onClick = vi.fn();
    render(<Tafel {...normal({ foot: { kind: 'secondary', label: 'Alle Tore', onClick } })} />);
    expect(board().querySelectorAll('button, a, [role="button"], [tabindex]')).toHaveLength(1);
    fireEvent.click(board());
    fireEvent.click(screen.getByTestId('tafel-stand'));
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Alle Tore' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('026 FR-W06 FR-W07 Bereich für Screenreader', () => {
  it('ist ein Bereich mit dem Namen "<Heim> gegen <Gast>"', () => {
    render(<Tafel {...normal()} />);
    const region = screen.getByRole('region', { name: 'Feuerbach E2 gegen TSV Musterstadt' });
    expect(region).toBe(board());
  });

  it('nutzt `label` als Namen des Bereichs', () => {
    render(<Tafel {...normal({ label: 'Spiel von E2' })} />);
    expect(screen.getByRole('region', { name: 'Spiel von E2' })).toBe(board());
  });

  it('nennt den Stand einmal als Text, die großen Ziffern sind verborgen, keine Live-Region', () => {
    render(<Tafel {...normal()} />);
    expect(screen.getByTestId('tafel-stand').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getAllByText('2 zu 1')).toHaveLength(1);
    expect(board().querySelector('[aria-live], [role="status"], [role="alert"], [role="log"]')).toBeNull();
  });

  it('liest Mannschaften, Stand und Phase in dieser Reihenfolge', () => {
    render(<Tafel {...normal()} />);
    const spoken = (board().textContent ?? '').replace('2:1', '');
    const order = ['Feuerbach E2', '2 zu 1', 'TSV Musterstadt', "2. Halbzeit · 14'"].map((s) => spoken.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('sagt ohne Stand "Noch kein Stand"', () => {
    render(<Tafel {...normal({ score: null })} />);
    expect(screen.getAllByText('Noch kein Stand')).toHaveLength(1);
  });

  it('blendet Trikotfarbmarken für Screenreader aus und zeigt keine bei unbekannter Farbe', () => {
    render(<Tafel {...normal({ away: { name: 'FV Zuffenhausen II', color: null } })} />);
    const marks = board().querySelectorAll('.team__mark');
    expect(marks).toHaveLength(2);
    expect([...marks].every((m) => m.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(board().querySelectorAll('.team__mark--none')).toHaveLength(1);
  });
});

describe('026 FR-W10 Freie Zeile (`note`) und Funkloch-Symbol', () => {
  it('zeigt die Zeile mit `alert` und Funkloch-Symbol, ohne Live-Region', () => {
    render(
      <Tafel
        {...normal({
          line: { kind: 'note', text: 'Keine Verbindung · Stand von 12:04 Uhr', alert: true, icon: 'no-signal' },
        })}
      />,
    );
    const line = screen.getByTestId('tafel-zeile');
    expect(line.textContent).toBe('Keine Verbindung · Stand von 12:04 Uhr');
    expect(line.className).toContain('tafel__line--alert');
    expect(line.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(board().querySelector('[aria-live], [role="alert"]')).toBeNull();
  });

  it('zeigt eine einfache Zeile ohne Hervorhebung und ohne Symbol', () => {
    render(<Tafel {...normal({ line: { kind: 'note', text: 'Kein Netz. Dein Stand wird gesendet.' } })} />);
    const line = screen.getByTestId('tafel-zeile');
    expect(line.textContent).toBe('Kein Netz. Dein Stand wird gesendet.');
    expect(line.className).not.toContain('tafel__line--alert');
    expect(line.querySelector('svg')).toBeNull();
  });
});

describe('026 FR-W06 Stand "–:–" (FR-W17) und Hervorhebung (FR-W12)', () => {
  it('zeigt "–:–" bei `score: null`', () => {
    render(<Tafel {...base} score={null} />);
    expect(screen.getByTestId('tafel-stand').textContent).toBe('–:–');
  });

  it('hebt den Stand bei `flash` hervor', () => {
    render(<Tafel {...normal({ flash: true })} />);
    expect(board().className).toContain('tafel--flash');
  });

  it('hebt ohne `flash` nichts hervor', () => {
    render(<Tafel {...normal()} />);
    expect(board().className).not.toContain('tafel--flash');
  });
});

describe('026 SC-026-06 Tokens statt Farbwerte', () => {
  it('setzt keine Farben im Inline-Stil außer der Trikotfarbe', () => {
    render(<Tafel {...normal()} />);
    const styled = [...board().querySelectorAll('[style]')];
    expect(styled.every((el) => el.classList.contains('team__mark'))).toBe(true);
  });
});
