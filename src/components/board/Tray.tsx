// The wooden tray everything stands in: the board's, and the home screen's. Each
// region brings its own wood and dresses the corners its own way (`TrayTrim`).
//
// It is drawn as a thing with thickness, lit from the top left like every toy in
// it: a face that catches the light at the top and loses it at the bottom, a front
// edge below it in shade, a little grain, mitred corners, and a dark lip where the
// lawn sits down inside it. The lawn's own picture carries the other half of that —
// the shadow the frame throws on the grass (`Lawn`).

import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, G, Line, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import type { RegionId } from "../../game/levels";
import { lookFor } from "../../theme";
import { darker, lighter, rnd } from "../scenery/kit";
import { TrayTrim } from "./TrayTrim";

/** The lit top edge of the tray; the row clues step down past it. */
export const TRAY_TOP = 2;
/** The front of the tray, seen below its face. */
const TRAY_FOOT = 8;
/** What the tray adds to a board's height, over its frame. */
export const TRAY_EDGES = TRAY_TOP + TRAY_FOOT;

export function Tray({
  region,
  frame,
  width,
  height,
  children,
}: {
  /** Whose tray. Plain wood, undressed, if unset. */
  region?: RegionId;
  /** How thick the wood is. */
  frame: number;
  /** What it holds, inside the frame. */
  width: number;
  height: number;
  children: React.ReactNode;
}) {
  const { wood } = lookFor(region);
  const round = frame + 6;
  return (
    <View
      style={[
        styles.tray,
        {
          paddingHorizontal: frame,
          paddingTop: frame + TRAY_TOP,
          paddingBottom: frame + TRAY_FOOT,
          borderRadius: round,
          backgroundColor: wood[2],
        },
      ]}
    >
      <Wood wood={wood} frame={frame} width={width + frame * 2} height={height + frame * 2 + TRAY_TOP} round={round} />
      {children}
      {region ? (
        <TrayTrim
          region={region}
          width={width + frame * 2}
          height={TRAY_TOP + height + frame * 2 + TRAY_FOOT * 0.4}
          unit={frame}
          round={round}
        />
      ) : null}
    </View>
  );
}

/** The frame's face, `width` × `height`, with its front edge showing below. */
const Wood = React.memo(function Wood({
  wood,
  frame,
  width,
  height,
  round,
}: {
  wood: readonly [string, string, string];
  frame: number;
  width: number;
  height: number;
  round: number;
}) {
  const [face, light, shade] = wood;
  const id = `wood-${face.slice(1)}`;
  const grain = useMemo(() => grainOf(width, height, frame), [width, height, frame]);
  const mitre = frame * 0.95;
  return (
    <Svg width={width} height={height + TRAY_FOOT} style={styles.wood}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor={lighter(light, 0.12)} />
          <Stop offset="0.45" stopColor={face} />
          <Stop offset="1" stopColor={darker(face, 0.08)} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} rx={round} fill={`url(#${id})`} />
      <Path d={grain} stroke={shade} strokeOpacity={0.3} strokeWidth={0.9} strokeLinecap="round" fill="none" />
      <G stroke={shade} strokeOpacity={0.45} strokeWidth={1}>
        <Line x1={frame * 0.4} y1={frame * 0.4} x2={mitre} y2={mitre} />
        <Line x1={width - frame * 0.4} y1={frame * 0.4} x2={width - mitre} y2={mitre} />
        <Line x1={frame * 0.4} y1={height - frame * 0.4} x2={mitre} y2={height - mitre} />
        <Line x1={width - frame * 0.4} y1={height - frame * 0.4} x2={width - mitre} y2={height - mitre} />
      </G>
      {/* the light along the top of the rim, and the line where the face turns down */}
      <Rect x={1} y={1} width={width - 2} height={height - 2} rx={round - 1} fill="none" stroke={lighter(light, 0.45)} strokeOpacity={0.75} strokeWidth={1.4} />
      <Path
        d={`M ${round},${height - 0.7} L ${width - round},${height - 0.7}`}
        stroke={darker(shade, 0.1)}
        strokeOpacity={0.55}
        strokeWidth={1.4}
      />
      {/* the lip the lawn sits down inside */}
      <Rect
        x={frame - 2}
        y={frame + TRAY_TOP - 2.5}
        width={width - frame * 2 + 4}
        height={height - frame * 2 - TRAY_TOP + 4.5}
        rx={6}
        fill={darker(shade, 0.3)}
      />
    </Svg>
  );
});

/** A few long strokes of grain down each side of the frame, never two alike. */
function grainOf(w: number, h: number, frame: number): string {
  let d = "";
  const stroke = (i: number, long: number, at: (along: number, across: number) => [number, number]) => {
    const start = (0.06 + rnd(i, 60) * 0.7) * long;
    const run = (0.1 + rnd(i, 61) * 0.2) * long;
    const across = frame * (0.2 + rnd(i, 62) * 0.6);
    const [x0, y0] = at(start, across);
    const [xm, ym] = at(start + run / 2, across + (rnd(i, 63) - 0.5) * frame * 0.22);
    const [x1, y1] = at(Math.min(long * 0.94, start + run), across);
    d += `M ${x0},${y0} Q ${xm},${ym} ${x1},${y1} `;
  };
  for (let i = 0; i < 6; i++) {
    stroke(i, w, (a, b) => [a, b]);
    stroke(i + 20, w, (a, b) => [a, h - b]);
    stroke(i + 40, h, (a, b) => [b, a]);
    stroke(i + 60, h, (a, b) => [w - b, a]);
  }
  return d;
}

/**
 * The rail a side's number signs stand on: a plank of the tray's own wood, tucked
 * in behind its frame.
 *
 * The signs used to hang in the open sky, with clouds drifting behind the digits
 * and nothing to say they belonged to the board at all. On a rail they are part of
 * the tray, and every digit in the game is read against the same quiet wood.
 */
export function ClueRail({
  region,
  column,
  length,
  gutter,
  tuck,
}: {
  region?: RegionId;
  /** Above the tray, for the columns' counts — or beside it, for the rows'. */
  column: boolean;
  length: number;
  gutter: number;
  /** How far it runs in under the frame. */
  tuck: number;
}) {
  const [face, light, shade] = lookFor(region).wood;
  const thick = gutter - 1;
  const round = Math.min(14, thick * 0.42);
  return (
    <View
      pointerEvents="none"
      style={[
        styles.rail,
        {
          backgroundColor: darker(face, 0.05),
          borderColor: shade,
          borderTopLeftRadius: round,
        },
        column
          ? {
              width: length,
              height: thick + tuck,
              borderTopRightRadius: round,
              borderTopColor: lighter(light, 0.2),
              borderTopWidth: 2,
              borderRightWidth: 1,
            }
          : {
              width: thick + tuck,
              height: length,
              borderBottomLeftRadius: round,
              borderTopColor: lighter(light, 0.2),
              borderTopWidth: 1.5,
              borderLeftWidth: 1,
              borderBottomWidth: 4,
            },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  tray: {
    shadowColor: "#1D2A20",
    shadowOpacity: 0.34,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 9,
  },
  wood: { position: "absolute", left: 0, top: 0 },
  rail: { opacity: 1 },
});
