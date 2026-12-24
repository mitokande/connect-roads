// The shape of the road, as numbers: one centreline per piece, and everything
// that has to follow it.
//
// Three things trace the road and none of them may disagree about where it goes —
// the tarmac and its lines (`RoadPiece`), the light that runs down a finished
// route (`LitRoad`), and the cars that drive it (`CarRide`, and the home screen's
// `Diorama`). So the shape lives here, once, and they each ask it their own
// question: a path at a sideways offset, a run in the direction of travel, or a
// track to interpolate along.

import { bit, DIRS, dirBetween, hasDir, type Coord, type Dir, type Piece } from "../../game/types";

/**
 * All widths and offsets are fractions of the cell. The tarmac's width is
 * exported because anything painted *on* the road — the start line — has to be
 * exactly as wide as the road, and two constants would drift apart. The tarmac's
 * hairline is exported for the same reason: a claimed square is laid with this
 * road's own tarmac (`ClaimGlyph`), and has to stay laid with it.
 */
export const ROAD_W = 0.46;
/** Kerb stones either side of the tarmac. */
export const KERB_W = 0.06;
/** A hairline of darker tarmac along its edge, so the kerb has something to sit on. */
export const EDGE_DARK = 0.025;

/**
 * How much of a cell the road actually covers, kerbs included. Exported for the
 * same reason as `ROAD_W`: a halo drawn around the road has to be measured from
 * the road, not from a number that happens to look right today.
 */
export const ROAD_SPAN = ROAD_W + KERB_W * 2;

export type Point = [number, number];

/** The midpoint of the cell edge a direction points at. */
function edgeMid(d: Dir, s: number): Point {
  if (d === 0) return [s / 2, 0];
  if (d === 1) return [s, s / 2];
  if (d === 2) return [s / 2, s];
  return [0, s / 2];
}

/** An angle brought within half a turn of nothing, whatever a whole turn is measured in. */
const nearestTurn = (angle: number, turn: number) => angle - turn * Math.round(angle / turn);

/**
 * The shape of this piece, as everything the layers need: a path at any sideways
 * offset, and the point at any offset and any fraction along the run.
 */
type Geometry = {
  path: (off: number) => string;
  /**
   * The same run as `path`, but as a *relative* command with no move in front of
   * it — so runs from neighbouring cells can be strung into one continuous path
   * without knowing where either cell sits on the grid. The win's growing glow
   * needs that: a dash pattern restarts at every path element and every subpath,
   * so a light that draws itself along the whole road has to be one of each.
   */
  step: (off: number) => string;
  at: (off: number, t: number) => Point;
  /** How long the run is at that offset: longer outside a bend, shorter inside. */
  length: (off: number) => number;
};

function straightGeometry(s: number, horizontal: boolean): Geometry {
  return {
    path: (off) => {
      const o = off * s;
      return horizontal
        ? `M 0,${s / 2 + o} L ${s},${s / 2 + o}`
        : `M ${s / 2 + o},0 L ${s / 2 + o},${s}`;
    },
    step: () => (horizontal ? `l ${s},0` : `l 0,${s}`),
    at: (off, t) => {
      const o = off * s;
      return horizontal ? [t * s, s / 2 + o] : [s / 2 + o, t * s];
    },
    length: () => s,
  };
}

function stubGeometry(s: number, d: Dir): Geometry {
  const m = edgeMid(d, s);
  const mid: Point = [s / 2, s / 2];
  const horizontal = d === 1 || d === 3;
  return {
    path: (off) => {
      const o = off * s;
      return horizontal
        ? `M ${m[0]},${s / 2 + o} L ${s / 2},${s / 2 + o}`
        : `M ${s / 2 + o},${m[1]} L ${s / 2 + o},${s / 2}`;
    },
    step: () =>
      horizontal ? `l ${mid[0] - m[0]},0` : `l 0,${mid[1] - m[1]}`,
    at: (off, t) => {
      const o = off * s;
      const x = m[0] + (mid[0] - m[0]) * t;
      const y = m[1] + (mid[1] - m[1]) * t;
      return horizontal ? [x, y + o] : [x + o, y];
    },
    length: () => s / 2,
  };
}

