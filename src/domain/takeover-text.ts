/**
 * Spec 025 FR-F34, FR-F35: Wortlaut aller Rückfragen und Hinweise zum Übernehmen. `who` ist `tickerWho(...)`: Name,
 * "Trainer <Name>", "Trainer" oder null ("Ein anderes Handy"). Geschlechtsneutral, nie "Das andere Handy".
 * Teile mit `tag` stehen in der Oberfläche farbig hervorgehoben (Spec 024 FR-E06).
 */

export type Part = string | { tag: string };

export const OTHER_PHONE = 'Ein anderes Handy';

/** Klartext eines Satzes aus Teilen (Tests, Screenreader). */
export const plain = (parts: Part[]): string => parts.map((p) => (typeof p === 'string' ? p : p.tag)).join('');

/** Zeile 1: Satz in der Start-Rückfrage "E2 übernehmen". */
export const startSentence = (who: string | null): Part[] =>
  who === null ? [`${OTHER_PHONE} erfasst nur noch für sich.`] : [{ tag: who }, ' erfasst nur noch für sich.'];

/** Zeile 2: Titel der Rückfrage auf der Karte; `staleMinutes` ab 5 Minuten ohne Meldung. */
export function cardTitle(who: string | null, state: string, staleMinutes: number | null): Part[] {
  if (staleMinutes !== null) {
    return [
      'Von ',
      who === null ? 'einem anderen Handy' : { tag: who },
      ` kommt seit ${staleMinutes} Min nichts. Übernehmen?`,
    ];
  }
  return [who === null ? OTHER_PHONE : { tag: who }, ` tickert bereits (${state}). Übernehmen?`];
}

/** Zeile 2: Untertitel "Bei Paul steht danach „Anna tickert jetzt E2“, von dort kommt nichts mehr." */
export function cardSubtitle(who: string | null, me: string, team: string): Part[] {
  const after = `steht danach „${me} tickert jetzt ${team}“, von dort kommt nichts mehr.`;
  return who === null ? [`Dort ${after}`] : ['Bei ', { tag: who }, ` ${after}`];
}

/** Zeile 5: "Neues Spiel", Einleitung vor der Zusammenfassung des laufenden Spiels ("…: <Zusammenfassung>."). */
export function newGameRunning(who: string | null, team: string): Part[] {
  return who === null
    ? [`${OTHER_PHONE} überträgt bereits das Spiel der ${team}: `]
    : [{ tag: who }, ` tickert bereits das Spiel der ${team}: `];
}

/** Zeile 5: wo Karten, Wechsel und Lesezeichen bleiben ("… bleiben bei Paul."). */
export const keepsWith = (who: string | null): Part[] =>
  who === null ? ['auf dem anderen Handy'] : ['bei ', { tag: who }];

/** Zeile 6: Rückfrage bei der Vormerkung im Spielplan. */
export const planAfter = (who: string | null): Part[] => [
  who === null ? OTHER_PHONE : { tag: who },
  ' sieht danach, dass du tickerst.',
];

/** Zeile 7: Hinweis auf dem abgelösten Handy; `who` ist hier, wer übernommen hat. */
export const handedOverHint = (who: string | null, team: string): Part[] => [
  who === null ? OTHER_PHONE : { tag: who },
  ` tickert jetzt ${team}. Hier wird nur noch lokal erfasst.`,
];

/**
 * Zeile 3 (Spec 028 US2-S4): Beschreibung von "Spiel übernehmen" im Spielmenü der Trainer. `me` ist der Name dieses
 * Handys ("Trainer Jonas", ohne hinterlegten Namen "Trainer"); `staleMinutes` ab 5 Minuten ohne Meldung.
 */
export function watchDescription(who: string | null, me: string, staleMinutes: number | null): Part[] {
  const first: Part[] =
    staleMinutes === null
      ? [who === null ? OTHER_PHONE : { tag: who }, ' tickert gerade.']
      : ['Von ', who === null ? 'einem anderen Handy' : { tag: who }, ` kommt seit ${staleMinutes} Min nichts.`];
  const after = ` steht danach „${me} tickert jetzt“, von dort kommt nichts mehr. Für einen falschen Torschützen reicht das Korrigieren nach dem Schlusspfiff.`;
  return [...first, ...(who === null ? [` Dort${after}`] : [' Bei ', { tag: who }, after])];
}
