import { describe, expect, it } from 'vitest';
import { createGame, kickoff } from '../../src/domain/game';
import { addCard, addMark } from '../../src/domain/events';
import { addGoal as add, setScorer } from '../../src/domain/goals';
import { emptyBoard, type Board, type BoardEntry } from '../../src/domain/live-board';
import { trainerLinkPath, viewerLinkPath } from '../../src/domain/live-link';
import type { LiveGameSnapshot } from '../../src/domain/live-snapshot';
import { addShot, startShootout } from '../../src/domain/cup';
import {
  LINK_MESSAGES,
  busyText,
  busyTitle,
  classifyPasted,
  linkCheck,
  linkMessage,
  liveSwitchGame,
  matchTeam,
  recognizedLines,
  spieltagLine,
  type CheckInput,
} from '../../src/domain/live-switch';
import { plain } from '../../src/domain/takeover-text';
import type { Game, LiveConfig, Player, SignedData } from '../../src/domain/types';

/**
 * Spec 025 US5 (PR 3): Eltern-Link einfügen und live schalten. Link erkennen, Mannschaft zuordnen (nur bei
 * Namenstreffer, F10), Zustände des Blatts mit ihren Meldungen, dasselbe Spiel mit Stand, Uhr und Toren live
 * schalten (F11), Zeile 4 FR-F35. Fiktive Namen: Paul, Max, Ben; Trainer Jonas.
 */

const T0 = Date.UTC(2026, 10, 7, 9, 41, 0);
const view = {
  topic: 'abcdefghijklmnopqrstuv',
  viewKey: 'A'.repeat(43),
  orgPub: 'B'.repeat(87),
  title: 'Unser Spieltag',
};
const url = `https://sportvg-feuerbach.github.io/feuerbach-torticker/#${viewerLinkPath(view)}`;

const M: LiveConfig['m'] = [
  ['E1', 'Sportvg Feuerbach E1', 'rot', 'weiss'],
  ['E2', 'Sportvg Feuerbach E2', 'rot', 'schwarz'],
];
const config = (o: Partial<LiveConfig> = {}): LiveConfig => ({
  title: 'Unser Spieltag',
  teams: ['E1', 'E2'],
  iat: T0 - 3_600_000,
  m: M,
  ...o,
});
const signed: SignedData = { d: '{}', s: 'A'.repeat(86) };
const keyParts = { d: 'A'.repeat(43), x: 'A'.repeat(43), y: 'A'.repeat(43) };
const kit = { kit: { k: { d: 'd', x: 'x', y: 'y' }, c: signed, iat: 1 }, signed };
const board = (c: LiveConfig | null = config(), o: Partial<Board> = {}): Board => ({
  ...emptyBoard(),
  config: c,
  signedConfig: c ? signed : null,
  kit,
  ...o,
});

function game(ownTeam = 'Sportvg Feuerbach E1'): Game {
  return createGame(
    {
      ownTeam,
      opponent: 'FV Zuffenhausen',
      venue: 'home',
      schema: { sections: 2, sectionMinutes: 25 },
      ownColor: 'rot',
      oppColor: 'schwarz',
    },
    { id: 'g1', now: T0 - 20 * 60_000 },
  );
}

/** Live-Stand von E1: 1:0 nach 12 Minuten, getickert von `by`. */
function running(o: { by?: string; tr?: 1; team?: string; gameId?: string; sentAgo?: number } = {}): BoardEntry {
  const snap: LiveGameSnapshot = {
    v: 1,
    kind: 'game',
    state: 'live',
    gameId: o.gameId ?? 'p1',
    team: o.team ?? 'E1',
    sentAt: T0 - (o.sentAgo ?? 0),
    createdAt: T0 - 20 * 60_000,
    own: 'Feuerbach E1',
    opp: 'FV Zuffenhausen',
    venue: 'home',
    ownColor: 'rot',
    oppColor: 'schwarz',
    schema: { sections: 2, sectionMinutes: 25 },
    clock: [['kickoff', T0 - 11 * 60_000 - 30_000, 1]],
    goals: [{ side: 'own', minute: 5, stoppage: null, section: 1, who: null, penalty: false, ownGoal: false }],
    shootout: null,
    drawSettled: false,
    h: 0,
    ...(o.by !== undefined ? { by: o.by } : {}),
    ...(o.tr ? { tr: o.tr } : {}),
  } as LiveGameSnapshot;
  return { snap, at: T0 - (o.sentAgo ?? 0) } as BoardEntry;
}

