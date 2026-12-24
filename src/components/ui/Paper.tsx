// The paper the game talks on: the line above a board, a lesson's caption. Warm,
// thick enough to have an edge, and matt — it takes less of the light than a painted
// block does, which is how a thing to read is told from a thing to press.

import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { radius, theme } from "../../theme";
import { Shade } from "./Shade";

export function Paper({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  return (
    <View style={[styles.paper, style]}>
      <Shade style={styles.light} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: {
    backgroundColor: theme.panel,
    borderRadius: radius.lg,
    borderBottomWidth: 4,
    borderBottomColor: theme.panelEdge,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  light: { opacity: 0.45 },
});
