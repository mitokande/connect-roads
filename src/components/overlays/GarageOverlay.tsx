// The garage: the convoy's paint jobs, opened by stars (`src/game/garage.ts`).
//
// Reached by tapping the star count on the home screen — the number the stars
// were always shown as, finally somewhere to go. The convoy the player has is
// drawn up at the top, all five cars of it, and a new coat is tried on by pressing
// it below: the cars roll in wearing it. Under them, the next one to earn and how
// far off it is — one goal at a time, because "1309 to go" is not a goal.
//
// Every fleet is shown, locked ones too and in their own colours: a paint job you
// can see is one you can want.

import Ionicons from "@expo/vector-icons/Ionicons";
import { Animated, Pressable, StyleSheet, View } from "react-native";

import { CAR_ART } from "../../art";
import { FLEETS, fleetById, isUnlocked, totalStars, type Fleet } from "../../game/garage";
import type { Progress } from "../../game/progress";
import { useRoom } from "../../hooks/useRoom";
import { between, useArrival } from "../../motion";
import { font, radius, theme } from "../../theme";
import { Car } from "../board/Car";
import { pressed } from "../ui/Button";
import { ModalCard } from "../ui/Card";
import { Icon } from "../ui/Icon";
import { Meter } from "../ui/Meter";
import { Text } from "../ui/Text";

/** The road at the top of a tile, its verges included. */
const STRIP_H = 46;

export function GarageOverlay({
  progress,
  onPick,
  onClose,
}: {
  progress: Progress;
  onPick: (fleet: string) => void;
  onClose: () => void;
}) {
  const stars = totalStars(progress.stars);
  const chosen = fleetById(progress.fleet);
  const next = FLEETS.find((fleet) => !isUnlocked(fleet, stars));
  return (
    <ModalCard icon="car" title="Garage" maxWidth={440} onClose={onClose}>
      <Parade fleet={chosen} />
      {next ? <NextUp fleet={next} stars={stars} /> : null}
      <View style={styles.grid}>
        {FLEETS.map((fleet) => (
          <FleetTile
            key={fleet.id}
            fleet={fleet}
            locked={!isUnlocked(fleet, stars)}
            on={fleet.id === chosen.id}
            onPick={() => onPick(fleet.id)}
          />
        ))}
      </View>
    </ModalCard>
  );
}

/** The player's own convoy, whole, on a stretch of road. */
function Parade({ fleet }: { fleet: Fleet }) {
  const roll = useArrival(fleet.id, { friction: 9, tension: 40 });
  const { narrow } = useRoom();
  const length = narrow ? 38 : 46;
  return (
    <View accessible accessibilityLabel={`Your convoy: ${fleet.name}`}>
      <View style={styles.parade}>
        <Road height={44} />
        <Animated.View style={[styles.cars, { transform: [{ translateX: between(roll, -320, 0) }] }]}>
          {/* Nose to the right, so the lead car is the last one drawn. */}
          {[...fleet.paints].reverse().map((paint, i) => (
            <Car key={i} length={length} width={length / CAR_ART.aspect} paint={paint} />
          ))}
        </Animated.View>
      </View>
      <Text style={styles.paradeName}>{fleet.name}</Text>
    </View>
  );
}

/** The next paint job to earn, and how far along the player is. */
function NextUp({ fleet, stars }: { fleet: Fleet; stars: number }) {
  return (
    <View
      accessible
      accessibilityLabel={`Next: ${fleet.name}, ${fleet.stars - stars} more stars. You have ${stars} of ${fleet.stars}.`}
      style={styles.next}
    >
      <Icon name="star" size={38} />
      <View style={{ flex: 1 }}>
        <View style={styles.nextLine}>
          <Text numberOfLines={1} style={styles.nextName}>
            {fleet.name}
          </Text>
          <Text style={styles.nextCount}>{fleet.stars - stars} to go</Text>
        </View>
        <Meter share={stars / fleet.stars} color={theme.gold} height={14} groove={theme.panelEdge} />
      </View>
    </View>
  );
}

