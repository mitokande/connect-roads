import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";

import type { Coord, Puzzle } from "../../game/types";
import { between, useReducedMotion } from "../../motion";
import { theme } from "../../theme";
import { legsAlong, ROAD_SPAN, roadRun } from "./roadGeometry";

/** The light's two passes, as widths in cells. */
const HALO = [
  { span: 0.98, opacity: 0.45 },
  { span: ROAD_SPAN + 0.12, opacity: 1 },
];

/** How fast the light travels: one pace, clamped so no board drags or blinks. */
const LIT_MS_PER_CELL = 45;
const LIT_MIN_MS = 800;
const LIT_MAX_MS = 1600;
/** One breath of the light once it has arrived. */
const PULSE_MS = 1560;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The finished road, lit from underneath — to its own shape, and from one end to
 * the other.
 *
 * **Shape.** It traces `roadRun`, the very centreline the tarmac and the verges
 * are drawn as offsets of, so the light bends through every corner exactly as the
 * road does and the square it runs through is never mentioned. Filling whole
 * cells was the first try and it lit the *grid*: a staircase of blocks with the
 * road somewhere inside it, which is the one reading the board spends the whole
 * game teaching the player to stop making.
 *
 * **Growth.** The glow draws itself from the entry to the exit rather than
 * arriving all at once, because the road is a journey and a journey has a
 * direction — the same one the convoy is about to take. That is a dash the
 * length of the whole road, with its offset wound from full to nothing.
 *
 * Which is why the route is *one* path rather than one per cell: a dash pattern
 * restarts at every subpath and every element, so a light that runs the length
 * of the road has to be a single unbroken one. `roadRun` hands back relative
 * commands for exactly that reason. It pays off twice — the joins between cells
 * are now tangent-continuous (a straight meets an edge square on, and so does a
 * curve's end), so the glow has no seams in it at all, and the whole sweep costs
 * two animated props a frame instead of two per cell.
 *
 * Two passes, both wider than the road's own span, give the falloff a single
 * flat band can't: a faint wide one and a solid inner one, so the glow reads as
 * spilling off the verges rather than as a second road painted under the first.
 * Both stay inside the cell.
 *
 * Only once the light has arrived does the pulse take over — the one thing on
 * the board that ever moves by itself, and it says the board is over.
 */
export function LitRoad({
  puzzle,
  route,
  cell,
  grid,
}: {
  puzzle: Puzzle;
  route: Coord[];
  cell: number;
  grid: number;
}) {
  // The whole road as one unbroken line, in the order the car will drive it.
  const road = useMemo(() => {
    const legs = legsAlong(route, puzzle.entry.dir, puzzle.exit.dir);
    if (legs.length === 0) return null;
    let d = "";
    let length = 0;
    for (const { at, from, to } of legs) {
      const run = roadRun(cell, from, to);
      if (!d) d = `M ${at.c * cell + run.start[0]},${at.r * cell + run.start[1]}`;
      d += ` ${run.step}`;
      length += run.length;
    }
    return { d, length };
  }, [puzzle, route, cell]);

  const grow = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const still = useReducedMotion();

  const squares = route.length;
  useEffect(() => {
    grow.setValue(0);
    pulse.setValue(1);
    // The dash offset is not a transform or an opacity, so this one runs on the
    // JS thread — which is affordable at two paths and would not be at two a
    // cell. The pulse that follows it is native, and so is the confetti.
    const sweep = Animated.timing(grow, {
      toValue: 1,
      duration: Math.min(LIT_MAX_MS, Math.max(LIT_MIN_MS, squares * LIT_MS_PER_CELL)),
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    });
    const half = { duration: PULSE_MS / 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true };
    const beat = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0, ...half }),
        Animated.timing(pulse, { toValue: 1, ...half }),
      ]),
    );
    sweep.start(({ finished }) => {
      if (finished && !still) beat.start();
    });
    return () => {
      sweep.stop();
      beat.stop();
    };
  }, [grow, pulse, squares, still]);

  if (!road) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { opacity: between(pulse, 0.45, 1) },
      ]}
    >
      <Svg width={grid} height={grid}>
        {HALO.map((band, i) => (
          <AnimatedPath
            key={i}
            d={road.d}
            stroke={theme.roadLit}
            strokeWidth={band.span * cell}
            strokeOpacity={band.opacity}
            strokeLinecap="butt"
            // One dash as long as the road and one gap to match: wound fully
            // back the road is all gap, wound to nothing it is all dash.
            strokeDasharray={[road.length, road.length]}
            strokeDashoffset={between(grow, road.length, 0)}
            fill="none"
          />
        ))}
      </Svg>
    </Animated.View>
  );
}
