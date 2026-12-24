// The player's switches, wired to the things they switch.

import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";

import type { Progress } from "../game/progress";
import { haptics } from "../haptics";
import { sound } from "../sound";

/**
 * The stored preferences own vibration, sound and music from the moment they
 * load. Returns what to call on the first touch.
 *
 * Music waits for the stored preference, so a player who turned it off never
 * hears a bar of it on launch. Browsers refuse to start audio before the page has
 * been touched (and throw for asking), so on the web it waits for that as well.
 */
export function useSwitches(progress: Progress, loaded: boolean): () => void {
  useEffect(() => haptics.setEnabled(progress.haptics), [progress.haptics]);
  useEffect(() => sound.setEnabled(progress.sound), [progress.sound]);

  const touched = useRef(Platform.OS !== "web");
  useEffect(() => {
    if (loaded && touched.current) sound.setMusic(progress.music);
  }, [loaded, progress.music]);

  return useCallback(() => {
    if (touched.current || !loaded) return;
    touched.current = true;
    sound.setMusic(progress.music);
  }, [loaded, progress.music]);
}
