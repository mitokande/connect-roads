import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { today } from "../game/daily";

/**
 * Today, kept true. A phone is left on the home screen overnight and picked up
 * the next morning, and a screen that worked the date out once would still be
 * offering yesterday's road — so it is worked out again whenever the app comes
 * back, and once more as midnight passes with it open.
 */
export function useToday(): number {
  const [day, setDay] = useState(today);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      setDay(today());
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      clearTimeout(timer);
      timer = setTimeout(refresh, midnight.getTime() - now.getTime() + 1000);
    };
    refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
  return day;
}