function curveGeometry(s: number, piece: Piece, dirs: Dir[]): Geometry {
  const corner: Point = [hasDir(piece, 1) ? s : 0, hasDir(piece, 0) ? 0 : s];
  const [a, b] = dirs;
  const ma = edgeMid(a, s);
  const mb = edgeMid(b, s);
  const a1 = Math.atan2(ma[1] - corner[1], ma[0] - corner[0]);
  const a2 = Math.atan2(mb[1] - corner[1], mb[0] - corner[0]);
  // Shortest way round — the quarter, never the three-quarters.
  const sweep = nearestTurn(a2 - a1, 2 * Math.PI);

  /** The arc at a given offset: where it starts, where it ends, and which way. */
  const ends = (off: number) => {
    const r = s / 2 + off * s;
    // Slide each end along its edge so the offset arc still meets the border.
    const k = 1 - (2 * r) / s;
    const p1: Point = [ma[0] + (corner[0] - ma[0]) * k, ma[1] + (corner[1] - ma[1]) * k];
    const p2: Point = [mb[0] + (corner[0] - mb[0]) * k, mb[1] + (corner[1] - mb[1]) * k];
    // Which way round the corner: the sign of the cross product, in a y-down
    // space, is exactly SVG's sweep flag.
    const cross =
      (p1[0] - corner[0]) * (p2[1] - corner[1]) - (p1[1] - corner[1]) * (p2[0] - corner[0]);
    return { r, p1, p2, sweep: cross > 0 ? 1 : 0 };
  };

  return {
    path: (off) => {
      const { r, p1, p2, sweep } = ends(off);
      return `M ${p1[0]},${p1[1]} A ${r},${r} 0 0 ${sweep} ${p2[0]},${p2[1]}`;
    },
    step: (off) => {
      const { r, p1, p2, sweep } = ends(off);
      return `a ${r},${r} 0 0 ${sweep} ${p2[0] - p1[0]},${p2[1] - p1[1]}`;
    },
    at: (off, t) => {
      const r = s / 2 + off * s;
      const ang = a1 + sweep * t;
      return [corner[0] + r * Math.cos(ang), corner[1] + r * Math.sin(ang)];
    },
    length: (off) => (Math.PI / 2) * (s / 2 + off * s),
  };
}

/**
 * Which of the three shapes this piece is, and the geometry that draws it.
 *
 * Split out of `RoadPiece` because the win lights the road by *tracing* it, and
 * a second copy of "is this a straight, a curve or a stub" would be a second
 * chance to disagree with the road it is supposed to be hugging.
 */
export function geometryFor(s: number, piece: Piece) {
  if (!piece) return null;
  const dirs = DIRS.filter((d) => hasDir(piece, d));
  const kind =
    dirs.length === 1 ? "stub" : (dirs[0] + 2) % 4 === dirs[1] ? "straight" : "curve";
  const geo =
    kind === "stub"
      ? stubGeometry(s, dirs[0])
      : kind === "straight"
        ? straightGeometry(s, hasDir(piece, 1))
        : curveGeometry(s, piece, dirs);
  return { kind, geo };
}

/**
 * The centreline of every piece on a board, as one path in the board's own
 * pixels. One path rather than one a cell, so that a wide see-through stroke along
 * it — the road's shadow — never doubles up where two pieces meet.
 */
export function roadsPath(pieces: Iterable<readonly [Coord, Piece]>, s: number): string {
  let d = "";
  for (const [{ r, c }, piece] of pieces) {
    const shape = geometryFor(s, piece);
    if (!shape) continue;
    const [x, y] = shape.geo.at(0, 0);
    d += `M ${c * s + x},${r * s + y} ${shape.geo.step(0)} `;
  }
  return d;
}

/** One cell of the road's centreline, taken in the direction of travel. */
export type RoadRun = {
  /** Where the road crosses into the cell, in cell-local px. */
  start: Point;
  /** How to draw onward from there — relative, so it can follow any current point. */
  step: string;
  /** How long that is in px, which is what a dash pattern has to be measured in. */
  length: number;
};

