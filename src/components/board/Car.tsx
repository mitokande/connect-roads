// The toy cars: how one looks, and how one follows a road.

import { useMemo } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { CAR_ART, SHADE_ART } from "../../art";
import type { Paint } from "../../game/garage";
import { theme } from "../../theme";
import { Picture } from "../ui/Picture";
import type { Track } from "./roadGeometry";

/** A car's size on a road whose squares are `cell` across. */
const CAR_LENGTH = 0.6;
const CAR_WIDTH = CAR_LENGTH / CAR_ART.aspect;

/**
 * A car on a track. `at` is how far along it the car is, in the track's own 0 to
 * 1; `behind` holds this one back by a fraction of the line — a *distance*, so a
 * convoy trails by a constant gap rather than a constant time and bends through a
 * corner in file instead of concertina-ing. Past either end it waits where the
 * line stops, which every caller puts off the board or closes into a loop.
 *
 * Translate and rotate only, so it all runs on the native driver.
 */
export function DrivenCar({
  track,
  at,
  behind = 0,
  cell,
  paint,
}: {
  track: Track;
  at: Animated.Value | Animated.AnimatedAddition<number>;
  behind?: number;
  cell: number;
  paint: Paint;
}) {
  const length = cell * CAR_LENGTH;
  const width = cell * CAR_WIDTH;
  const transform = useMemo(() => {
    const line = { inputRange: track.t.map((t) => t + behind), extrapolate: "clamp" as const };
    return [
      { translateX: at.interpolate({ ...line, outputRange: track.xs }) },
      { translateY: at.interpolate({ ...line, outputRange: track.ys }) },
      { rotate: at.interpolate({ ...line, outputRange: track.headings }) },
    ];
  }, [track, at, behind]);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: length,
        height: width,
        marginLeft: -length / 2,
        marginTop: -width / 2,
        transform,
      }}
    >
      <Car length={length} width={width} paint={paint} />
    </Animated.View>
  );
}

/**
 * One toy car, seen from above and pointing along +x — the direction of travel,
 * so rotating it by the heading is all the drawing has to do.
 *
 * It is one painting taken apart (`CAR_ART`): the body and the roof are blank
 * shapes the convoy's paint is poured into, and everything the paint doesn't
 * change — glass, lamps, tyres, the light on the bonnet — lies over them. So the
 * garage can go on being a list of colours, and every car in it is still painted.
 */
export function Car({
  length: L,
  width: W,
  paint = theme.fleet[0],
}: {
  length: number;
  width: number;
  /** The convoy paints each car differently. */
  paint?: Paint;
}) {
  return (
    <View style={{ width: L, height: W }}>
      <Picture src={SHADE_ART.pool} width={L * 1.16} height={W * 1.3} stretch style={[styles.layer, { left: -L * 0.06, top: -W * 0.08 }]} />
      <Picture src={CAR_ART.body} width={L} height={W} tint={paint.body} style={styles.layer} />
      <Picture src={CAR_ART.roof} width={L} height={W} tint={paint.roof} style={styles.layer} />
      <Picture src={CAR_ART.top} width={L} height={W} style={styles.layer} />
    </View>
  );
}

const styles = StyleSheet.create({ layer: { position: "absolute", left: 0, top: 0 } });
