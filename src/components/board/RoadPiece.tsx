// Draws one piece of road inside a cell: kerb stones, tarmac over them, the two
// white edge lines and the yellow dashes down the middle.
//
// A piece is a bitmask of the edges it opens onto (see `src/game/types.ts`), and
// all six of them plus the four half-laid "stubs" come out of one geometry:
//
//   * two edges facing each other  → a straight run through the middle
//   * two edges meeting at a corner → a quarter circle centred on that corner,
//     radius half a cell, so its ends land exactly on the edge midpoints and
//     therefore exactly on the neighbouring piece's ends
//   * one edge only → a stub from that edge to the middle, which is what the
//     moving end of a drag looks like while the rest is still being drawn
//
// Everything else is that centreline offset sideways: the edge lines at
// ±EDGE_OFF, the kerb stones at ±KERB_OFF, the dashes are it exactly. On a curve an
// offset is a concentric arc — wider outside the bend, tighter inside — and each
// end slides along its edge by `k` so the offset still meets the cell border
// square, which is what makes two neighbouring pieces meet line-to-line and
// kerb-to-kerb with no seam.
//
// The shapes themselves are in `roadGeometry.ts`, where the light and the cars
// find them too; this file is the paint.
//
// Caps are butt, never round: a rounded end would bulge past the cell edge and
// print a lip where two pieces meet.
//
// The road stands a kerb's height off the grass, and the shadow that says so is
// the one part that can't be drawn a cell at a time — it falls across the edge into
// the next square — so it is a layer of its own, under every cell (`RoadShadow`).

import React, { useMemo } from "react";
import { StyleSheet } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import type { Coord, Piece } from "../../game/types";
import { theme } from "../../theme";
import { EDGE_DARK, geometryFor, KERB_W, ROAD_SPAN, ROAD_W, roadsPath } from "./roadGeometry";

/** The white edge lines, just inside the tarmac. */
const EDGE_LINE_W = 0.022;
const EDGE_OFF = ROAD_W / 2 - 0.05;
const LINE_W = 0.036;
/** Dash and gap down the middle of the road. */
const DASH = 0.16;
const GAP = 0.12;

/**
 * The kerb is laid in stones: about this long, always a whole number of them to a
 * piece, so a joint falls exactly where two pieces meet and the kerb runs on. Below
 * this size the joints are thinner than a pixel and would only grey the kerb.
 */
const STONE = 0.2;
const STONES_MIN_PX = 34;
const KERB_OFF = (ROAD_W + KERB_W) / 2 + EDGE_DARK / 2;

type RoadPieceProps = {
  /** Cell size in px. */
  size: number;
  /** Edge mask: two bits for a whole piece, one for a half-laid stub. */
  piece: Piece;
};

export function RoadPiece({ size: s, piece }: RoadPieceProps) {
  const shape = geometryFor(s, piece);
  if (!shape) return null;
  const { geo } = shape;
  const joint = Math.max(0.8, s * 0.014);
  const centre = geo.path(0);

  return (
    <Svg width={s} height={s} pointerEvents="none">
      <G>
        {/* kerb stones, then tarmac laid over them */}
        <Path d={centre} stroke={theme.kerbDark} strokeWidth={ROAD_SPAN * s + 2} fill="none" />
        <Path d={centre} stroke={theme.kerb} strokeWidth={ROAD_SPAN * s} fill="none" />
        {s >= STONES_MIN_PX
          ? [-KERB_OFF, KERB_OFF].map((off) => {
              const long = geo.length(off);
              const stone = long / Math.max(1, Math.round(long / (STONE * s)));
              return (
                <Path
                  key={`kerb${off}`}
                  d={geo.path(off)}
                  stroke={theme.kerbDark}
                  strokeWidth={KERB_W * s}
                  strokeDasharray={`${joint},${stone - joint}`}
                  strokeDashoffset={joint / 2}
                  fill="none"
                />
              );
            })
          : null}
        <Path
          d={centre}
          stroke={theme.asphaltEdge}
          strokeWidth={(ROAD_W + EDGE_DARK) * s}
          fill="none"
        />
        <Path d={centre} stroke={theme.asphalt} strokeWidth={ROAD_W * s} fill="none" />
        {[-EDGE_OFF, EDGE_OFF].map((off, i) => (
          <Path
            key={`edge${i}`}
            d={geo.path(off)}
            stroke={theme.roadEdgeLine}
            strokeOpacity={0.85}
            strokeWidth={Math.max(1, EDGE_LINE_W * s)}
            fill="none"
          />
        ))}
        <Path
          d={centre}
          stroke={theme.roadLine}
          strokeWidth={Math.max(1.5, LINE_W * s)}
          strokeDasharray={`${DASH * s},${GAP * s}`}
          strokeDashoffset={-GAP * s * 0.5}
          strokeLinecap="butt"
          fill="none"
        />
      </G>
    </Svg>
  );
}

/** The shadow every piece of road on a board throws on the grass, in one layer. */
export const RoadShadow = React.memo(function RoadShadow({
  pieces,
  cell,
  width,
  height = width,
}: {
  pieces: readonly (readonly [Coord, Piece])[];
  cell: number;
  width: number;
  height?: number;
}) {
  const d = useMemo(() => roadsPath(pieces, cell), [pieces, cell]);
  if (!d) return null;
  return (
    <Svg pointerEvents="none" width={width} height={height} style={StyleSheet.absoluteFill}>
      <G transform={`translate(${cell * 0.035},${cell * 0.055})`}>
        <Path d={d} stroke={theme.shadeOnLawn} strokeOpacity={0.16} strokeWidth={(ROAD_SPAN + 0.07) * cell} fill="none" />
        <Path d={d} stroke={theme.shadeOnLawn} strokeOpacity={0.26} strokeWidth={ROAD_SPAN * cell} fill="none" />
      </G>
    </Svg>
  );
});
