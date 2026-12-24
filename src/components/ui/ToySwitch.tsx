// The on/off switch, made of the same stuff as the buttons: a groove and a round
// knob that slides along it. The platform's own switch is a different object on
// every phone and belongs to none of this.
//
// Only the picture of one — the row it stands on is what is pressed, because a
// whole row is a far bigger thing to hit than a knob (`Settings`). Green for on is
// said twice, once in the colour and once by which end the knob is at.

import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { between } from "../../motion";
import { theme } from "../../theme";
import { Shade } from "./Shade";

const W = 56;
const H = 32;
const KNOB = 28;
const IN = (H - KNOB) / 2;

export function ToySwitch({ on, color = theme.good }: { on: boolean; color?: string }) {
  const at = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    const slide = Animated.spring(at, { toValue: on ? 1 : 0, friction: 8, tension: 140, useNativeDriver: true });
    slide.start();
    return () => slide.stop();
  }, [at, on]);
  return (
    <View style={styles.groove}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: at }]} />
      <View style={styles.lip} />
      <Animated.View style={[styles.knob, { transform: [{ translateX: between(at, IN, W - KNOB - IN) }] }]}>
        <Shade round />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  groove: { width: W, height: H, borderRadius: H / 2, backgroundColor: theme.panelEdge, overflow: "hidden" },
  lip: {
    ...StyleSheet.absoluteFill,
    borderRadius: H / 2,
    borderTopWidth: 2,
    borderColor: "rgba(46,42,69,0.16)",
  },
  knob: {
    position: "absolute",
    top: IN,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
});
