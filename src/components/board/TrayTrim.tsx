// The tray's four corners, dressed for the region: daisies in the meadows,
// brass caps at the market, apples in the orchard, snow in Frost Valley, little
// lanterns hanging off the tray in Lantern Town, a turret on each corner of the
// tray on Castle Hill.
//
// The tray is the one part of the world the player looks at every second of a
// board, and a region used to change nothing on it but the colour of its wood.
// The corners are the only parts of it that are free: the clues stand above
// and beside the lawn, the terminals cut through the frame at a cell's middle,
// and the corners are neither — a corner is half a cell from the nearest
// terminal and from the nearest clue at any board size. So a trim sits on the
// corner and keeps to about a frame's width round it, and a touch passes
// straight through it.

import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";

import type { RegionId } from "../../game/levels";
import { darker, lighter } from "../scenery/kit";

const OUT = "rgba(46,42,69,0.35)";

type Corner = "tl" | "tr" | "bl" | "br";
type Draw = (x: number, y: number, r: number, corner: Corner) => React.ReactNode;

/**
 * Overlay for a tray `width` × `height` (its outer box), to be placed so its
 * top-left meets the tray's outer top-left; `unit` is the frame's thickness.
 */
export function TrayTrim({
  region,
  width,
  height,
  unit,
  round,
  top = 0,
}: {
  region: RegionId;
  width: number;
  height: number;
  unit: number;
  /** The tray's corner radius: a trim sits on the curve, not out at the box's corner. */
  round: number;
  /** Where the tray's outer top edge is, relative to the box this is placed in. */
  top?: number;
}) {
  const r = Math.max(9, unit * 1.3);
  const m = r * 2.2; // room round the tray for what overhangs it
  const draw = TRIMS[region];
  // The point of the rounded corner furthest out along its diagonal.
  const k = round * (1 - Math.SQRT1_2);
  const corners: [number, number, Corner][] = [
    [m + k, m + k, "tl"],
    [m + width - k, m + k, "tr"],
    [m + k, m + height - k, "bl"],
    [m + width - k, m + height - k, "br"],
  ];
  return (
    <View pointerEvents="none" style={[styles.box, { left: -m, top: top - m, width: width + 2 * m, height: height + 2 * m }]}>
      <Svg width={width + 2 * m} height={height + 2 * m}>
        {corners.map(([x, y, c]) => (
          <G key={c}>{draw(x, y, r, c)}</G>
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ box: { position: "absolute" } });

// --- the trims ----------------------------------------------------------------
// Each is drawn round the corner point (x, y), about `r` across its middle.
// Corners that hang (lanterns, icicles) hang from the bottom ones only.

const out = (c: Corner) => (c === "tl" || c === "bl" ? -1 : 1);
const down = (c: Corner) => (c === "bl" || c === "br" ? 1 : -1);

function flower(x: number, y: number, r: number, petal: string, eye: string, n = 5, size = 0.5) {
  return (
    <G>
      {Array.from({ length: n }, (_, k) => {
        const a = (k / n) * Math.PI * 2 - Math.PI / 2;
        return <Circle key={k} cx={x + Math.cos(a) * r * 0.5} cy={y + Math.sin(a) * r * 0.5} r={r * size} fill={petal} stroke={OUT} strokeWidth={r * 0.06} />;
      })}
      <Circle cx={x} cy={y} r={r * 0.34} fill={eye} />
    </G>
  );
}

function leaf(x: number, y: number, r: number, angle: number, fill = "#4E9E37") {
  return <Ellipse cx={x} cy={y} rx={r * 0.55} ry={r * 0.26} fill={fill} transform={`rotate(${angle} ${x} ${y})`} />;
}

/** A metal corner cap, folded over both edges, with a rivet. */
function cap(x: number, y: number, r: number, c: Corner, metal: string) {
  const sx = out(c);
  const sy = down(c);
  const len = r * 1.25;
  const t = r * 0.62;
  const d = `M ${x + sx * r * 0.18},${y + sy * r * 0.18} L ${x - sx * len},${y + sy * r * 0.18} L ${x - sx * len},${y - sy * (t - r * 0.18)} L ${x - sx * (t - r * 0.18)},${y - sy * (t - r * 0.18)} L ${x - sx * (t - r * 0.18)},${y - sy * len} L ${x + sx * r * 0.18},${y - sy * len} Z`;
  return (
    <G>
      <Path d={d} fill={metal} stroke={OUT} strokeWidth={r * 0.08} strokeLinejoin="round" />
      <Circle cx={x - sx * r * 0.3} cy={y - sy * r * 0.3} r={r * 0.16} fill={lighter(metal, 0.35)} stroke={darker(metal, 0.3)} strokeWidth={r * 0.06} />
    </G>
  );
}

function ropeKnot(x: number, y: number, r: number) {
  const rope = "#D9B98A";
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 0.62} fill={rope} stroke={OUT} strokeWidth={r * 0.08} />
      <Circle cx={x} cy={y} r={r * 0.3} fill="none" stroke={darker(rope, 0.25)} strokeWidth={r * 0.12} />
      {[0, 60, 120].map((a) => (
        <Line key={a} x1={x - r * 0.6} y1={y} x2={x + r * 0.6} y2={y} stroke={darker(rope, 0.18)} strokeWidth={r * 0.07} transform={`rotate(${a + 15} ${x} ${y})`} />
      ))}
    </G>
  );
}

function lifebuoy(x: number, y: number, r: number) {
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 0.78} fill="#FFFFFF" stroke={OUT} strokeWidth={r * 0.08} />
      {[45, 225].map((a) => (
        <Path key={a} d={`M ${x},${y} L ${x + r * 0.78},${y} A ${r * 0.78},${r * 0.78} 0 0 1 ${x},${y + r * 0.78} Z`} fill="#FF5A5F" transform={`rotate(${a} ${x} ${y})`} />
      ))}
      <Circle cx={x} cy={y} r={r * 0.36} fill="#C8D3DC" />
    </G>
  );
}

