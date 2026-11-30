import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { createLive, liveSnap, MATCHDAY, onMatchday, openViewer, sendAs, type LiveLinks } from './live-helpers';
import type { FakeRelay } from './relay';
import { abschnitt, ergebnis, phase, tafel, zeile } from './spieltag-helpers';

/**
 * Spec 007 US3 (seit Spec 026 US5 unter "Vorbei"): frühere Spiele mit Datum, Filter Alle/E1/E2/E3, insgesamt bis zu
 * 10 Zeilen (heutige immer vollständig), neuestes zuerst. Heute ist Sa 07.11.2026 (MATCHDAY).
 */

// Service Worker blockieren, damit WebKit die Anfragen an den Vermittlungsdienst durch den Nachbau leitet (fixtures.ts).
test.use({ serviceWorkers: 'block' });

const DAY = 24 * 60 * 60_000;

/** Legt einen beendeten Stand ab, als käme er `daysAgo` Tage vor MATCHDAY vom Trainer-Handy (Serverzeit damals). */
async function playedAgo(
  relay: FakeRelay,
  links: LiveLinks,
  team: string,
  daysAgo: number,
  o: { gameId?: string; own?: number; opp?: number; away?: boolean; opponent?: string } = {},
): Promise<void> {
  const now = MATCHDAY - daysAgo * DAY;
  relay.offsetMs = now - Date.now();
  await sendAs(
    relay,
    links.trainer,
    liveSnap({
      team,
      now,
      gameId: o.gameId ?? `${team}-${daysAgo}`,
      opp: o.opponent ?? 'TSV Musterstadt',
      away: o.away,
      clock: [
        ['kickoff', 70, 1],
        ['sectionEnd', 45, 1],
        ['kickoff', 40, 2],
        ['fullTime', 15, 2],
      ],
      goals: [
        ...Array.from({ length: o.own ?? 1 }, () => ({ side: 'own' as const, minute: 5 })),
        ...Array.from({ length: o.opp ?? 0 }, () => ({ side: 'opp' as const, minute: 8 })),
      ],
    }),
  );
  onMatchday(relay);
}

const vorbei = (v: Page) => abschnitt(v, 'vorbei');
const rows = (v: Page) => vorbei(v).getByTestId('zeile');
const filter = (v: Page, name: string) =>
  v.getByRole('group', { name: 'Mannschaft' }).getByRole('button', { name, exact: true });

test('007 US3-S1 026 US5-S5 US5-S6 "Vorbei" mit Datum, insgesamt 10 Zeilen; Filter "Alle" mit allen Mannschaften, "E1" die 10 jüngsten', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'] });
  for (let w = 1; w <= 12; w++) await playedAgo(relay, links, 'E1', 7 * w, { own: w % 3, opp: 1, away: w % 2 === 0 });
  await playedAgo(relay, links, 'E2', 3, { own: 2, opp: 2, opponent: 'SV Beispielhausen' });
  // E1 spielt heute: die Tafel zeigt das heutige Spiel.
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: MATCHDAY, clock: [['kickoff', 5, 1]] }));
  const v = await openViewer(newDevice, relay, links);
  await expect(phase(v, 'E1')).toHaveText("1. Halbzeit · 6'");

  await expect(v.getByRole('group', { name: 'Mannschaft' }).getByRole('button')).toHaveText(['Alle', 'E1', 'E2', 'E3']);
  await expect(filter(v, 'Alle')).toHaveAttribute('aria-pressed', 'true');
  // 026 F13: bei "Alle" zusammen 10 Zeilen (bisher bis zu 10 je Mannschaft)
  await expect(vorbei(v).getByRole('heading', { level: 2 })).toHaveText('Vorbei');
  await expect(rows(v)).toHaveCount(10);
  await expect(rows(v).first()).toHaveText(/^04\.11\.\s*Feuerbach E2\s*gegen SV Beispielhausen\s·\sEnde\s*2:2$/);
  await expect(rows(v).nth(1)).toHaveText(/^31\.10\.\s*Feuerbach E1\s*gegen TSV Musterstadt\s·\sEnde\s*1:1$/);

  await filter(v, 'E1').click();
  await expect(vorbei(v).getByRole('heading', { level: 2 })).toHaveText('Vorbei · E1 · letzte 10');
  await expect(rows(v)).toHaveCount(10);
  await expect(rows(v).first()).toHaveText(/^31\.10\.\s*gegen TSV Musterstadt\s*Ende\s*1:1$/);
  await expect(rows(v).nth(1)).toHaveText(/^24\.10\.\s*bei TSV Musterstadt\s*Ende\s*2:1$/);
  await expect(rows(v).last()).toHaveText(/^29\.08\./);
});

test('007 US3-S2 026 US4-S2 US4-S3 Filter "E2": nur E2; nach dem Neuladen wieder "E2"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  await playedAgo(relay, links, 'E1', 7);
  await playedAgo(relay, links, 'E1', 14);
  await playedAgo(relay, links, 'E2', 7, { opponent: 'SV Beispielhausen' });
  await playedAgo(relay, links, 'E2', 14, { opponent: 'FC Probestadt' });
  const v = await openViewer(newDevice, relay, links);
  // 026 US5: heute kein Spiel, frühere Spiele unter "Vorbei"
  await expect(v.getByTestId('spieltag-leer')).toContainText('Heute kein Spiel');
  await expect(rows(v)).toHaveCount(4);
  await filter(v, 'E2').click();
  await expect(filter(v, 'E2')).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(v)).toHaveText([/31\.10\..*gegen SV Beispielhausen/, /24\.10\..*gegen FC Probestadt/]);
  await v.reload();
  await expect(filter(v, 'E2')).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(v)).toHaveCount(2);
});

