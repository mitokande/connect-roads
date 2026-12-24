// One region of the road trip: a view of it, its sign, and a field with a stretch of
// road winding through it, a stop for every level.
//
// Stops show what they have to show and nothing more: a cleared level carries
// its best star record, the current one pulses with the player's car on the road
// pulling into it, and the rest are locked.
//
// **The map keeps the towns the player built.** Every cleared stop puts a piece
// of its region's town beside the road — a barn in the meadows, a tower in the
// city — and a three-star clear puts up a second under the stop. A region starts
// as bare lawn and fills in as it is played, so the map shows how far the player
// has come *and* how well, without a number on it.

import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { G, Path, Rect } from "react-native-svg";

import { BACK_ART, CAR_ART } from "../../art";
import type { Paint } from "../../game/garage";
import { bandLevels, type Band } from "../../game/levels";
import { isCleared, type Progress } from "../../game/progress";
import { font, LOOKS, radius, REGIONS, theme } from "../../theme";
import { Car } from "../board/Car";
import { TownArt, townHash, townKind } from "../scenery/town";
import { Icon } from "../ui/Icon";
import { Picture } from "../ui/Picture";
import { Sign, signInk } from "../ui/Sign";
import { Text } from "../ui/Text";
import { NODE, Stop } from "./Stop";

const PER_ROW = 4;
const ROW_H = 104;
const XS = [0.14, 0.38, 0.62, 0.86];
/** The player's car on the map: short enough to fit the road between two stops. */
const CAR_L = 31;
const CAR_W = CAR_L / CAR_ART.aspect;
/** A piece of the map's town. */
const TOWN = 34;
/** Below the road, between two stops. */
const TOWN_BESIDE = 41;
/** Under a stop: clear of its stars above and of the next row's stop below. */
const TOWN_UNDER = 57;
/** The view over a region, and the sign under it: fixed, so every region's height is known before it is drawn. */
const VIEW_H = 86;
const VIEW_LAP = 18;
const SIGN_H = 64;
/** The two together, from the top of the region to the foot of its sign. */
const HEAD_H = VIEW_H - VIEW_LAP + SIGN_H;
/** How far the sign laps over the top of the field. */
const SIGN_LAP = 10;
/** The field's border, both edges. */
const EDGES = 8;
const GAP_AFTER = 22;

type Spot = { x: number; y: number };

const rowOf = (i: number) => Math.floor(i / PER_ROW);

/** Room under the last row for the town that grows beneath its stops. */
const fieldHeight = (stops: number) => Math.ceil(stops / PER_ROW) * ROW_H + 40;

/**
 * How tall a region is on the map — view, sign, field and the gap after it. A sum of
 * fixed parts, which is what lets the list open on the car's region without
 * drawing everything above it first.
 */
export const regionHeight = (stops: number) => HEAD_H - SIGN_LAP + fieldHeight(stops) + EDGES + GAP_AFTER;

/** How far down its region the row a stop is in begins. */
export const rowTop = (i: number) => HEAD_H + rowOf(i) * ROW_H;

/**
 * Where a stop stands. Serpentine: left→right, then right→left, turning at the
 * ends of each row.
 */
function pos(i: number, width: number): Spot {
  const row = rowOf(i);
  const k = i % PER_ROW;
  const col = row % 2 === 0 ? k : PER_ROW - 1 - k;
  // The lap clears the region's sign, which overlaps the top of the field.
  return { x: XS[col] * width, y: row * ROW_H + ROW_H / 2 + SIGN_LAP };
}

/** How far a turn between rows swings out past the end stops. */
const bulgeAt = (q: Spot, width: number) => (q.x > width / 2 ? 1 : -1) * width * 0.13;

