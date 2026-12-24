// A big title in the banner's place, bouncing in: a win's congratulation, or a
// region's name on the way into it.
//
// Absolute, and centred on the banner's own box, so a title taller than the
// instruction it replaces never re-centres the stage and jogs the board — which
// is the thing the player is looking at.

import { Animated, StyleSheet, View } from "react-native";

import { useRoom } from "../../hooks/useRoom";
import { useArrival } from "../../motion";
import { font, radius, theme } from "../../theme";
import { Display } from "../ui/Display";
import { Text } from "../ui/Text";

export function TitleCard({
  children,
  color,
  outline,
  size,
  over,
  under,
}: {
  children: string;
  color: string;
  /** What the letters are outlined in; the game's ink if unset. */
  outline?: string;
  /** The type's size where there is room for it; smaller on a narrow phone. */
  size: number;
  /** Small lines above and below it. */
  over?: string;
  under: string;
}) {
  const intro = useArrival(0, { friction: 5.5, tension: 70 });
  const { width } = useRoom();
  const late = intro.interpolate({ inputRange: [0.6, 1], outputRange: [0, 1], extrapolate: "clamp" });
  return (
    <View pointerEvents="none" style={styles.slot} accessible accessibilityLiveRegion="polite">
      {over ? <Line opacity={intro}>{over}</Line> : null}
      <Animated.View
        style={{
          opacity: intro.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
          transform: [
            { scale: intro.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
            { rotate: intro.interpolate({ inputRange: [0, 1], outputRange: ["-8deg", "-2deg"] }) },
          ],
        }}
      >
        <Display size={Math.min(size, width * 0.1)} color={color} outline={outline}>
          {children}
        </Display>
      </Animated.View>
      <Line opacity={late}>{under}</Line>
    </View>
  );
}

function Line({
  opacity,
  children,
}: {
  opacity: Animated.Value | Animated.AnimatedInterpolation<number>;
  children: string;
}) {
  return (
    <Animated.View style={[styles.line, { opacity }]}>
      <Text style={styles.lineText}>{children}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slot: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  line: {
    backgroundColor: theme.panel,
    paddingHorizontal: 13,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderBottomWidth: 2,
    borderBottomColor: theme.panelEdge,
    marginVertical: -5,
  },
  lineText: { fontSize: 14.5, fontFamily: font.semi, color: theme.text, textAlign: "center" },
});