function FleetTile({
  fleet,
  locked,
  on,
  onPick,
}: {
  fleet: Fleet;
  locked: boolean;
  /** The one the convoy is wearing. */
  on: boolean;
  onPick: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${fleet.name}. ${on ? "Driving" : locked ? `Opens at ${fleet.stars} stars` : "Press to drive"}`}
      accessibilityState={{ disabled: locked, selected: on }}
      disabled={locked || on}
      onPress={pressed(onPick)}
      style={({ pressed: down }) => [styles.tile, on && styles.tileOn, locked && styles.tileLocked, down && styles.tileDown]}
    >
      <View style={styles.strip}>
        <Road height={30} />
        <View style={[styles.cars, { gap: 3 }]}>
          {fleet.paints
            .slice(0, 3)
            .reverse()
            .map((paint, i) => (
              <Car key={i} length={31} width={31 / CAR_ART.aspect} paint={paint} />
            ))}
        </View>
        {locked ? <View style={styles.mist} /> : null}
      </View>
      <View style={styles.foot}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={[styles.name, locked && { color: theme.textDim }]}
        >
          {fleet.name}
        </Text>
        {on ? (
          <Ionicons name="checkmark-circle" size={21} color={theme.good} />
        ) : null}
      </View>
      {locked ? (
        <View style={styles.price}>
          <Icon name="star" size={15} />
          <Text style={styles.priceText}>{fleet.stars}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Tarmac edge to edge with its dashes, for cars to stand on. */
function Road({ height }: { height: number }) {
  return (
    <View style={[styles.road, { height }]}>
      <View style={styles.dashes}>
        {Array.from({ length: 24 }, (_, i) => (
          <View key={i} style={styles.dash} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  parade: {
    height: 74,
    borderRadius: radius.md + 4,
    backgroundColor: theme.lawnA,
    justifyContent: "center",
    overflow: "hidden",
  },
  cars: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  road: {
    position: "absolute",
    left: 0,
    right: 0,
    alignSelf: "center",
    backgroundColor: theme.asphalt,
    borderTopWidth: 3,
    borderBottomWidth: 3,
    borderColor: theme.kerb,
    justifyContent: "center",
    overflow: "hidden",
  },
  dashes: { flexDirection: "row", gap: 9 },
  dash: { width: 11, height: 2, backgroundColor: theme.roadLine },
  paradeName: { fontFamily: font.bold, fontSize: 19, color: theme.text, textAlign: "center", marginTop: 6 },

  next: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
    padding: 10,
    paddingRight: 14,
    borderRadius: radius.md + 4,
    borderWidth: 1.5,
    borderColor: theme.panelLine,
    backgroundColor: theme.panelWell,
  },
  nextLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginBottom: 4 },
  nextName: { flexShrink: 1, fontFamily: font.semi, fontSize: 15, color: theme.text },
  nextCount: { fontFamily: font.bold, fontSize: 14, color: theme.textDim },

  // Two to a row, whatever the card's width: just under half each, and the gap.
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10, marginTop: 14 },
  tile: {
    width: "48.4%",
    borderRadius: radius.md + 4,
    backgroundColor: theme.panel,
    // The chosen tile's green edge, held open on every tile so none of them moves.
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: theme.panelEdge,
    overflow: "hidden",
  },
  tileOn: { borderColor: theme.good, backgroundColor: "#E9F7E3" },
  tileLocked: { borderColor: theme.panelLine, backgroundColor: theme.panelWell },
  tileDown: { borderBottomWidth: 2.5, marginTop: 2.5 },
  strip: { height: STRIP_H, backgroundColor: theme.lawnA, justifyContent: "center", overflow: "hidden" },
  /** Not earned yet: the map's own mist, thin enough to see the colours through. */
  mist: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(232,238,246,0.55)" },
  foot: { flexDirection: "row", alignItems: "center", gap: 5, height: 36, paddingTop: 3, paddingHorizontal: 9 },
  name: { flex: 1, fontFamily: font.bold, fontSize: 14.5, color: theme.text },
  /** Hung over the edge between the two, so the name below keeps the whole width. */
  price: {
    position: "absolute",
    right: 7,
    top: STRIP_H - 13,
    height: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingLeft: 4,
    paddingRight: 7,
    borderRadius: radius.pill,
    backgroundColor: theme.panel,
  },
  priceText: { fontFamily: font.bold, fontSize: 13, lineHeight: 17, color: theme.text },
});