/** The road through every stop. */
function roadThrough(stops: number, width: number): string {
  const start = pos(0, width);
  let d = `M ${start.x - width * 0.1},${start.y} L ${start.x},${start.y}`;
  for (let i = 1; i < stops; i++) {
    const p = pos(i, width);
    const q = pos(i - 1, width);
    const bulge = bulgeAt(q, width);
    d +=
      rowOf(i) === rowOf(i - 1)
        ? ` L ${p.x},${p.y}`
        : ` C ${q.x + bulge},${q.y} ${p.x + bulge},${p.y} ${p.x},${p.y}`;
  }
  return d;
}

/**
 * The car is on the road into the current stop, nose towards it: halfway along
 * the straight from the stop before, or at the apex of the turn that leads in.
 * It used to be parked off the road at the stop's shoulder, on the lawn where
 * the row above builds its town, and sat on top of whatever had grown there.
 * A region's first stop has no road behind it worth the name, so the car
 * waits beside that one instead.
 */
function carAt(i: number, width: number): Spot & { angle: number } {
  const p = pos(i, width);
  const park = (x: number, y: number, angle: number) => ({ x: x - CAR_L / 2, y: y - CAR_W / 2, angle });
  if (i === 0) return park(p.x + NODE / 2 + 2, p.y - NODE / 2 - 6, -20);
  const q = pos(i - 1, width);
  if (rowOf(i) === rowOf(i - 1)) return park((q.x + p.x) / 2, p.y, p.x > q.x ? 0 : 180);
  // The turn's midpoint: three quarters of the bulge out, heading down the page.
  return park(q.x + bulgeAt(q, width) * 0.75, (q.y + p.y) / 2, 90);
}

/**
 * Where a cleared stop builds. Every spot is below the road it belongs to, so no
 * two rows ever reach for the same patch of lawn between them. A stop builds
 * beside the road on the way to the next one — or, where the road turns into the
 * next row, under the stop itself, inside the bend. A three-star clear adds a
 * second piece under the stop, beneath its stars.
 */
function townSpots(i: number, stops: number, width: number, stars: number): Spot[] {
  const p = pos(i, width);
  const on = (x: number, y: number) => ({ x: x - TOWN / 2, y: y - TOWN / 2 });
  const under = on(p.x, p.y + TOWN_UNDER);
  if (i + 1 >= stops || rowOf(i + 1) !== rowOf(i)) return [under];
  const beside = on((p.x + pos(i + 1, width).x) / 2, p.y + TOWN_BESIDE);
  return stars >= 3 ? [beside, under] : [beside];
}

