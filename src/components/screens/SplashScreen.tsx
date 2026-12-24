// The opening title: the landscape, the wordmark bouncing in, and traffic
// crossing a road along the bottom with a bit of town grown up beside it — what the
// game is about, and what it is played for, before a single clue has been read.
//
// It gets out of the way on its own after `SHOW_MS`, and on a tap before that —
// a splash that can't be skipped is a toll, and this one is paid every launch.
// Every motion is a native-driver translate, scale or fade, so the JS thread is
// free for whatever is still loading behind it.

import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Svg, { G, Line, Rect } from "react-native-svg";

import { CAR_ART } from "../../art";
import { useBackHandler } from "../../hooks/useBackHandler";
import { between } from "../../motion";
import { font, overlayLift, theme } from "../../theme";
import { Car } from "../board/Car";
import { Scenery } from "../scenery/Scenery";
import { TownArt, type TownKind } from "../scenery/town";
import { Logo } from "../ui/Logo";
import { Text } from "../ui/Text";

/** The road across the title, and the kerb down each side of it. */
const ROAD_H = 84;
const KERB = 7;
/** How far below itself the road's shadow falls. */
const SHADOW = 4;
/** What has been built along the far side of it: which drawing (`h`), where across the screen, and how big. */
const FAR_SIDE: { kind: TownKind; h: number; x: number; size: number }[] = [
  { kind: "trees", h: 0.4, x: 0.07, size: 0.95 },
  { kind: "house", h: 0, x: 0.25, size: 1.1 },
  { kind: "garden", h: 0, x: 0.43, size: 0.8 },
  { kind: "windmill", h: 0, x: 0.62, size: 1.15 },
  { kind: "house", h: 0.4, x: 0.8, size: 1.05 },
  { kind: "trees", h: 0, x: 0.96, size: 1 },
];

const SHOW_MS = 2100;
const FADE_MS = 300;

export function SplashScreen({ onDone }: { onDone: () => void }) {
  // Measured, not read off the window. The splash covers the whole screen, and
  // on Android the "window" leaves out the system bars the app draws under — a
  // scene sized to it stopped short of the bottom and the home screen's buttons
  // showed through. Until the first layout there is only the sky, the native
  // splash's own colour, so the hand-over from it can't flash.
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const measure = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox((b) => (b && b.width === width && b.height === height ? b : { width, height }));
  };
  const fade = useRef(new Animated.Value(1)).current;
  const logo = useRef(new Animated.Value(0)).current;
  const east = useRef(new Animated.Value(0)).current;
  const west = useRef(new Animated.Value(0)).current;
  const leaving = useRef(false);

  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    Animated.timing(fade, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(() => onDone());
  };

  useBackHandler(() => {
    leave();
    return true;
  });

  useEffect(() => {
    Animated.spring(logo, { toValue: 1, friction: 5, tension: 60, delay: 150, useNativeDriver: true }).start();
    Animated.timing(east, { toValue: 1, duration: 1900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
    Animated.timing(west, { toValue: 1, duration: 1700, delay: 300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
    const t = setTimeout(leave, SHOW_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, overlayLift, styles.sky, { opacity: fade }]} onLayout={measure}>
      <Pressable accessibilityRole="button" accessibilityLabel="Connect Roads. Tap to start" style={StyleSheet.absoluteFill} onPress={leave}>
        {box ? <Scene width={box.width} height={box.height} logo={logo} east={east} west={west} /> : null}
      </Pressable>
    </Animated.View>
  );
}

/** Everything on the splash, laid out for the size it was measured at. */
function Scene({
  width,
  height,
  logo,
  east,
  west,
}: {
  width: number;
  height: number;
  logo: Animated.Value;
  east: Animated.Value;
  west: Animated.Value;
}) {
  const roadY = height * 0.74;
  const lane = (ROAD_H - KERB * 2) / 2;
  const carW = lane * 0.86;
  const carL = carW * CAR_ART.aspect;
  const toy = Math.min(92, width * 0.19);

  return (
    <>
      <Scenery horizon={0.5} width={width} height={height} />

      <View style={[styles.center, { top: height * 0.2 }]}>
        <Animated.View
          style={{
            opacity: logo.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
            transform: [
              { scale: between(logo, 0.3, 1) },
              { translateY: between(logo, -80, 0) },
            ],
          }}
        >
          <Logo size={Math.min(88, width * 0.19)} />
        </Animated.View>
      </View>

      {FAR_SIDE.map(({ kind, h, x, size }) => (
        <View key={x} style={{ position: "absolute", left: width * x - (toy * size) / 2, top: roadY - toy * size * 0.93 }}>
          <TownArt size={toy * size} kind={kind} h={h} />
        </View>
      ))}

      <View style={{ position: "absolute", left: 0, top: roadY, width, height: ROAD_H }}>
        {/* The board's own road, laid flat: its shadow, kerb stones, tarmac and paint. */}
        <Svg width={width} height={ROAD_H + SHADOW}>
          <Rect x={0} y={SHADOW} width={width} height={ROAD_H} fill={theme.shadeOnLawn} opacity={0.24} />
          <Rect x={0} y={0} width={width} height={ROAD_H} fill={theme.asphaltEdge} />
          {[KERB / 2, ROAD_H - KERB / 2].map((y) => (
            <G key={y}>
              <Line x1={0} y1={y} x2={width} y2={y} stroke={theme.kerb} strokeWidth={KERB - 1} />
              <Line x1={0} y1={y} x2={width} y2={y} stroke={theme.kerbDark} strokeWidth={KERB - 1} strokeDasharray="1.4 24" />
            </G>
          ))}
          <Rect x={0} y={KERB + 1} width={width} height={ROAD_H - KERB * 2 - 2} fill={theme.asphalt} />
          {[KERB + 6, ROAD_H - KERB - 6].map((y) => (
            <Line key={y} x1={0} y1={y} x2={width} y2={y} stroke={theme.roadEdgeLine} strokeWidth={2} />
          ))}
          <Line x1={0} y1={ROAD_H / 2} x2={width} y2={ROAD_H / 2} stroke={theme.roadLine} strokeWidth={3} strokeDasharray="18 14" />
        </Svg>
        <Animated.View
          style={{
            position: "absolute",
            top: ROAD_H / 2 + (lane - carW) / 2 - 1,
            left: 0,
            transform: [{ translateX: between(east, -carL * 1.5, width + carL) }],
          }}
        >
          <Car length={carL} width={carW} />
        </Animated.View>
        <Animated.View
          style={{
            position: "absolute",
            top: KERB + (lane - carW) / 2 + 1,
            left: 0,
            transform: [
              { translateX: between(west, width + carL, -carL * 1.5) },
              { rotate: "180deg" },
            ],
          }}
        >
          <Car length={carL} width={carW} paint={theme.fleet[1]} />
        </Animated.View>
      </View>

      <Text style={[styles.tap, { top: roadY + ROAD_H + 30 }]}>Tap to start</Text>
    </>
  );
}

const styles = StyleSheet.create({
  sky: { backgroundColor: theme.skyTop },
  center: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  tap: {
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    fontFamily: font.semi,
    fontSize: 16,
    color: theme.text,
  },
});