function rocks(x: number, y: number, r: number, fill: string) {
  const rock = (cx: number, cy: number, k: number, f: string) => (
    <G>
      <Path d={`M ${cx - k},${cy + k * 0.55} L ${cx - k * 0.85},${cy - k * 0.25} L ${cx - k * 0.2},${cy - k * 0.7} L ${cx + k * 0.65},${cy - k * 0.4} L ${cx + k},${cy + k * 0.55} Z`} fill={f} stroke={OUT} strokeWidth={r * 0.07} strokeLinejoin="round" />
      <Path d={`M ${cx - k * 0.85},${cy - k * 0.25} L ${cx - k * 0.2},${cy - k * 0.7} L ${cx - k * 0.25},${cy - k * 0.1} Z`} fill={lighter(f, 0.3)} />
    </G>
  );
  return (
    <G>
      {rock(x - r * 0.25, y + r * 0.05, r * 0.68, fill)}
      {rock(x + r * 0.45, y + r * 0.2, r * 0.45, darker(fill, 0.08))}
      <Path d={`M ${x - r * 0.05},${y - r * 0.55} l ${-r * 0.2},${r * 0.12} l ${r * 0.4},0 Z`} fill="#3F7F3A" />
    </G>
  );
}

function snowLump(x: number, y: number, r: number) {
  return (
    <G>
      <Ellipse cx={x} cy={y - r * 0.05} rx={r * 0.85} ry={r * 0.55} fill="#FFFFFF" stroke="rgba(120,150,180,0.45)" strokeWidth={r * 0.07} />
      <Circle cx={x - r * 0.35} cy={y - r * 0.3} r={r * 0.4} fill="#FFFFFF" />
      <Circle cx={x + r * 0.25} cy={y - r * 0.38} r={r * 0.34} fill="#FFFFFF" />
      <Ellipse cx={x + r * 0.2} cy={y + r * 0.2} rx={r * 0.5} ry={r * 0.16} fill="#DCE8F3" />
    </G>
  );
}