const addGoal = (g: Game, side: 'own' | 'opp', at: number): Game => add(g, side, at).game;

const input = (o: Partial<CheckInput> = {}): CheckInput => ({
  online: true,
  loaded: true,
  board: board(),
  game: game(),
  pick: null,
  force: false,
  ownIds: ['g1'],
  serverNow: T0,
  tickerName: 'Paul',
  timeZone: 'Europe/Berlin',
  ...o,
});

describe('025 US5-S3 US5-S9 US5-S10 classifyPasted', () => {
  it('erkennt den Link für Eltern, auch eingebettet in die Nachricht aus „Link für Eltern teilen“', () => {
    expect(classifyPasted(url)).toEqual({ kind: 'view', view });
    expect(classifyPasted(`Unser Spieltag live verfolgen: ${url}`)).toEqual({ kind: 'view', view });
  });

  it('Trainer- und Lead-Link, Kader-Liste, Text ohne Link, leere Zwischenablage', () => {
    const trainer = trainerLinkPath({
      view,
      orgKey: keyParts,
      config: signed,
      teams: [{ key: 'E1', name: 'Sportvg Feuerbach E1', homeColor: 'rot', awayColor: 'weiss' }],
    });
    expect(classifyPasted(`Hier der Link: https://x/#${trainer}`).kind).toBe('trainer');
    // ein Trainer-Link mit kaputtem Inhalt ist kein Link zum Spieltag
    expect(classifyPasted('https://x/#/trainer/kaputt').kind).toBe('invalid');
    expect(classifyPasted('Kader E1:\n7 Max\n9 Ben').kind).toBe('squad');
    expect(classifyPasted('Treffpunkt 9:30 am Platz').kind).toBe('invalid');
    expect(classifyPasted('').kind).toBe('invalid');
    expect(classifyPasted(null).kind).toBe('invalid');
  });

  it('Lead-Link gilt wie ein Trainer-Link', () => {
    const lead = { v: 1, t: view.topic, k: view.viewKey, o: view.orgPub, n: 'x', c: signed, p: keyParts, g: signed };
    const path = Buffer.from(JSON.stringify(lead), 'utf8').toString('base64url');
    expect(classifyPasted(`https://x/#/lead/${path}`).kind).toBe('trainer');
  });
});

describe('025 US5-S2 US5-S4 FR-F09 matchTeam', () => {
  it('Namenstreffer normalisiert und Kurzform', () => {
    expect(matchTeam('Sportvg Feuerbach E1', config())).toBe('E1');
    expect(matchTeam('  sportvg   feuerbach e2 ', config())).toBe('E2');
    expect(matchTeam('Feuerbach E2', config())).toBe('E2');
    expect(matchTeam('E1', config())).toBe('E1');
  });

  it('kein Treffer bei „Feuerbach“, bei fremden Namen und ohne Konfiguration', () => {
    expect(matchTeam('Sportvg Feuerbach', config())).toBeNull();
    expect(matchTeam('Feuerbach', config())).toBeNull();
    expect(matchTeam('TSV Musterstadt E1 Nord', config())).toBeNull();
    expect(matchTeam('Sportvg Feuerbach E1', null)).toBeNull();
  });

  it('F10: keine automatische Zuordnung bei nur einer Mannschaft', () => {
    const one = config({ teams: ['E1'], m: [['E1', 'Sportvg Feuerbach E1', 'rot', 'weiss']] });
    expect(matchTeam('Sportvg Feuerbach', one)).toBeNull();
  });

  it('ältere Konfiguration ohne Mannschaftsdetails: nur über die Kurzform', () => {
    const old = config({ m: undefined });
    expect(matchTeam('Sportvg Feuerbach E1', old)).toBe('E1');
    expect(matchTeam('Sportvg Feuerbach', old)).toBeNull();
  });
});