/**
 * The road's centreline through one cell — the line the tarmac, the kerbs, the
 * dashes and the edge lines are all offsets of — from the edge the road arrives at
 * to the edge it leaves by. Anything that wants to follow the *shape* of the
 * road rather than the square it sits in traces this.
 *
 * In travel order, and relative, because the caller is stringing a whole route
 * together: `piece` alone can't say which way round its two edges are used, and
 * the road only has a start and a finish once you know which way the car goes.
 */
export function roadRun(s: number, from: Dir, to: Dir): RoadRun {
  const a = edgeMid(from, s);
  const b = edgeMid(to, s);
  if ((from + 2) % 4 === to) {
    // A straight is the line between the two edge midpoints, which is exactly
    // `straightGeometry` at no offset — written out here only because a run has
    // a direction and that geometry doesn't.
    return { start: a, step: `l ${b[0] - a[0]},${b[1] - a[1]}`, length: s };
  }
  const mask = (bit(from) | bit(to)) as Piece;
  return {
    start: a,
    step: curveGeometry(s, mask, [from, to]).step(0),
    // A quarter of a circle of radius half a cell — see the header.
    length: (Math.PI / 4) * s,
  };
}

// --- a track to drive --------------------------------------------------------

/** Samples taken around a quarter turn: enough that a car never visibly cuts it. */
const CURVE_SAMPLES = 7;

/** A square of road and the two edges the car crosses it by. */
export type Leg = { at: Coord; from: Dir; to: Dir };

/** The squares of a route as legs, entering by `from` and leaving by `to`. */
export function legsAlong(path: Coord[], from: Dir, to: Dir): Leg[] {
  return path.map((at, i) => ({
    at,
    from: i === 0 ? from : dirBetween(at, path[i - 1]),
    to: i === path.length - 1 ? to : dirBetween(at, path[i + 1]),
  }));
}

/** The centreline through a run of squares, flattened to points in grid pixels. */
export function centreline(legs: Leg[], s: number): Point[] {
  const pts: Point[] = [];
  for (const { at, from, to } of legs) {
    const ox = at.c * s;
    const oy = at.r * s;
    const steps = (from + 2) % 4 === to ? 1 : CURVE_SAMPLES;
    const [a, b] = [edgeMid(from, s), edgeMid(to, s)];
    const curve = steps > 1 ? curveGeometry(s, (bit(from) | bit(to)) as Piece, [from, to]) : null;
    for (let k = 0; k <= steps; k++) {
      const [x, y] = curve ? curve.at(0, k / steps) : k === 0 ? a : b;
      const last = pts[pts.length - 1];
      // Each square starts where the last one ended; the join is one point.
      if (!last || Math.hypot(ox + x - last[0], oy + y - last[1]) > 0.05) pts.push([ox + x, oy + y]);
    }
  }
  return pts;
}

/** A line measured for driving: every array lines up, point for point. */
export type Track = {
  /** How far along each point is, 0 at the start of the line and 1 at its end. */
  t: number[];
  xs: number[];
  ys: number[];
  /** The heading at each point, in degrees, as `rotate` wants it. */
  headings: string[];
  /** The whole line, in px. */
  length: number;
};

/**
 * Measure a line so it can be driven. **Distance** is the input the cars are
 * interpolated on, which is what gives them one speed through the corners for
 * free — the thing the eye actually notices.
 *
 * Headings are unwrapped, so one that crosses ±180° never spins the long way
 * round between two points.
 */
export function measure(pts: Point[]): Track {
  const dist = [0];
  for (let i = 1; i < pts.length; i++) {
    dist.push(dist[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const length = dist[dist.length - 1] || 1;
  const angles: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const from = pts[Math.max(0, i - 1)];
    const to = pts[Math.min(pts.length - 1, i + 1)];
    const a = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
    angles.push(i === 0 ? a : angles[i - 1] + nearestTurn(a - angles[i - 1], 360));
  }
  return {
    t: dist.map((d) => d / length),
    xs: pts.map((p) => p[0]),
    ys: pts.map((p) => p[1]),
    headings: angles.map((a) => `${a}deg`),
    length,
  };
}