function icicles(x: number, y: number, r: number, c: Corner) {
  const sx = out(c);
  return (
    <G>
      {snowLump(x, y, r * 0.9)}
      {[0.1, 0.55, 0.95].map((f, i) => {
        const ix = x - sx * f * r;
        const len = r * [0.9, 0.6, 0.75][i];
        return <Path key={f} d={`M ${ix - r * 0.13},${y + r * 0.3} L ${ix + r * 0.13},${y + r * 0.3} L ${ix},${y + r * 0.3 + len} Z`} fill="#D6F0FF" stroke="rgba(120,150,180,0.5)" strokeWidth={r * 0.05} />;
      })}
    </G>
  );
}

function apple(x: number, y: number, r: number) {
  return (
    <G>
      <Circle cx={x - r * 0.22} cy={y} r={r * 0.48} fill="#E84A5F" stroke={OUT} strokeWidth={r * 0.07} />
      <Circle cx={x + r * 0.22} cy={y} r={r * 0.48} fill="#E84A5F" stroke={OUT} strokeWidth={r * 0.07} />
      <Ellipse cx={x} cy={y + r * 0.02} rx={r * 0.5} ry={r * 0.4} fill="#E84A5F" />
      <Ellipse cx={x - r * 0.28} cy={y - r * 0.15} rx={r * 0.13} ry={r * 0.2} fill="#FFFFFF" opacity={0.45} />
      <Line x1={x} y1={y - r * 0.35} x2={x + r * 0.08} y2={y - r * 0.72} stroke="#6B4A2C" strokeWidth={r * 0.1} strokeLinecap="round" />
      {leaf(x + r * 0.38, y - r * 0.6, r * 0.9, -25)}
    </G>
  );
}

function concho(x: number, y: number, r: number) {
  return (
    <G>
      {Array.from({ length: 10 }, (_, k) => {
        const a = (k / 10) * Math.PI * 2;
        return <Circle key={k} cx={x + Math.cos(a) * r * 0.5} cy={y + Math.sin(a) * r * 0.5} r={r * 0.22} fill="#D9DCE2" stroke={OUT} strokeWidth={r * 0.05} />;
      })}
      <Circle cx={x} cy={y} r={r * 0.5} fill="#C9CDD5" />
      <Circle cx={x} cy={y} r={r * 0.28} fill="#3FC1C9" stroke={darker("#3FC1C9", 0.3)} strokeWidth={r * 0.06} />
    </G>
  );
}

function hanging(x: number, y: number, r: number) {
  const ly = y + r * 1.15;
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 0.3} fill="#E2B24A" stroke={OUT} strokeWidth={r * 0.06} />
      <Line x1={x} y1={y} x2={x} y2={ly - r * 0.5} stroke="#2E2A45" strokeWidth={r * 0.08} />
      <Circle cx={x} cy={ly} r={r * 0.9} fill="#FFB547" opacity={0.22} />
      <Ellipse cx={x} cy={ly} rx={r * 0.48} ry={r * 0.55} fill="#E84A3A" stroke={OUT} strokeWidth={r * 0.06} />
      <Ellipse cx={x} cy={ly} rx={r * 0.24} ry={r * 0.46} fill="#FF8A5C" />
      <Rect x={x - r * 0.24} y={ly - r * 0.62} width={r * 0.48} height={r * 0.12} fill="#2E2A45" />
      <Rect x={x - r * 0.24} y={ly + r * 0.5} width={r * 0.48} height={r * 0.12} fill="#2E2A45" />
    </G>
  );
}

