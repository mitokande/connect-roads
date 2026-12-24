// One level on the map: its number in the region's colour, its stars under it — or
// in grey, not reached yet, or the player's own stop with a ring going out from it.
//
// The ones ahead keep their numbers. They used to be padlocks, fifty to a region,
// which said "locked" some five hundred times and "how far to the next one" never;
// the grey says the first, and a region not reached has a lock on its sign.

import React from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";

import { between, useLoop } from "../../motion";
import { font, theme } from "../../theme";
import { pressed } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Shade } from "../ui/Shade";
import { Text } from "../ui/Text";

export const NODE = 58;

export const Stop = React.memo(function Stop({
  level,
  x,
  y,
  color,
  dark,
  locked,
  current,
  stars,
  onPick,
}: {
  level: number;
  x: number;
  y: number;
  color: string;
  dark: string;
  locked: boolean;
  /** Where the player has got to. */
  current: boolean;
  stars: number;
  onPick: (level: number) => void;
}) {
  const [face, edge] = locked
    ? [theme.lockedFace, theme.locked]
    : current
      ? [theme.accent, theme.accentDark]
      : [color, dark];
  return (
    <View style={[styles.stop, { left: x - NODE / 2, top: y - NODE / 2 }]}>
      {current ? <HereRing /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Level ${level}${locked ? ", locked" : stars ? `, ${stars} of 3 stars` : current ? ", next" : ""}`}
        accessibilityState={{ disabled: locked }}
        disabled={locked}
        onPress={pressed(() => onPick(level))}
        style={({ pressed: down }) => [
          styles.node,
          { backgroundColor: face, borderBottomColor: edge, transform: [{ translateY: down ? 3 : 0 }] },
          down && { borderBottomWidth: 2 },
        ]}
      >
        <Shade round />
        <Text allowFontScaling={false} style={[styles.number, locked && styles.numberLocked]}>
          {level}
        </Text>
      </Pressable>
      {stars > 0 ? (
        <View style={styles.stars}>
          {[1, 2, 3].map((k) => (
            <Icon key={k} name={k <= stars ? "star" : "starOff"} size={k === 2 ? 19 : 16} style={k === 2 ? { marginTop: -4 } : { marginTop: 1 }} />
          ))}
        </View>
      ) : null}
    </View>
  );
});

function HereRing() {
  const out = useLoop(900);
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ring, { opacity: between(out, 0.7, 0), transform: [{ scale: between(out, 1, 1.55) }] }]}
    />
  );
}

const styles = StyleSheet.create({
  stop: { position: "absolute", width: NODE, alignItems: "center" },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    borderBottomWidth: 6,
  },
  number: { fontFamily: font.bold, fontSize: 21, color: "#FFFFFF", includeFontPadding: false },
  numberLocked: { fontSize: 19, color: theme.textDim },
  ring: {
    position: "absolute",
    top: 0,
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 4,
    borderColor: theme.accent,
  },
  stars: { flexDirection: "row", marginTop: -9, backgroundColor: "rgba(255,249,238,0.94)", borderRadius: 10, height: 18, paddingHorizontal: 3 },
});
