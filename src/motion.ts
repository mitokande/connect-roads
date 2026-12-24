// Every way things move, in one place: the loops the backdrops drift on, the
// swing a ring breathes with, the spring a card arrives by, the shake that says
// no.
//
// All of it is native-driver — transforms and opacities, handed over whole — so
// nothing here costs the JS thread anything while the player is dragging road.
//
// **Reduced motion.** A phone can be told that movement makes its owner ill, and
// this game has a lot of it that means nothing: clouds, snow, confetti, a bobbing
// logo. With that switch on, everything ambient holds still — each loop simply
// stands at its starting point, so the scene is a picture rather than an empty
// one. What *tells* the player something still moves: the hand that shows a
// gesture, the light running down a finished road, and the convoy that drives it.

import { useEffect, useRef, useSyncExternalStore } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";

let reduced = false;
const listeners = new Set<() => void>();
const setReduced = (on: boolean) => {
  if (on === reduced) return;
  reduced = on;
  for (const tell of listeners) tell();
};
AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
};

/** Has the player asked their phone for less movement? */
export const useReducedMotion = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => reduced,
    () => false,
  );

const useValue = (at: number) => useRef(new Animated.Value(at)).current;

/**
 * A value running 0 → 1 forever over `ms`. It starts `offset` of the way in, so
 * the sky is populated from the first frame rather than filling up.
 */
export function useLoop(ms: number, offset = 0): Animated.Value {
  const t = useValue(offset);
  const still = useReducedMotion();
  useEffect(() => {
    t.setValue(offset);
    if (still) return;
    const linear = { toValue: 1, easing: Easing.linear, useNativeDriver: true };
    let loop: Animated.CompositeAnimation | null = null;
    const first = Animated.timing(t, { ...linear, duration: ms * (1 - offset) });
    first.start(({ finished }) => {
      if (!finished) return;
      t.setValue(0);
      loop = Animated.loop(Animated.timing(t, { ...linear, duration: ms }));
      loop.start();
    });
    return () => {
      first.stop();
      loop?.stop();
    };
  }, [t, ms, offset, still]);
  return t;
}

/**
 * A value swinging 0 → 1 → 0 forever over `ms`, eased like a pendulum: bobbing,
 * breathing, glowing. Things that mount in the same frame swing together, which
 * is how a hint's rings beat as one.
 */
export function useSwing(ms: number, delay = 0): Animated.Value {
  const t = useValue(0);
  const still = useReducedMotion();
  useEffect(() => {
    t.setValue(0);
    if (still) return;
    const half = { duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true };
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, ...half }),
        Animated.timing(t, { toValue: 0, ...half }),
      ]),
    );
    const start = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [t, ms, delay, still]);
  return t;
}

type Spring = { friction?: number; tension?: number; delay?: number };

/**
 * A value springing from 0 to 1 as something arrives — and again whenever `key`
 * changes, for a thing that stays on screen while what it shows is replaced.
 */
export function useArrival(
  key: string | number = 0,
  { friction = 7, tension = 60, delay = 0 }: Spring = {},
): Animated.Value {
  const t = useValue(0);
  useEffect(() => {
    t.setValue(0);
    const spring = Animated.spring(t, { toValue: 1, friction, tension, delay, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [t, key, friction, tension, delay]);
  return t;
}

/** A scale that hops when `key` changes, so a new line of text is noticed. */
export function useHop(key: string, from = 0.9): Animated.Value {
  const t = useValue(1);
  useEffect(() => {
    t.setValue(from);
    const spring = Animated.spring(t, { toValue: 1, friction: 5, tension: 165, useNativeDriver: true });
    spring.start();
    return () => spring.stop();
  }, [t, key, from]);
  return t;
}

/** Where the shake has thrown the board, in turn, and how long each throw takes. */
const SHAKE: readonly (readonly [to: number, ms: number])[] = [
  [1, 50],
  [-1, 60],
  [0.7, 55],
  [-0.4, 50],
  [0, 45],
];
const SHAKE_PX = 10;

/** A sideways offset that shakes its head each time `count` goes up. */
export function useShake(count: number): Animated.AnimatedInterpolation<number> {
  const t = useValue(0);
  useEffect(() => {
    if (!count) return;
    t.setValue(0);
    const shake = Animated.sequence(
      SHAKE.map(([toValue, duration]) => Animated.timing(t, { toValue, duration, useNativeDriver: true })),
    );
    shake.start();
    return () => shake.stop();
  }, [t, count]);
  return t.interpolate({ inputRange: [-1, 1], outputRange: [-SHAKE_PX, SHAKE_PX] });
}

/** The way a card or a board fades in as it lands: solid well before it settles. */
export const fadeIn = (t: Animated.Value) =>
  t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] });

/** Interpolate a 0 → 1 value between two others. */
export const between = (t: Animated.Value, from: number, to: number) =>
  t.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
