import { useEffect, useRef } from "react";
import { BackHandler, Platform } from "react-native";

/**
 * Android's system back button. `onBack` returns true when it handled the press
 * (closing a card, leaving a board); returning false passes it on, and in the end
 * lets the app exit.
 *
 * The system asks the newest listener first, so whatever is on top — a card over
 * a board over the app — gets the press before what is under it, simply by having
 * mounted later. That only holds if a listener keeps its place, so each is added
 * once and reads the latest callback, rather than being replaced every time the
 * callback changes and jumping the queue.
 */
export function useBackHandler(onBack: () => boolean) {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => latest.current());
    return () => sub.remove();
  }, []);
}
