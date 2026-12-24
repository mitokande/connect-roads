// A road sign: the plate every title in the game is printed on — the board's
// header, a region on the map, the panels over them all.
//
// They used to be three different things: a flat plate, a flat strip, and bold
// words on paper. In a game about roads a title already has a shape: a coloured
// plate with a white line just inside its edge, which is what makes a rectangle a
// sign and not a label. The colour says what is being named — a region's own on
// the road trip, teal for the game's own panels.

import React from "react";
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

import { radius, shadow, theme } from "../../theme";
import { Shade } from "./Shade";

/** How thick the plate is, seen from a little above. */
const DEPTH = 4;
const ROUND = radius.md + 2;
/** How far inside the edge the white line runs. */
const LINE_IN = 3;

export function Sign({
  color = theme.teal,
  dark = theme.tealDark,
  label,
  style,
  faceStyle,
  children,
}: {
  color?: string;
  dark?: string;
  /** Read out as one heading, where the parts read badly one by one. */
  label?: string;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={label}
      style={[styles.plate, { backgroundColor: dark }, style]}
    >
      <View style={[styles.face, { backgroundColor: color }, faceStyle]}>
        <Shade />
        <View style={styles.line} />
        {children}
      </View>
    </View>
  );
}

/** White paint on a sign, standing just off it. */
export const signInk = (dark: string): TextStyle => ({
  color: "#FFFFFF",
  textShadowColor: dark,
  textShadowOffset: { width: 0, height: 1.5 },
  textShadowRadius: 0.5,
});

const styles = StyleSheet.create({
  plate: { borderRadius: ROUND, paddingBottom: DEPTH, ...shadow },
  face: { borderRadius: ROUND, overflow: "hidden" },
  line: {
    position: "absolute",
    top: LINE_IN,
    left: LINE_IN,
    right: LINE_IN,
    bottom: LINE_IN,
    borderRadius: ROUND - LINE_IN,
    borderWidth: 1.75,
    borderColor: "rgba(255,255,255,0.72)",
  },
});
