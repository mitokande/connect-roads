// Something alive in each region's sky.
//
// The far ridge is where a region's skyline stands — windmills, a lighthouse,
// a castle — and on the board screen the board itself covers most of it, so in
// play a region was mostly a sky colour. The sky above the board is the one
// stretch of backdrop that always shows, and this is what moves through it: a
// flock over the meadows, a balloon over the village, gulls at the harbour, a
// cable car over Frost Valley, paper lanterns rising over Lantern Town, a little
// dragon over Castle Hill.
//
// The same rules as the weather: small, slow, and native-driver transforms and
// opacities only, so none of it costs the JS thread anything while the player
// is drawing road. It lives inside `Scenery`, behind every control, and nothing
// in it ever touches the board.

import React from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, { Ellipse, Line, Path } from "react-native-svg";

import { SKY_ART } from "../../art";
import type { RegionId } from "../../game/levels";
import { useLoop, useSwing } from "../../motion";
import { Picture } from "../ui/Picture";
import { rnd } from "./kit";

/** The small flocks are drawn, because they beat their wings; everything bigger is painted. */
type Flock = "bird" | "gull" | "bat";
type Kind = Flock | "balloonRed" | "balloonBlue" | "plane" | "eagle" | "glider" | "gondola" | "lantern" | "kitePink" | "kiteBlue" | "dragon";

type Mover = {
  kind: Kind;
  /** Height within the band, 0 at its top. */
  y: number;
  /** Height in units (a unit is about a twentieth of the screen width). */
  size: number;
  /** One crossing, in ms. */
  ms: number;
  /** How far into its crossing it starts, so the sky is never empty on arrival. */
  offset: number;
  /** 1 flies left to right, -1 right to left. */
  dir?: 1 | -1;
  /** Up-and-down drift, in units. */
  bob?: number;
};

/** A flock: the same crossing, a few lengths apart, so they fly together. */
const flock = (kind: Flock, y: number, offset: number, ms: number, dir: 1 | -1 = 1, n = 3): Mover[] =>
  Array.from({ length: n }, (_, i) => ({
    kind,
    y: y + [0, 0.18, -0.14, 0.3][i % 4],
    size: [0.7, 0.55, 0.5, 0.45][i % 4],
    ms,
    offset: offset + i * 0.022 * dir,
    dir,
  }));

const LIFE: Record<RegionId, Mover[]> = {
  meadow: flock("bird", 0.35, 0.12, 30000),
  village: [
    { kind: "balloonRed", y: 0.68, size: 3.2, ms: 80000, offset: 0.3, bob: 0.25 },
    ...flock("bird", 0.25, 0.7, 32000, -1, 2),
  ],
  market: [
    { kind: "balloonBlue", y: 0.68, size: 3, ms: 90000, offset: 0.62, dir: -1, bob: 0.25 },
    ...flock("bird", 0.2, 0.2, 30000, 1, 2),
  ],
  riverside: flock("gull", 0.4, 0.3, 28000, -1),
  metropolis: [{ kind: "plane", y: 0.75, size: 1.9, ms: 34000, offset: 0.25, dir: -1 }],
  pass: [{ kind: "eagle", y: 0.7, size: 2.3, ms: 46000, offset: 0.45, bob: 0.35 }],
  summit: [{ kind: "glider", y: 0.75, size: 3, ms: 60000, offset: 0.2, bob: 0.4 }],
  harbour: flock("gull", 0.35, 0.55, 26000),
  orchard: flock("bird", 0.3, 0.4, 30000, -1),
  canyon: [{ kind: "eagle", y: 0.7, size: 2.2, ms: 50000, offset: 0.15, bob: 0.3 }],
  isles: flock("gull", 0.45, 0.2, 24000, 1, 2),
  frost: [{ kind: "gondola", y: 0.5, size: 2.2, ms: 42000, offset: 0.35 }],
  lantern: [0.12, 0.38, 0.64, 0.86].map((x, i) => ({
    kind: "lantern" as const,
    y: x,
    size: 1.7 - (i % 2) * 0.4,
    ms: 16000 + i * 3000,
    offset: (i * 0.29) % 1,
  })),
  ember: flock("bat", 0.35, 0.3, 22000, -1),
  blossom: [
    { kind: "kitePink", y: 0.75, size: 2.7, ms: 4200, offset: 0.16 },
    { kind: "kiteBlue", y: 0.85, size: 2.4, ms: 5200, offset: 0.84 },
  ],
  castle: [{ kind: "dragon", y: 0.75, size: 2.6, ms: 52000, offset: 0.3, dir: -1, bob: 0.35 }],
};