test('007 US3-S3 026 US1-S8 das heutige Spiel steht einmal unter "Vorbei", davor mit Anpfiffzeit, danach frühere mit Datum', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E3'] });
  await playedAgo(relay, links, 'E3', 7, { opponent: 'SG Beispieltal' });
  await playedAgo(relay, links, 'E3', 0, { gameId: 'heute', opponent: 'FC Heute', own: 4, opp: 2 });
  const v = await openViewer(newDevice, relay, links);
  await expect(ergebnis(v, 'E3').first()).toHaveText('4:2');
  await expect(rows(v)).toHaveText([/FC Heute/, /31\.10\..*gegen SG Beispieltal/]);
  await expect(vorbei(v)).toContainText('FC Heute');
  await expect(vorbei(v).getByText('FC Heute')).toHaveCount(1);
});

test('007 US3-S4 gelöschtes oder auf "Nicht live senden" gestelltes Spiel verschwindet auch aus "Vorbei"', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1'] });
  await playedAgo(relay, links, 'E1', 3);
  await playedAgo(relay, links, 'E1', 10, { gameId: 'weg', opponent: 'FC Gelöscht' });
  await playedAgo(relay, links, 'E1', 17, { gameId: 'aus', opponent: 'SV Nichtlive' });
  const v = await openViewer(newDevice, relay, links);
  await expect(rows(v)).toHaveText([/04\.11\..*TSV Musterstadt/, /FC Gelöscht/, /SV Nichtlive/]);
  const gone = (gameId: string, state: 'deleted' | 'off') =>
    sendAs(relay, links.trainer, { v: 1, kind: 'game', state, gameId, team: 'E1', sentAt: MATCHDAY, h: 0 });
  await gone('weg', 'deleted');
  await expect(rows(v)).toHaveText([/04\.11\..*TSV Musterstadt/, /SV Nichtlive/]);
  await gone('aus', 'off');
  await expect(rows(v)).toHaveText([/04\.11\..*TSV Musterstadt/]);
});

test('007 US3-S5 026 US5-S1 ohne frühere Spiele kein Abschnitt "Vorbei"; Mannschaft ohne frühere Spiele: nur der Block', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
  onMatchday(relay);
  await sendAs(relay, links.trainer, liveSnap({ team: 'E1', now: MATCHDAY, clock: [['kickoff', 5, 1]] }));
  const v = await openViewer(newDevice, relay, links);
  await expect(tafel(v, 'E1')).toBeVisible();
  await expect(vorbei(v)).toHaveCount(0);

  await playedAgo(relay, links, 'E1', 7);
  await expect(vorbei(v)).toBeVisible();
  await expect(rows(v)).toHaveCount(1);
  await filter(v, 'E2').click();
  await expect(vorbei(v)).toHaveCount(0);
  await expect(v.getByTestId('spieltag-leer')).toContainText('Heute kein Spiel für E2');
});

test('007 US3 006 FR-L18 mit früheren Spielen unter "Vorbei" bei 320 pt Breite ohne waagrechtes Scrollen', async ({
  page,
  recorded,
  relay,
  newDevice,
}) => {
  const links = await createLive(page, recorded, { teams: ['E1', 'E2', 'E3'] });
  for (const team of ['E1', 'E2', 'E3'])
    await playedAgo(relay, links, team, 7, { opponent: 'SGM SV Prag Stuttgart/TSV Weilimdorf' });
  const v = await openViewer(newDevice, relay, links);
  await v.setViewportSize({ width: 320, height: 640 });
  await expect(rows(v)).toHaveCount(3);
  await expect(zeile(v, 'E1')).toBeVisible();
  const scroll = await v.evaluate(() => {
    const el = document.scrollingElement as HTMLElement;
    return { sw: el.scrollWidth, iw: window.innerWidth };
  });
  expect(scroll.sw).toBeLessThanOrEqual(scroll.iw);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`007 US3 026 US5 "Vorbei" mit früheren Spielen ${scheme === 'light' ? 'hell' : 'dunkel'} ungefiltert und gefiltert ohne axe-Verstöße`, async ({
    page,
    recorded,
    relay,
    newDevice,
  }) => {
    const links = await createLive(page, recorded, { teams: ['E1', 'E2'] });
    await playedAgo(relay, links, 'E1', 7, { own: 3, opp: 1 });
    await playedAgo(relay, links, 'E2', 3, { own: 0, opp: 2, away: true });
    const v = await openViewer(newDevice, relay, links, scheme);
    await expect(rows(v)).toHaveCount(2);
    expect((await new AxeBuilder({ page: v }).analyze()).violations).toEqual([]);
    await filter(v, 'E2').click();
    await expect(rows(v)).toHaveCount(1);
    expect((await new AxeBuilder({ page: v }).analyze()).violations).toEqual([]);
  });
}
