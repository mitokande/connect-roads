// The payoff: a convoy drives the finished road.
//
// The tarmac is already on screen, so the animation only has to follow it
// exactly — anything that visibly cuts a corner would read as a bug in the road
// rather than as a flourish. So the route is flattened from the road's own
// geometry and measured (`roadGeometry.ts`), and **distance** along it is what
// the cars are interpolated on: constant speed through corners, for free.
//
// The cars behind the leader are that same track read a fixed distance back, so
// the drive runs on past 1 to `end`, far enough for the last car to reach the end
// of the line; cars that have already finished wait at the departure point,
// which is off the board and clipped away.
//
// Both the entry and the exit are extended off the board so the cars arrive from
// off-screen and leave the same way; the grid's own clipping does the rest.

import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import type { Paint } from "../../game/garage";
import { DC, DR, type Dir, type Puzzle } from "../../game/types";
import { theme } from "../../theme";
import { DrivenCar } from "./Car";
import { centreline, legsAlong, measure, type Point } from "./roadGeometry";

/**
 * Drive pace. The duration scales with the route's length so a long board takes
 * proportionally longer to drive — the car runs at one speed, not one duration,
 * which is what stops an 8×8 from looking like it is being fast-forwarded.
 */
const MS_PER_CELL = 330;
const MIN_MS = 3000;
/** How many cars take the finished road, lead car first. */
const CARS = 5;
/** Nose-to-nose distance between them, in cells. */
const SPACING = 0.95;
/** How far off the board the cars start, and how far past it they clear, in cells. */
const RUN_IN = 1.6;
const RUN_OUT = 2.2;

/** The whole drive: the route, with both ends run off the board. */
function driveOf({ path, entry, exit }: Puzzle, cell: number) {
  const on = centreline(legsAlong(path, entry.dir, exit.dir), cell);
  const off = ([x, y]: Point, d: Dir, by: number): Point => [x + DC[d] * cell * by, y + DR[d] * cell * by];
  return measure([off(on[0], entry.dir, RUN_IN), ...on, off(on[on.length - 1], exit.dir, RUN_OUT)]);
}

export function CarRide({
  puzzle,
  cell,
  onDone,
  pace = 1,
  paints = theme.fleet,
}: {
  puzzle: Puzzle;
  cell: number;
  onDone?: () => void;
  /** Scales the drive's duration — the tutorial runs it quicker than a level. */
  pace?: number;
  /** The convoy's paint job, lead car first — the garage's choice. */
  paints?: readonly Paint[];
}) {
  const ride = useRef(new Animated.Value(0)).current;
  const track = useMemo(() => driveOf(puzzle, cell), [puzzle, cell]);
  const gap = (cell * SPACING) / track.length;
  const end = 1 + gap * (CARS - 1);

  // The drive outlives any one render's callback, so it reports to the latest.
  const done = useRef(onDone);
  done.current = onDone;

  const squares = puzzle.path.length;
  useEffect(() => {
    ride.setValue(0);
    const drive = Animated.timing(ride, {
      toValue: end,
      // Scaled by `end` so the extra stretch is time the tail spends leaving,
      // not the leader driving faster to make up for it.
      duration: Math.max(MIN_MS, squares * MS_PER_CELL) * end * pace,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    });
    drive.start(({ finished }) => {
      if (finished) done.current?.();
    });
    return () => drive.stop();
  }, [ride, track, end, squares, pace]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: CARS }, (_, i) => (
        <DrivenCar key={i} track={track} at={ride} behind={gap * i} cell={cell} paint={paints[i % paints.length]} />
      ))}
    </View>
  );
}