export const SkyLife = React.memo(function SkyLife({
  region,
  w,
  h,
  band,
}: {
  region: RegionId;
  w: number;
  h: number;
  /** The stretch of sky to fly through, as fractions of the screen height. */
  band: readonly [number, number];
}) {
  const u = Math.max(14, Math.min(34, w * 0.05));
  const top = h * band[0];
  const span = h * (band[1] - band[0]);
  const movers = LIFE[region];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {region === "frost" ? <Cable w={w} top={top} span={span} /> : null}
      {movers.map((m, i) =>
        m.kind === "kitePink" || m.kind === "kiteBlue" ? (
          <Kite key={i} m={m} x={w * (i % 2 ? 0.84 : 0.14)} y={top + span * m.y} u={u} />
        ) : m.kind === "lantern" ? (
          <SkyLantern key={i} m={m} x={w * m.y} top={top} span={span} u={u} />
        ) : m.kind === "gondola" ? (
          <Gondola key={i} m={m} w={w} top={top} span={span} u={u} />
        ) : (
          <Crossing key={i} m={m} w={w} y={top + span * m.y} u={u} />
        ),
      )}
    </View>
  );
});

/** Anything that flies straight across: left to right, or back. */
function Crossing({ m, w, y, u }: { m: Mover; w: number; y: number; u: number }) {
  const t = useLoop(m.ms, ((m.offset % 1) + 1) % 1);
  const bob = useSwing(5200 + m.size * 1300);
  const s = m.size * u;
  const dir = m.dir ?? 1;
  const width = isFlock(m.kind) ? s * 2 : s * SKY_ART[m.kind].aspect;
  const from = dir === 1 ? -width : w + width * 0.2;
  const to = dir === 1 ? w + width * 0.2 : -width;
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: 0,
        top: y - s / 2,
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) },
          { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, (m.bob ?? 0.08) * u] }) },
          // Every picture faces right; flying left, it is mirrored.
          { scaleX: dir },
        ],
      }}
    >
      {isFlock(m.kind) ? <FlockBird kind={m.kind} s={s} /> : <Painted kind={m.kind} tall={s} />}
    </Animated.View>
  );
}

const isFlock = (kind: Kind): kind is Flock => kind === "bird" || kind === "gull" || kind === "bat";

function Painted({ kind, tall }: { kind: Exclude<Kind, Flock>; tall: number }) {
  const { src, aspect } = SKY_ART[kind];
  return <Picture src={src} width={tall * aspect} height={tall} />;
}

/** One of a flock, facing right, in its own box about `2s` wide. */
function FlockBird({ kind, s }: { kind: Flock; s: number }) {
  if (kind === "bat") return <Bat s={s} />;
  return kind === "gull" ? <Flapper s={s} colour="#FFFFFF" under="#7C8DA6" /> : <Flapper s={s} colour="#3A3F55" />;
}

/** A wing-beat as two drawings and a native opacity swap between them. */
function useBeat(ms: number) {
  const t = useLoop(ms, 0);
  const up = t.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [1, 1, 0, 0] });
  const down = t.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0, 0, 1, 1] });
  return { up, down };
}

/** A small bird as a child draws one: two arcs, beating. */
function Flapper({ s, colour, under }: { s: number; colour: string; under?: string }) {
  const beat = useBeat(560);
  const w = s * 1.4;
  const h = s * 0.7;
  const wing = (lift: number) =>
    `M ${w * 0.04},${h * (0.5 + lift * 0.1)} Q ${w * 0.27},${h * (0.5 - lift * 0.45)} ${w * 0.5},${h * 0.62} Q ${w * 0.73},${h * (0.5 - lift * 0.45)} ${w * 0.96},${h * (0.5 + lift * 0.1)}`;
  const stroke = Math.max(1.6, s * 0.12);
  const draw = (lift: number) => (
    <Svg width={w} height={h}>
      {under ? <Path d={wing(lift)} stroke={under} strokeWidth={stroke + 1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
      <Path d={wing(lift)} stroke={colour} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
  return (
    <View style={{ width: w, height: h }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: beat.up }]}>{draw(1)}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: beat.down }]}>{draw(-0.2)}</Animated.View>
    </View>
  );
}