export const Region = React.memo(function Region({
  band,
  width,
  progress,
  open,
  paint,
  onPick,
}: {
  band: Band;
  width: number;
  progress: Progress;
  /** Debug only: every stop can be opened, wherever the car is (`src/debug.ts`). */
  open: boolean;
  /** The lead car of the player's convoy, on its way to the current stop. */
  paint: Paint;
  onPick: (level: number) => void;
}) {
  const region = REGIONS[band.region];
  const look = LOOKS[band.region];
  const { size } = band;
  const { stars, unlockedLevel: here } = progress;
  const levels = useMemo(() => bandLevels(band), [band]);
  const route = useMemo(() => roadThrough(levels.length, width), [levels, width]);
  const locked = !open && levels[0] > here;
  const earned = levels.reduce((a, l) => a + (stars[l] ?? 0), 0);
  const height = fieldHeight(levels.length);
  const parked = levels.indexOf(here);
  const car = parked < 0 ? null : carAt(parked, width);

  return (
    <View style={styles.region}>
      <View pointerEvents="none" style={[styles.view, { height: VIEW_H }]}>
        <Picture src={BACK_ART[band.region].strip} width={width + EDGES} height={VIEW_H} cover />
        {locked ? <View style={styles.asleep} /> : null}
      </View>
      <Sign color={region.color} dark={region.dark} style={styles.sign} faceStyle={styles.signFace}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[styles.signTitle, signInk(region.dark)]}>{region.name}</Text>
          <Text numberOfLines={1} style={styles.signSub}>
            {size}×{size} · {region.tag} · Levels {levels[0]}–{levels[levels.length - 1]}
          </Text>
        </View>
        {locked ? (
          <Ionicons name="lock-closed" size={20} color="rgba(255,255,255,0.9)" />
        ) : (
          <View style={styles.signStars}>
            <Icon name="star" size={20} />
            <Text style={styles.signStarText}>
              {earned}/{levels.length * 3}
            </Text>
          </View>
        )}
      </Sign>

      <View
        style={[
          styles.field,
          {
            width: width + 8,
            height: height + 8,
            backgroundColor: look.lawn[0],
            borderColor: look.wood[0],
          },
        ]}
      >
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          {/* mown in stripes, a row of stops to each */}
          {Array.from({ length: Math.ceil(height / (ROW_H * 2)) }, (_, k) => (
            <Rect key={k} x={0} y={SIGN_LAP + ROW_H * (k * 2 + 1)} width={width} height={ROW_H} fill={look.lawn[1]} />
          ))}
          <G transform="translate(2,4)">
            <Path d={route} stroke={theme.shadeOnLawn} strokeOpacity={0.24} strokeWidth={31} fill="none" strokeLinejoin="round" />
          </G>
          <Path d={route} stroke={theme.kerbDark} strokeWidth={30} fill="none" strokeLinejoin="round" />
          <Path d={route} stroke={theme.kerb} strokeWidth={27} fill="none" strokeLinejoin="round" />
          <Path d={route} stroke={theme.asphalt} strokeWidth={21} fill="none" strokeLinejoin="round" />
          <Path d={route} stroke={theme.roadLine} strokeWidth={2.5} strokeDasharray="9 8" fill="none" />
        </Svg>
        {levels.flatMap((level, i) =>
          isCleared(progress, level)
            ? townSpots(i, levels.length, width, stars[level] ?? 0).map((spot, k) => (
                <View key={`t${level}:${k}`} pointerEvents="none" style={[styles.piece, { left: spot.x, top: spot.y }]}>
                  <TownArt
                    size={TOWN}
                    kind={townKind(band.region, townHash(level, k, size * 31))}
                    h={townHash(k, level, size)}
                  />
                </View>
              ))
            : [],
        )}
        {levels.map((level, i) => {
          const p = pos(i, width);
          return (
            <Stop
              key={level}
              level={level}
              x={p.x}
              y={p.y}
              color={region.color}
              dark={region.dark}
              locked={!open && level > here}
              current={level === here}
              stars={stars[level] ?? 0}
              onPick={onPick}
            />
          );
        })}
        {car ? (
          <View
            pointerEvents="none"
            style={[styles.car, { left: car.x, top: car.y, transform: [{ rotate: `${car.angle}deg` }] }]}
          >
            <Car length={CAR_L} width={CAR_W} paint={paint} />
          </View>
        ) : null}
        {locked ? <View pointerEvents="none" style={styles.asleep} /> : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  view: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, overflow: "hidden", marginBottom: -VIEW_LAP },
  /**
   * Over a region not reached yet: morning mist. It was the whole field drawn
   * see-through, which let the page's own hills show between the stops.
   */
  asleep: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(232,238,246,0.5)" },
  region: { marginBottom: GAP_AFTER },
  sign: { height: SIGN_H, marginBottom: -SIGN_LAP, zIndex: 2 },
  signFace: { flex: 1, flexDirection: "row", alignItems: "center", paddingHorizontal: 17 },
  signTitle: { fontFamily: font.bold, fontSize: 21, lineHeight: 25 },
  signSub: { fontFamily: font.medium, fontSize: 13.5, lineHeight: 18, color: "rgba(255,255,255,0.92)" },
  signStars: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(0,0,0,0.18)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  signStarText: { fontFamily: font.bold, color: "#FFFFFF", fontSize: 14 },
  field: {
    backgroundColor: theme.lawnA,
    borderRadius: radius.lg,
    borderWidth: 4,
    borderColor: theme.wood,
    overflow: "hidden",
  },
  piece: { position: "absolute" },
  car: { position: "absolute" },
});
