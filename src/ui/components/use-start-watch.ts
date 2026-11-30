import { useEffect, useState } from 'preact/hooks';
import type { LiveSpieltag } from '../../domain/types';
import { listGames } from '../../platform/db';
import { shareStartWatch, type StartWatch } from '../../platform/live-watch';
import { useNow } from '../hooks';

/**
 * Spec 018 FR-006, Spec 028 R-S2: Der Empfang des Starts, solange der Start sichtbar ist. Kopfbereich (Tafel), Karte
 * "VON ELTERN GETICKERT" und die Unterzeile von "Spiele verfolgen" holen ihn sich über `shareStartWatch`: zusammen
 * eine Verbindung. Ohne `live` (nicht gekoppelt) gibt es keinen Empfänger und keine Verbindung (FR-C10).
 */
export function useStartWatch(live: LiveSpieltag | null): {
  watch: StartWatch | null;
  /** Spiele, die dieses Handy selbst sendet (ohne abgegebene), null bis geladen (FR-C06). */
  localIds: string[] | null;
  /** Alle Spiele dieses Handys, auch abgegebene (Spec 024 US5). */
  allIds: string[];
  /** Neu zeichnen, wenn ein Eltern-Spiel beantwortet und angelegt wurde. */
  addGame: (id: string) => void;
} {
  const [watch, setWatch] = useState<StartWatch | null>(null);
  const [ids, setIds] = useState<{ local: string[]; all: string[] } | null>(null);
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');
  const [, setVersion] = useState(0);
  // Minute und Alter ("vor 3 Min") ändern sich ohne neue Meldung.
  useNow(1000);

  useEffect(() => {
    const onVis = (): void => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    let alive = true;
    void listGames().then((gs) => {
      if (alive)
        setIds({
          local: gs.filter((g) => !g.liveHandedOver).map((g) => g.id),
          all: gs.map((g) => g.id),
        });
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!live || !visible) return;
    const w = shareStartWatch(live);
    const off = w.onChange(() => setVersion((v) => v + 1));
    setWatch(w);
    return () => {
      off();
      w.stop();
      setWatch(null);
    };
  }, [live?.topic, live?.orgPub, visible]);

  return {
    watch,
    localIds: ids?.local ?? null,
    allIds: ids?.all ?? [],
    addGame: (id) => setIds((s) => (s ? { ...s, all: [...s.all, id] } : s)),
  };
}
