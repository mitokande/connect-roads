// Where the road comes in and where it goes out: the two gaps in the tray's frame,
// the start line and the chequered flag. Between them they say which end is which
// with no instruction.

import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Polygon, Rect } from "react-native-svg";

import { ICON_ART } from "../../art";
import { E, hasDir, N, opposite, S, W, type Dir, type Piece, type Puzzle } from "../../game/types";
import { theme } from "../../theme";
import { Picture } from "../ui/Picture";
import { ROAD_SPAN, ROAD_W } from "./roadGeometry";

type End = Puzzle["entry"];

/**
 * The road running out through the wooden frame where it enters or leaves.
 *
 * The frame is the edge of the world, and a terminal is simply the one place the
 * road goes through it — no gate or tab over the cell, so the printed piece
 * underneath (one of the few facts the board gives away) is never covered. A
 * chevron painted on it points the way the car travels, in at the entry and out
 * at the exit, which also answers "which end do I drag from".
 */
export function Terminal({
  t,
  cell,
  n,
  frame,
  inward,
}: {
  t: End;
  cell: number;
  n: number;
  frame: number;
  inward?: boolean;
}) {
  const span = ROAD_SPAN * cell;
  const road = ROAD_W * cell;
  const horizontal = t.dir === 1 || t.dir === 3;
  const grid = n * cell;
  const w = horizontal ? frame : span;
  const h = horizontal ? span : frame;
  const left = horizontal ? (t.dir === 3 ? 0 : frame + grid) : frame + t.c * cell + (cell - span) / 2;
  const top = horizontal ? frame + t.r * cell + (cell - span) / 2 : t.dir === 0 ? 0 : frame + grid;

  const point: Dir = inward ? opposite(t.dir) : t.dir;
  const a = Math.min(frame * 0.7, road * 0.5);
  const hh = a * 0.6;
  const cx = w / 2;
  const cy = h / 2;
  const pts =
    point === 1
      ? `${cx - hh / 2},${cy - a / 2} ${cx + hh / 2},${cy} ${cx - hh / 2},${cy + a / 2}`
      : point === 3
        ? `${cx + hh / 2},${cy - a / 2} ${cx - hh / 2},${cy} ${cx + hh / 2},${cy + a / 2}`
        : point === 2
          ? `${cx - a / 2},${cy - hh / 2} ${cx},${cy + hh / 2} ${cx + a / 2},${cy - hh / 2}`
          : `${cx - a / 2},${cy + hh / 2} ${cx},${cy - hh / 2} ${cx + a / 2},${cy + hh / 2}`;

  return (
    <View pointerEvents="none" style={{ position: "absolute", left, top, width: w, height: h }}>
      <Svg width={w} height={h}>
        <Rect x={0} y={0} width={w} height={h} fill={theme.kerb} />
        <Rect
          x={horizontal ? 0 : (span - road) / 2}
          y={horizontal ? (span - road) / 2 : 0}
          width={horizontal ? w : road}
          height={horizontal ? road : h}
          fill={theme.asphalt}
        />
        {frame >= 7 ? <Polygon points={pts} fill={theme.roadLine} /> : null}
      </Svg>
    </View>
  );
}

/**
 * The start line, painted across the tarmac where the road enters the board: a
 * strip of chequers, flat on the road so the printed piece underneath stays
 * readable. It rhymes with the chequered flag at the other end, so the two
 * squares read as a pair. It is inset from the border so it sits on the square's
 * own road rather than on the frame.
 */
export function StartLine({ t, cell }: { t: End; cell: number }) {
  const across = ROAD_W * cell;
  const thick = Math.max(6, cell * 0.12);
  const inset = Math.max(5, cell * 0.1);
  const horizontal = t.dir === 1 || t.dir === 3;
  const w = horizontal ? thick : across;
  const h = horizontal ? across : thick;
  const left =
    t.c * cell + (t.dir === 3 ? inset : t.dir === 1 ? cell - inset - thick : (cell - w) / 2);
  const top =
    t.r * cell + (t.dir === 0 ? inset : t.dir === 2 ? cell - inset - thick : (cell - h) / 2);

  // Two rows of chequers across the lane.
  const count = 5;
  const sq = (horizontal ? h : w) / count;
  const squares: React.ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 2; j++) {
      const along = i * sq;
      const acrossPos = j * (thick / 2);
      squares.push(
        <Rect
          key={`${i}${j}`}
          x={horizontal ? acrossPos : along}
          y={horizontal ? along : acrossPos}
          width={horizontal ? thick / 2 : sq}
          height={horizontal ? sq : thick / 2}
          fill={(i + j) % 2 === 0 ? "#FFFFFF" : theme.text}
        />,
      );
    }
  }
  return (
    <View pointerEvents="none" style={{ position: "absolute", left, top }}>
      <Svg width={w} height={h}>
        {squares}
      </Svg>
    </View>
  );
}

/** The flag's box, as a fraction of a cell. */
const FLAG = 0.5;

/**
 * The chequered flag, on the finish square — in whichever corner its road leaves
 * free: outside the bend of a curve, beside a straight. The printed piece under it
 * is one of the few facts the board hands over, so the flag flies over as little of
 * it as it can.
 */
export function FinishFlag({ t, piece, cell }: { t: End; piece: Piece; cell: number }) {
  const s = cell * FLAG;
  const far = cell - s;
  const left = hasDir(piece, W) ? (hasDir(piece, E) ? far / 2 : far) : hasDir(piece, E) ? 0 : far;
  const top = hasDir(piece, S) || !hasDir(piece, N) ? 0 : far;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: t.c * cell + left, top: t.r * cell + top }}>
      <View style={[styles.foot, { left: s * 0.02, top: s * 0.88, width: s * 0.42, height: s * 0.12, borderRadius: s * 0.06 }]} />
      <Picture src={ICON_ART.flag} width={s} />
    </View>
  );
}

const styles = StyleSheet.create({
  /** The flag's shadow on the tarmac, under its pole. */
  foot: { position: "absolute", backgroundColor: "rgba(0,0,0,0.28)" },
});
