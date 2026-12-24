// What drifts across each region's sky: clouds, snow, falling leaves, petals,
// rising embers, stars. A dozen things at a time at most, slow, and every one a
// native-driver transform or opacity, so the weather costs the JS thread nothing
// while the player is dragging road.

import { Animated } from "react-native";

import { SKY_ART } from "../../art";
import { useLoop, useSwing } from "../../motion";
import type { Look, Weather } from "../../theme";
import { Picture } from "../ui/Picture";
import { rnd } from "./kit";

export function WeatherLayer({ kind, look, w, h, base }: { kind: Weather; look: Look; w: number; h: number; base: number }) {
  const warm = !!look.dusk;
  const clouds = (n: number) =>
    [
      <Cloud key="c0" kind="cloudBig" warm={warm} y={h * 0.075} size={w * 0.3} span={w} ms={70000} offset={0.62} />,
      <Cloud key="c1" kind="cloudSmall" warm={warm} y={h * 0.2} size={w * 0.17} span={w} ms={95000} offset={0.3} />,
      <Cloud key="c2" kind="cloudWide" warm={warm} y={h * 0.29} size={w * 0.27} span={w} ms={120000} offset={0.8} />,
    ].slice(0, n);
  switch (kind) {
    case "clouds":
      return <>{clouds(3)}</>;
    case "snow":
      return (
        <>
          {Array.from({ length: 18 }, (_, i) => (
            <Fall key={i} i={i} w={w} h={h} kind="snow" />
          ))}
        </>
      );
    case "leaves":
      return (
        <>
          {clouds(2)}
          {Array.from({ length: 9 }, (_, i) => (
            <Fall key={i} i={i} w={w} h={h} kind="leaf" />
          ))}
        </>
      );
    case "petals":
      return (
        <>
          {clouds(2)}
          {Array.from({ length: 12 }, (_, i) => (
            <Fall key={i} i={i} w={w} h={h} kind="petal" />
          ))}
        </>
      );
    case "embers":
      return (
        <>
          {clouds(1)}
          {Array.from({ length: 12 }, (_, i) => (
            <Ember key={i} i={i} w={w} h={h} base={base} />
          ))}
        </>
      );
    case "stars":
      return (
        <>
          {Array.from({ length: 7 }, (_, i) => (
            <Twinkle key={i} i={i} w={w} h={base} />
          ))}
        </>
      );
  }
}

/** One puffy cloud, drifting left to right forever: white by day, warmed by a low sun. */
function Cloud({
  kind,
  warm,
  y,
  size,
  span,
  ms,
  offset,
}: {
  kind: "cloudBig" | "cloudWide" | "cloudSmall";
  warm: boolean;
  y: number;
  size: number;
  span: number;
  ms: number;
  offset: number;
}) {
  const t = useLoop(ms, offset);
  const { src, aspect } = SKY_ART[warm ? (`${kind}Warm` as const) : kind];
  return (
    <Animated.View
      style={{
        position: "absolute",
        top: y,
        left: 0,
        opacity: 0.94,
        transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-size, span + size * 0.2] }) }],
      }}
    >
      <Picture src={src} width={size} height={size / aspect} />
    </Animated.View>
  );
}

const LEAVES = ["#E8743B", "#D9483B", "#F2B33D", "#C8662E"];
const PETALS = ["#FFC2DA", "#FFB0CF", "#FFD6E6"];

/**
 * Something falling the height of the screen, swaying as it goes: a snowflake, a
 * leaf turning over, a petal. Flat views, not SVG — there can be a dozen of them,
 * and a coloured rounded rectangle is all a leaf is at this size.
 */
function Fall({ i, w, h, kind }: { i: number; w: number; h: number; kind: "snow" | "leaf" | "petal" }) {
  const ms = (kind === "snow" ? 11000 : 14000) + rnd(i, 30) * 9000;
  const t = useLoop(ms, rnd(i, 31));
  const size = kind === "snow" ? 3 + rnd(i, 32) * 4 : kind === "leaf" ? 8 + rnd(i, 32) * 5 : 6 + rnd(i, 32) * 3;
  const sway = 10 + rnd(i, 33) * 18;
  const drift = kind === "snow" ? 0 : 30 + rnd(i, 34) * 40;
  const colour = kind === "snow" ? "#FFFFFF" : kind === "leaf" ? LEAVES[i % LEAVES.length] : PETALS[i % PETALS.length];
  const turns = kind === "snow" ? 0 : 1 + Math.floor(rnd(i, 35) * 2);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: rnd(i, 36) * w - drift / 2,
        top: 0,
        width: size,
        height: kind === "snow" ? size : size * 0.62,
        backgroundColor: colour,
        opacity: kind === "snow" ? 0.85 : 0.9,
        borderRadius: kind === "snow" ? size / 2 : 0,
        borderTopLeftRadius: size,
        borderBottomRightRadius: size,
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-20, h + 20] }) },
          {
            translateX: t.interpolate({
              inputRange: [0, 0.25, 0.5, 0.75, 1],
              outputRange: [0, sway + drift * 0.25, drift * 0.5, -sway + drift * 0.75, drift],
            }),
          },
          { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${turns * 360}deg`] }) },
        ],
      }}
    />
  );
}

/** A spark rising off the hills and dying out on the way up. */
function Ember({ i, w, h, base }: { i: number; w: number; h: number; base: number }) {
  const t = useLoop(7000 + rnd(i, 40) * 6000, rnd(i, 41));
  const size = 2.5 + rnd(i, 42) * 3;
  const rise = h * (0.25 + rnd(i, 43) * 0.25);
  const start = base + (h - base) * (0.3 + rnd(i, 44) * 0.6);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: rnd(i, 45) * w,
        top: start,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: i % 3 ? "#FF9A4A" : "#FFD27A",
        opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 0.95, 0.6, 0] }),
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, -rise] }) },
          { translateX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 8 - rnd(i, 46) * 16, 4] }) },
        ],
      }}
    />
  );
}

/** A star that brightens and fades, somewhere in the night sky. */
function Twinkle({ i, w, h }: { i: number; w: number; h: number }) {
  const t = useSwing(2600 + rnd(i, 54) * 2400, rnd(i, 50) * 2400);
  const size = 3 + rnd(i, 51) * 2.5;
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: rnd(i, 52) * w,
        top: Math.pow(rnd(i, 53), 1.4) * h * 0.8,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "#FFFFFF",
        opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.15, 1] }),
        transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.3] }) }],
      }}
    />
  );
}
