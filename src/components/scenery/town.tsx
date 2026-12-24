// The town that grows round the road: on a won board's empty squares, on the
// home screen's diorama, and on the road-trip map as the player clears it.
//
// Every piece is a painted toy (`TOWN_ART`), all by one hand and lit by one sun:
// a three-quarter view from above, the same as the houses on the app's icon, with
// a soft shadow thrown down and to the right. So a barn and a skyscraper stand on
// the same lawn without either looking pasted in.
//
// **Each region builds its own town** (`TOWNS`). The regions were only ever a
// name and a colour on the map; the town a won board grew was the same four
// things everywhere, so "Metropolis" looked exactly like "Meadow Lane" the moment
// it mattered. Now the fields give way to cottages, then to shops and market
// stalls, then to terraces along the canals, then to towers — the road trip is
// a trip because the scenery changes, and the board size already says where the
// player is.
//
// The second road trip carries on: beach huts and a lighthouse round the harbour,
// fruit trees and pumpkin patches in the orchards, adobe and cactus in the canyon,
// palms and thatch on the isles, snowed-on chalets in the valley, lanterns strung
// over the night town, dark stone by the volcano, blossom and teahouses, and
// turrets on Castle Hill. The printed scenery changes with them (`sceneryKind`), so
// a canyon board opens on mesas and cacti rather than on alpine pines.

import { useEffect, useRef } from "react";
import { Animated } from "react-native";

import { TOWN_ART } from "../../art";
import type { RegionId } from "../../game/levels";
import { sound } from "../../sound";
import { Picture } from "../ui/Picture";

export type TownKind = keyof typeof TOWN_ART;

/**
 * What each region builds. A kind listed twice is twice as likely, which is how
 * each town gets its character: mostly fields in the meadows, mostly rooftops in
 * the city, with trees everywhere.
 */
export const TOWNS: Record<RegionId, TownKind[]> = {
  meadow: ["field", "field", "barn", "hay", "sheep", "trees", "trees", "pond", "windmill"],
  village: ["house", "house", "house", "trees", "trees", "garden", "well", "pond", "chapel", "bushes"],
  market: ["shop", "shop", "stall", "stall", "house", "trees", "garden", "fountain"],
  riverside: ["terrace", "terrace", "trees", "canal", "terrace", "house", "garden", "bushes", "terrace", "fountain"],
  metropolis: ["tower", "tower", "tower", "tower", "helipad", "fountain", "trees", "terrace"],
  pass: ["cabin", "cabin", "pines", "pines", "pines", "rocks", "lake"],
  summit: ["cabin", "pines", "pines", "rocks", "rocks", "lake"],
  harbour: ["hut", "hut", "lighthouse", "boat", "boat", "umbrella", "trees"],
  orchard: ["orchard", "orchard", "orchard", "pumpkins", "beehives", "barn", "hay", "windmill"],
  canyon: ["adobe", "adobe", "cactus", "cactus", "mesa", "oasis"],
  isles: ["palms", "palms", "tiki", "tiki", "lagoon", "boat", "umbrella"],
  frost: ["chalet", "chalet", "snowpines", "snowpines", "snowman", "rink"],
  lantern: ["lit", "lit", "lit", "lamps", "lamps", "stall", "fountain"],
  ember: ["stonehouse", "stonehouse", "lavarock", "lavarock", "hotspring", "pines"],
  blossom: ["cherry", "cherry", "cherry", "teahouse", "teahouse", "koi", "flowers"],
  castle: ["turret", "turret", "keep", "maze", "house", "trees", "fountain"],
};

/** The piece a region builds for a hash in [0, 1). */
export function townKind(region: RegionId, h: number): TownKind {
  const kinds = TOWNS[region];
  return kinds[Math.floor(h * kinds.length) % kinds.length];
}

/**
 * The wild things each region prints as scenery, commonest first. A region not
 * listed prints the mountains' own rocks, pines and lakes.
 */
const WILD: Partial<Record<RegionId, [TownKind, TownKind, TownKind]>> = {
  orchard: ["rocks", "orchard", "pond"],
  canyon: ["mesa", "cactus", "rocks"],
  isles: ["rocks", "palms", "lagoon"],
  frost: ["snowrocks", "snowpines", "ice"],
};

/**
 * What a square of **scenery** is — the printed empties. Only the wild things:
 * rocks, pines, a lake, and each region's own in their place. A cabin is
 * something the player's road brings, so it is built on a won board and never
 * printed on a fresh one; the same goes for every building.
 */
export function sceneryKind(region: RegionId | undefined, h: number): TownKind {
  const [common, middling, rare] = (region && WILD[region]) || ["rocks", "pines", "lake"];
  return h < 0.45 ? common : h < 0.85 ? middling : rare;
}

/** A tiny deterministic hash, so the same won board always builds the same town. */
export function townHash(r: number, c: number, seed: number) {
  let h = (r * 73856093) ^ (c * 19349663) ^ (seed * 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** A piece of town, standing still. `h` in [0, 1) picks between its drawings. */
export function TownArt({ size, kind, h }: { size: number; kind: TownKind; h: number }) {
  const art = TOWN_ART[kind];
  return <Picture src={art[Math.floor(h * art.length) % art.length]} width={size} />;
}

/**
 * A piece of town springing up on a won board, `delay` into the win so the
 * building spreads out across the tray rather than landing all at once.
 */
export function TownGrow({
  size: s,
  kind,
  h,
  delay,
}: {
  size: number;
  kind: TownKind;
  h: number;
  delay: number;
}) {
  const grow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const t = setTimeout(() => sound.pop(), delay + 60);
    const anim = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(grow, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
    ]);
    anim.start();
    return () => {
      clearTimeout(t);
      anim.stop();
    };
  }, [grow, delay]);

  return (
    <Animated.View
      style={{
        width: s,
        height: s,
        opacity: grow.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
        transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }],
      }}
    >
      <TownArt size={s} kind={kind} h={h} />
    </Animated.View>
  );
}
