// How far along something is: a groove, and a raised bar filling it from the left.
//
// The bar slides rather than stretches. A width can't be animated without the JS
// thread laying it out every frame, and a stretched bar's round end goes oval; so
// it is always the groove's full length, and what isn't earned yet is off the
// groove's left end.

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { theme } from "../../theme";
import { Shade } from "./Shade";

const FILL_MS = 320;

export function Meter({
  share,
  height = 12,
  color = theme.accent,
  groove = theme.panelLine,
  style,
}: {
  /** 0 to 1. */
  share: number;
  height?: number;
  color?: string;
  groove?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [width, setWidth] = useState(0);
  const at = useRef(new Animated.Value(share)).current;
  useEffect(() => {
    const slide = Animated.timing(at, {
      toValue: share,
      duration: FILL_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    slide.start();
    return () => slide.stop();
  }, [at, share]);

  // A bar just begun still shows a whole round end, not a sliver of one.
  const least = share > 0 ? height : 0;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.groove, { height, borderRadius: height / 2, backgroundColor: groove }, style]}
    >
      {width && share > 0 ? (
        <Animated.View
          style={[
            styles.bar,
            {
              width,
              borderRadius: height / 2,
              backgroundColor: color,
              transform: [
                { translateX: at.interpolate({ inputRange: [0, 1], outputRange: [least - width, 0], extrapolate: "clamp" }) },
              ],
            },
          ]}
        >
          <Shade />
        </Animated.View>
      ) : null}
      {/* The groove's own lip, in the shade of the sun side. */}
      <View style={[styles.lip, { borderRadius: height / 2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  groove: { overflow: "hidden" },
  bar: { position: "absolute", left: 0, top: 0, bottom: 0, overflow: "hidden" },
  lip: { ...StyleSheet.absoluteFill, borderTopWidth: 1.5, borderColor: "rgba(46,42,69,0.12)" },
});
