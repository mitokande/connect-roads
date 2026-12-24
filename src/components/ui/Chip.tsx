// The paper pill a small number sits in: stars, hints, squares found, hearts. One
// that goes somewhere when pressed stands taller than the rest and drops under the
// finger, like every other button.

import React from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { font, radius, theme } from "../../theme";
import { pressed } from "./Button";
import { Shade } from "./Shade";
import { Text } from "./Text";

const EDGE = 3;
const EDGE_TALL = 5;

export function Chip({
  children,
  label,
  height = 38,
  onPress,
  style,
}: {
  /** A string is set in the chip's own type; anything else is drawn as it is. */
  children: React.ReactNode;
  /** What the chip means, read as one thing: "3 of 12 squares found". */
  label?: string;
  height?: number;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const inside = (
    <>
      <Shade style={styles.light} />
      {React.Children.map(children, (child) =>
        typeof child === "string" || typeof child === "number" ? (
          <Text style={styles.text}>{child}</Text>
        ) : (
          child
        ),
      )}
    </>
  );
  if (!onPress) {
    return (
      <View accessible={!!label} accessibilityLabel={label} style={[styles.chip, { height }, style]}>
        {inside}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={pressed(onPress)}
      style={({ pressed: down }) => [
        styles.chip,
        styles.tall,
        { height: height + EDGE_TALL - EDGE },
        down && { height: height - EDGE, marginTop: EDGE_TALL, borderBottomWidth: 0 },
        style,
      ]}
    >
      {inside}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.panel,
    paddingHorizontal: 13,
    borderRadius: radius.pill,
    borderBottomWidth: EDGE,
    borderBottomColor: theme.panelEdge,
    overflow: "hidden",
  },
  tall: { borderBottomWidth: EDGE_TALL },
  /** Paper is matt: half the light a painted block takes. */
  light: { opacity: 0.5 },
  text: { fontFamily: font.bold, color: theme.text, fontSize: 17 },
});