describe('025 US5 linkCheck (data-model.md LinkCheck)', () => {
  it('S17 ohne Netz; S18 der Dienst antwortet nicht', () => {
    expect(linkCheck(input({ online: false })).state).toBe('offline');
    expect(linkCheck(input({ loaded: false })).state).toBe('timeout');
  });

  it('S11 neu ausgestellt bzw. unbekannter Spieltag', () => {
    expect(linkCheck(input({ board: board(config({ retired: true })) })).state).toBe('gone');
    expect(linkCheck(input({ board: board(null) })).state).toBe('gone');
  });

  it('S12 ohne Eltern-Paket, ohne signierte Konfiguration, ohne Mannschaftsdetails', () => {
    expect(linkCheck(input({ board: board(config(), { kit: null }) })).state).toBe('noKit');
    expect(linkCheck(input({ board: board(config(), { signedConfig: null }) })).state).toBe('noKit');
    expect(linkCheck(input({ board: board(config({ m: undefined })) })).state).toBe('noKit');
  });

  it('S13 Mannschaft aus bzw. alle aus', () => {
    const off = linkCheck(input({ board: board(config({ x: ['E1'] })) }));
    expect(off.state).toBe('teamOff');
    expect(off.team).toBe('E1');
    expect(linkMessage(off)).toBe('Eltern-Tickern ist für E1 aus. Sprich einen Trainer an.');
    const all = linkCheck(input({ board: board(config({ x: ['E1', 'E2'] })) }));
    expect(all.state).toBe('allOff');
    expect(linkMessage(all)).toBe('Eltern-Tickern ist ausgeschaltet. Sprich einen Trainer an.');
  });

  it('S4 S14 ohne Namenstreffer: Auswahl der erlaubten Mannschaften, ohne Vorauswahl; erst nach der Wahl die Karte', () => {
    const pick = linkCheck(input({ game: game('Sportvg Feuerbach'), board: board(config({ x: ['E2'] })) }));
    expect(pick).toMatchObject({
      state: 'pick',
      team: null,
      choices: ['E1'],
      title: 'Unser Spieltag',
      teams: ['E1', 'E2'],
    });
    const picked = linkCheck(input({ game: game('Sportvg Feuerbach'), pick: 'E1' }));
    expect(picked).toMatchObject({ state: 'ready', team: 'E1' });
    // eine gewählte, inzwischen ausgeschaltete Mannschaft
    expect(linkCheck(input({ game: game('Feuerbach'), pick: 'E2', board: board(config({ x: ['E2'] })) })).state).toBe(
      'teamOff',
    );
  });

  it('S2 S5 erkannt; ohne Ticker-Namen wird er erfragt', () => {
    expect(linkCheck(input())).toMatchObject({ state: 'ready', team: 'E1', needsName: false, busy: null });
    expect(linkCheck(input({ tickerName: '  ' })).needsName).toBe(true);
  });

  it('S15 FR-F13 für E1 tickert schon jemand (heute, nicht beendet, höchstens 30 Minuten alt); „Trotzdem“ erlaubt es', () => {
    const b = { ...board(), games: [running({ by: 'Paul' })] };
    const busy = linkCheck(input({ board: b }));
    expect(busy.state).toBe('busy');
    expect(busy.busy).toEqual({ who: 'Paul', score: '1:0', minute: "12'" });
    expect(linkCheck(input({ board: b, force: true })).state).toBe('ready');
    // eigenes Spiel zählt nicht, alte Meldung zählt nicht, andere Mannschaft zählt nicht
    expect(linkCheck(input({ board: { ...b, games: [running({ gameId: 'g1' })] } })).state).toBe('ready');
    expect(linkCheck(input({ board: { ...b, games: [running({ sentAgo: 31 * 60_000 })] } })).state).toBe('ready');
    expect(linkCheck(input({ board: { ...b, games: [running({ team: 'E2' })] } })).state).toBe('ready');
  });

  it('S15 US6-S9 Zeile 4: Name, „Trainer Jonas“, „Trainer“, sonst „Ein anderes Handy“', () => {
    const who = (e: BoardEntry) => linkCheck(input({ board: { ...board(), games: [e] } })).busy?.who;
    expect(who(running({ by: 'Paul' }))).toBe('Paul');
    expect(who(running({ by: 'Jonas', tr: 1 }))).toBe('Trainer Jonas');
    expect(who(running({ tr: 1 }))).toBe('Trainer');
    expect(who(running())).toBeNull();
  });

  it('Meldungen der Zustände (US5-S9 bis S13, S17, S18)', () => {
    expect(LINK_MESSAGES.invalid).toBe(
      'Das ist kein Link zum Spieltag. Kopiere den Link aus der Elterngruppe noch einmal.',
    );
    expect(LINK_MESSAGES.trainer).toBe(
      'Das ist ein Trainer-Link, kein Link für Eltern. Trainer koppeln auf dem Startbildschirm unter „Eltern live zuschauen lassen“ → „Link einfügen“.',
    );
    expect(LINK_MESSAGES.squad).toBe('Das ist eine Kader-Liste, kein Link für Eltern.');
    expect(LINK_MESSAGES.gone).toBe('Dieser Link gilt nicht mehr. Frag in der Elterngruppe nach dem neuen Link.');
    expect(LINK_MESSAGES.noKit).toBe('Dieser Spieltag erlaubt das Tickern für Eltern noch nicht. Frag einen Trainer.');
    expect(LINK_MESSAGES.offline).toBe('Kein Netz. Der Link kann erst mit Netz geprüft werden.');
    expect(LINK_MESSAGES.timeout).toBe('Der Spieltag antwortet nicht. Versuche es noch einmal.');
    expect(LINK_MESSAGES.checking).toBe('Prüfe Link …');
    expect(linkMessage(linkCheck(input({ online: false })))).toBe(LINK_MESSAGES.offline);
    // Zustände ohne Meldung
    for (const c of [linkCheck(input()), linkCheck(input({ game: game('Feuerbach') }))])
      expect(linkMessage(c)).toBe('');
  });
});