function coal(x: number, y: number, r: number) {
  return (
    <G>
      <Circle cx={x} cy={y} r={r * 1.05} fill="#FF7A2E" opacity={0.22} />
      <Path d={`M ${x - r * 0.7},${y + r * 0.35} Q ${x - r * 0.75},${y - r * 0.35} ${x - r * 0.15},${y - r * 0.6} Q ${x + r * 0.55},${y - r * 0.6} ${x + r * 0.7},${y + r * 0.05} Q ${x + r * 0.6},${y + r * 0.55} ${x},${y + r * 0.55} Z`} fill="#3E302E" stroke={OUT} strokeWidth={r * 0.07} />
      <Path d={`M ${x - r * 0.45},${y - r * 0.2} Q ${x - r * 0.1},${y - r * 0.5} ${x + r * 0.4},${y - r * 0.3}`} stroke="#FF8A3D" strokeWidth={r * 0.2} fill="none" strokeLinecap="round" />
      <Path d={`M ${x - r * 0.3},${y - r * 0.28} Q ${x - r * 0.05},${y - r * 0.45} ${x + r * 0.25},${y - r * 0.32}`} stroke="#FFD27A" strokeWidth={r * 0.08} fill="none" strokeLinecap="round" />
      <Circle cx={x + r * 0.55} cy={y - r * 0.75} r={r * 0.09} fill="#FFB547" />
      <Circle cx={x + r * 0.2} cy={y - r * 0.95} r={r * 0.06} fill="#FF8A3D" />
    </G>
  );
}

function turret(x: number, y: number, r: number) {
  const st = "#B8B6AF";
  const R = r * 0.78;
  return (
    <G>
      <Circle cx={x} cy={y} r={R} fill={st} stroke={OUT} strokeWidth={r * 0.07} />
      {Array.from({ length: 8 }, (_, k) => {
        const a = (k / 8) * 360;
        return <Rect key={k} x={x - R * 0.2} y={y - R} width={R * 0.4} height={R * 0.32} fill={lighter(st, 0.18)} stroke={OUT} strokeWidth={r * 0.05} transform={`rotate(${a} ${x} ${y})`} />;
      })}
      <Circle cx={x} cy={y} r={R * 0.55} fill={darker(st, 0.18)} />
      <Line x1={x} y1={y} x2={x} y2={y - R * 1.15} stroke="#3A3848" strokeWidth={r * 0.08} />
      <Path d={`M ${x},${y - R * 1.15} L ${x + R * 0.75},${y - R * 0.98} L ${x},${y - R * 0.8} Z`} fill="#FFC83D" stroke={OUT} strokeWidth={r * 0.04} />
    </G>
  );
}

const TRIMS: Record<RegionId, Draw> = {
  meadow: (x, y, r) => flower(x, y, r, "#FFFFFF", "#FFC83D"),
  village: (x, y, r, c) => (
    <G>
      {leaf(x - out(c) * r * 0.55, y + down(c) * r * 0.35, r, out(c) * 35)}
      {leaf(x + out(c) * r * 0.1, y - down(c) * r * 0.6, r, out(c) * -60)}
      {flower(x, y, r * 0.9, "#FF7AA8", "#FFD6E6", 6, 0.45)}
    </G>
  ),
  market: (x, y, r, c) => cap(x, y, r * 1.1, c, "#E2B24A"),
  riverside: (x, y, r) => ropeKnot(x, y, r),
  metropolis: (x, y, r, c) => cap(x, y, r * 1.1, c, "#AEB6C2"),
  pass: (x, y, r) => rocks(x, y, r, "#9C988F"),
  summit: (x, y, r) => snowLump(x, y, r),
  harbour: (x, y, r, c) => (c === "br" ? lifebuoy(x, y, r) : ropeKnot(x, y, r)),
  orchard: (x, y, r) => apple(x, y, r),
  canyon: (x, y, r) => concho(x, y, r),
  isles: (x, y, r) => flower(x, y, r * 1.05, "#FF5A7A", "#FFD23F", 5, 0.48),
  frost: (x, y, r, c) => (c === "bl" || c === "br" ? icicles(x, y, r, c) : snowLump(x, y, r)),
  lantern: (x, y, r, c) =>
    c === "bl" || c === "br" ? hanging(x, y, r) : <Circle cx={x} cy={y} r={r * 0.36} fill="#E2B24A" stroke={OUT} strokeWidth={r * 0.06} />,
  ember: (x, y, r) => coal(x, y, r),
  blossom: (x, y, r) => flower(x, y, r, "#FFC2DA", "#FF7AA8", 5, 0.46),
  castle: (x, y, r) => turret(x, y, r),
};
