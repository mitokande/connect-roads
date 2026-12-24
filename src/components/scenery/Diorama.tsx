// The home screen's centrepiece: a little finished board in its wooden tray — a
// loop of road round a village — with toy cars driving round it forever.
//
// It is built from the game's own parts (the tray, the lawn, `RoadPiece`, the
// town art, the convoy's cars and the track they drive), so the front door shows
// exactly what a solved board looks like, and can't drift from it. Two laps are
// laid end to end and each car reads them from its own offset, so the convoy is
// evenly spaced and one native loop moves them all.

import { useMemo } from "react";
import { Animated, View } from "react-native";

import type { Paint } from "../../game/garage";
import type { RegionId } from "../../game/levels";
import { piece, type Coord } from "../../game/types";
import { useLoop } from "../../motion";
import { lookFor, theme } from "../../theme";
import { DrivenCar } from "../board/Car";
import { Lawn } from "../board/Lawn";
import { centreline, legsAlong, measure, type Leg } from "../board/roadGeometry";
import { RoadPiece, RoadShadow } from "../board/RoadPiece";
import { Tray, TRAY_EDGES } from "../board/Tray";
import { TOWNS, TownArt, type TownKind } from "./town";

const COLS = 6;
const LAP_MS = 14000;
const CARS = 3;
const FRAME = 10;

/** What stands inside the loop before there is a region to say. */
const VILLAGE: readonly TownKind[] = ["house", "trees", "house", "pond", "trees", "garden", "house", "trees"];

/** How tall a diorama this wide stands, so a screen can choose how many rows fit. */
export const dioramaHeight = (width: number, rows: number) =>
  Math.floor((width - FRAME * 2) / COLS) * rows + FRAME * 2 + TRAY_EDGES;

/** The loop, clockwise from the top-left corner. */
function loopLegs(rows: number): Leg[] {
  const out: Coord[] = [];
  for (let c = 0; c < COLS; c++) out.push({ r: 0, c });
  for (let r = 1; r < rows; r++) out.push({ r, c: COLS - 1 });
  for (let c = COLS - 2; c >= 0; c--) out.push({ r: rows - 1, c });
  for (let r = rows - 2; r >= 1; r--) out.push({ r, c: 0 });
  // Into the first square from the one below it, where the last leaves upwards.
  return legsAlong(out, 2, 0);
}

export function Diorama({
  width,
  rows = 3,
  paints = theme.fleet,
  region,
}: {
  width: number;
  rows?: number;
  /** The garage's paint job, so the front door shows the player's own convoy. */
  paints?: readonly Paint[];
  /** The region the player has got to: its tray, its lawn, its town. */
  region?: RegionId;
}) {
  const cell = Math.floor((width - FRAME * 2) / COLS);
  const legs = useMemo(() => loopLegs(rows), [rows]);
  const roads = useMemo(() => legs.map((leg) => [leg.at, piece(leg.from, leg.to)] as const), [legs]);
  // Two laps, so every car can read a full one from its own offset.
  const track = useMemo(() => measure(centreline([...legs, ...legs], cell)), [legs, cell]);
  const lap = useLoop(LAP_MS);
  // The laps are 0 to 1 and 1 to 2 of `lap`, and the track is 0 to 1 of both.
  const cars = useMemo(
    () => Array.from({ length: CARS }, (_, i) => Animated.multiply(Animated.add(lap, i / CARS), 0.5)),
    [lap],
  );

  const kinds = region ? TOWNS[region] : VILLAGE;
  const inner = Array.from({ length: (rows - 2) * (COLS - 2) }, (_, i) => ({
    r: 1 + Math.floor(i / (COLS - 2)),
    c: 1 + (i % (COLS - 2)),
    kind: kinds[i % kinds.length],
    h: ((i + 1) * 0.37) % 1,
  }));
  const at = ({ r, c }: Coord) => ({ position: "absolute" as const, left: c * cell, top: r * cell });

  return (
    <View pointerEvents="none">
      <Tray region={region} frame={FRAME} width={cell * COLS} height={cell * rows}>
        <View style={{ width: cell * COLS, height: cell * rows, overflow: "hidden", borderRadius: 6 }}>
          <Lawn n={COLS} rows={rows} cell={cell} colours={lookFor(region).lawn} />
          <RoadShadow pieces={roads} cell={cell} width={cell * COLS} height={cell * rows} />
          {legs.map((leg) => (
            <View key={`${leg.at.r}:${leg.at.c}`} style={at(leg.at)}>
              <RoadPiece size={cell} piece={piece(leg.from, leg.to)} />
            </View>
          ))}
          {inner.map((it) => (
            <View key={`${it.r}:${it.c}`} style={at(it)}>
              <TownArt size={cell} kind={it.kind} h={it.h} />
            </View>
          ))}
          {cars.map((where, i) => (
            <DrivenCar key={i} track={track} at={where} cell={cell} paint={paints[i % paints.length]} />
          ))}
        </View>
      </Tray>
    </View>
  );
}