describe('025 US5-S2 FR-F08 Erkannt-Karte in kurzen Zeilen (Wortlaut ab 026 „Paul tickert“)', () => {
  it('Spieltag, Mannschaft, Stand mit Uhr, wer tickert; ohne Namen „deinen Vornamen“', () => {
    const g = addGoal(kickoff(game(), T0 - 12 * 60_000), 'own', T0 - 5 * 60_000);
    expect(spieltagLine('Unser Spieltag', ['E1', 'E2'])).toEqual(['Spieltag', 'Unser Spieltag (E1, E2)']);
    expect(
      recognizedLines({ title: 'Unser Spieltag', teams: ['E1', 'E2'], team: 'E1', game: g, name: 'Paul' }),
    ).toEqual([
      ['Spieltag', 'Unser Spieltag (E1, E2)'],
      ['Mannschaft', 'E1'],
      ['Stand', '1:0, mit Uhr'],
      ['Alle sehen', '„Paul tickert“'],
    ]);
    expect(recognizedLines({ title: 'Unser Spieltag', teams: ['E1'], team: 'E1', game: g, name: '' }).at(-1)).toEqual([
      'Alle sehen',
      'deinen Vornamen',
    ]);
  });
});

describe('025 US5-S15 FR-F35 Zeile 4 busyTitle, busyText', () => {
  it('Titel mit Namen (hervorgehoben), ohne Namen „Ein anderes Handy“; Text mit beiden Ständen', () => {
    expect(busyTitle('Paul', 'E1')).toEqual([{ tag: 'Paul' }, ' tickert bereits E1.']);
    expect(plain(busyTitle('Trainer Jonas', 'E1'))).toBe('Trainer Jonas tickert bereits E1.');
    expect(plain(busyTitle('Trainer', 'E1'))).toBe('Trainer tickert bereits E1.');
    expect(busyTitle(null, 'E1')).toEqual(['Ein anderes Handy tickert bereits E1.']);
    expect(busyText({ who: 'Paul', score: '1:0', minute: "12'" }, '2:0')).toBe(
      "Dort steht es 1:0 (12'). Dein Spiel steht 2:0.",
    );
    for (const w of [busyTitle('Paul', 'E1'), busyTitle(null, 'E1')]) {
      expect(plain(w)).not.toMatch(/Das andere Handy| er | sie /);
    }
  });
});