/** Ember Ridge's bats: scalloped wings, beating fast. */
function Bat({ s }: { s: number }) {
  const beat = useBeat(320);
  const w = s * 1.6;
  const h = s * 0.8;
  const ink = "#3A2A36";
  const draw = (lift: number) => {
    const ty = h * (0.5 - lift * 0.4);
    return (
      <Svg width={w} height={h}>
        <Path
          d={`M ${w * 0.5},${h * 0.45} L ${w * 0.02},${ty} Q ${w * 0.12},${h * 0.62} ${w * 0.2},${h * 0.58} Q ${w * 0.28},${h * 0.72} ${w * 0.36},${h * 0.6} Q ${w * 0.44},${h * 0.74} ${w * 0.5},${h * 0.62} Q ${w * 0.56},${h * 0.74} ${w * 0.64},${h * 0.6} Q ${w * 0.72},${h * 0.72} ${w * 0.8},${h * 0.58} Q ${w * 0.88},${h * 0.62} ${w * 0.98},${ty} Z`}
          fill={ink}
        />
        <Ellipse cx={w * 0.5} cy={h * 0.5} rx={s * 0.13} ry={s * 0.2} fill={ink} />
        <Path d={`M ${w * 0.46},${h * 0.36} L ${w * 0.47},${h * 0.24} L ${w * 0.5},${h * 0.33} L ${w * 0.53},${h * 0.24} L ${w * 0.54},${h * 0.36} Z`} fill={ink} />
      </Svg>
    );
  };
  return (
    <View style={{ width: w, height: h }}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: beat.up }]}>{draw(1)}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: beat.down }]}>{draw(-0.4)}</Animated.View>
    </View>
  );
}

/** Frost Valley's cable, slung across the sky. */
const cableEnds = (w: number, top: number, span: number) => ({ x0: -10, y0: top + span * 0.15, x1: w + 10, y1: top + span * 0.85 });

function Cable({ w, top, span }: { w: number; top: number; span: number }) {
  const c = cableEnds(w, top, span);
  return (
    <Svg width={w} height={top + span + 40} style={StyleSheet.absoluteFill}>
      <Line x1={c.x0} y1={c.y0} x2={c.x1} y2={c.y1} stroke="#56627A" strokeWidth={1.6} opacity={0.75} />
    </Svg>
  );
}

/** A cable car riding the cable, down and back up, hanging from its wheel. */
function Gondola({ m, w, top, span, u }: { m: Mover; w: number; top: number; span: number; u: number }) {
  const t = useSwing(m.ms);
  const c = cableEnds(w, top, span);
  const tall = m.size * u;
  const width = tall * SKY_ART.gondola.aspect;
  const lineAt = (x: number) => c.y0 + ((x - c.x0) / (c.x1 - c.x0)) * (c.y1 - c.y0);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: -width / 2,
        top: -tall * 0.08,
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [w * 0.08, w * 0.92] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [lineAt(w * 0.08), lineAt(w * 0.92)] }) },
        ],
      }}
    >
      <Painted kind="gondola" tall={tall} />
    </Animated.View>
  );
}

/** A paper sky lantern, lit from the flame at its open mouth, rising until it is gone. */
function SkyLantern({ m, x, top, span, u }: { m: Mover; x: number; top: number; span: number; u: number }) {
  const t = useLoop(m.ms, m.offset);
  const tall = m.size * u;
  const drift = (rnd(Math.round(x), 3) - 0.5) * u * 2;
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x - (tall * SKY_ART.lantern.aspect) / 2,
        top: 0,
        opacity: t.interpolate({ inputRange: [0, 0.12, 0.8, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [top + span + tall, top - tall * 1.4] }) },
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, drift] }) },
        ],
      }}
    >
      <Painted kind="lantern" tall={tall} />
    </Animated.View>
  );
}

/** A diamond kite on the breeze: it bobs and leans, its tail of bows trailing. */
function Kite({ m, x, y, u }: { m: Mover; x: number; y: number; u: number }) {
  const sway = useSwing(m.ms, m.offset * 1000);
  const tall = m.size * u;
  const kind = m.kind === "kiteBlue" ? "kiteBlue" : "kitePink";
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x - (tall * SKY_ART[kind].aspect) / 2,
        top: y - tall / 2,
        transform: [
          { translateY: sway.interpolate({ inputRange: [0, 1], outputRange: [-u * 0.25, u * 0.25] }) },
          { rotate: sway.interpolate({ inputRange: [0, 1], outputRange: ["-9deg", "9deg"] }) },
        ],
      }}
    >
      <Painted kind={kind} tall={tall} />
    </Animated.View>
  );
}
