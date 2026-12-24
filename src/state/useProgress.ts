// The player's progress, kept on the device. What any of it *means* is
// `src/game/progress.ts`; this only loads it, holds it and writes it back.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";

import { NEW_PLAYER, readProgress, type Progress } from "../game/progress";

// Named for the game as it shipped first. It is a key, not a label: renaming
// it would quietly wipe every existing player's progress.
const STORE_KEY = "tracks.progress.v1";

export function useProgress() {
  const [progress, setProgress] = useState<Progress>(NEW_PLAYER);
  const [loaded, setLoaded] = useState(false);

  /**
   * Progress as it is *now*, not as last rendered. Two things can change it in
   * one breath — a win that pays a hint while the last one is being spent — and
   * the second has to build on the first rather than on the screen.
   */
  const latest = useRef(progress);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORE_KEY)
      .then((raw) => (raw ? readProgress(JSON.parse(raw)) : NEW_PLAYER))
      // Unreadable: a new player's progress, and a game that still opens.
      .catch(() => NEW_PLAYER)
      .then((stored) => {
        if (!alive) return;
        latest.current = stored;
        setProgress(stored);
        setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const update = useCallback((change: (p: Progress) => Progress) => {
    const next = change(latest.current);
    if (next === latest.current) return;
    latest.current = next;
    setProgress(next);
    AsyncStorage.setItem(STORE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const patch = useCallback(
    (fields: Partial<Progress>) => update((p) => ({ ...p, ...fields })),
    [update],
  );

  return { progress, loaded, latest, update, patch };
}