describe('025 US5-S6 FR-F11 liveSwitchGame', () => {
  const players: Player[] = [
    { id: 'max', name: 'Max', number: 7, deletedAt: null },
    { id: 'ben', name: 'Ben', number: 9, deletedAt: 123 },
  ];

  it('setzt Mannschaft und live, entfernt localOnly; Kennung, Uhr, Tore und Anlegezeit bleiben', () => {
    let g = kickoff(game('Feuerbach'), T0 - 12 * 60_000);
    g = addGoal(g, 'own', T0 - 5 * 60_000);
    const local: Game = { ...g, localOnly: true, live: false, livePrivate: true };
    const next = liveSwitchGame(local, 'Sportvg Feuerbach E1', players);
    expect(next.ownTeam).toBe('Sportvg Feuerbach E1');
    expect(next.live).toBe(true);
    expect('localOnly' in next).toBe(false);
    expect('livePrivate' in next).toBe(false);
    expect(next.id).toBe(g.id);
    expect(next.createdAt).toBe(g.createdAt);
    expect(next.clockEvents).toEqual(g.clockEvents);
    expect(next.goals).toEqual(g.goals);
    expect(next.status).toBe(g.status);
  });

  it('Torschützen, Karten-Personen und Schützen aus dem eigenen Kader als Freitext; Unbekannte fallen weg', () => {
    let g = kickoff(game(), T0 - 12 * 60_000);
    g = addGoal(g, 'own', T0 - 6 * 60_000);
    g = setScorer(g, g.goals[0]!.id, { kind: 'player', playerId: 'max' });
    g = addGoal(g, 'own', T0 - 5 * 60_000);
    g = setScorer(g, g.goals[1]!.id, { kind: 'player', playerId: 'ben' });
    g = addGoal(g, 'own', T0 - 4 * 60_000);
    g = setScorer(g, g.goals[2]!.id, { kind: 'player', playerId: 'weg' });
    g = addGoal(g, 'opp', T0 - 3 * 60_000);
    g = setScorer(g, g.goals[3]!.id, { kind: 'text', text: 'Nr. 10' });
    g = addGoal(g, 'own', T0 - 2 * 60_000);
    g = setScorer(g, g.goals[4]!.id, { kind: 'ownGoal' });
    g = addCard(
      g,
      { side: 'own', card: 'gelb', who: { kind: 'player', playerId: 'max' }, comment: '' },
      T0 - 60_000,
    )!.game;
    g = addCard(g, { side: 'opp', card: 'gelb', who: { kind: 'text', text: 'Nr. 4' }, comment: '' }, T0 - 50_000)!.game;
    g = addMark(g, T0 - 40_000)!.game;
    const next = liveSwitchGame(g, 'Sportvg Feuerbach E1', players);
    // Lesezeichen bleiben unverändert
    expect(next.events?.find((e) => e.kind === 'mark')).toEqual(g.events?.find((e) => e.kind === 'mark'));
    expect(next.goals.map((x) => x.scorer)).toEqual([
      { kind: 'text', text: 'Max' },
      { kind: 'text', text: 'Ben' },
      null,
      { kind: 'text', text: 'Nr. 10' },
      { kind: 'ownGoal' },
    ]);
    expect(next.events?.filter((e) => e.kind === 'card').map((e) => (e.kind === 'card' ? e.who : null))).toEqual([
      { kind: 'text', text: 'Max' },
      { kind: 'text', text: 'Nr. 4' },
    ]);
  });

  it('Elfmeterschießen: Schützen als Freitext; Spiel ohne Ereignisse bleibt ohne', () => {
    const base = { ...kickoff(game(), T0 - 12 * 60_000), status: 'finished' as const };
    let g = startShootout(base, 'own');
    g = addShot(g, true, { kind: 'player', playerId: 'max' }, T0);
    g = addShot(g, false, null, T0);
    const next = liveSwitchGame(g, 'Sportvg Feuerbach E1', players);
    expect(next.shootout?.shots.map((s) => s.who)).toEqual([{ kind: 'text', text: 'Max' }, null]);
    const plainGame = { ...game() };
    delete plainGame.events;
    expect('events' in liveSwitchGame(plainGame, 'X', players)).toBe(false);
    expect('shootout' in liveSwitchGame(plainGame, 'X', players)).toBe(false);
  });
});
