import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Rect } from "react-native-svg";

import { SHADE_ART } from "../../art";
import { CLASSIC_LOOK, type Look } from "../../theme";
import { darker } from "../scenery/kit";
import { Picture } from "../ui/Picture";

/**
 * The mown lawn under every square, in one layer: two greens in a checker, so
 * the grid reads without a single grid line, and the light over it — soft mown
 * texture, brighter towards the sun, with the shadow the frame throws on the
 * grass along the top and the left.
 *
 * The texture never makes a shape, on purpose. Drawn blades were tried twice, and
 * on a board of ticks, crosses and chevrons a V read as a tick and a three-bladed
 * tuft as an arrow; the small dark clumps that came after them still speckled
 * every square of a board that is trying to be read.
 */
export const Lawn = React.memo(function Lawn({
  n,
  rows = n,
  cell,
  colours = CLASSIC_LOOK.lawn,
}: {
  /** Squares across — and down, unless `rows` says otherwise. */
  n: number;
  rows?: number;
  cell: number;
  /** The two checker greens — a region's own lawn. */
  colours?: Look["lawn"];
}) {
  const w = n * cell;
  const h = rows * cell;
  // A little further from the first green than the palette puts it: the light over
  // the lawn softens the checker, and the checker is what squares are counted by.
  const dark = darker(colours[1], 0.05);
  const shade = Math.max(4, Math.min(9, w * 0.022));
  return (
    // Never the target of a touch: the grid reads its own origin off the view a
    // finger lands on (`useBoardTouch`), so that has to be the grid.
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={w} height={h} fill={colours[0]} />
        {Array.from({ length: n * rows }, (_, i) => {
          const r = Math.floor(i / n);
          const c = i % n;
          return (r + c) % 2 ? <Rect key={i} x={c * cell} y={r * cell} width={cell} height={cell} fill={dark} /> : null;
        })}
      </Svg>
      <Picture src={SHADE_ART.lawn} width={w} height={h} stretch style={styles.light} />
      {/* The frame's shadow: two bands, so it falls off rather than stopping. */}
      {[1, 0.45].map((k) => (
        <React.Fragment key={k}>
          <View style={[styles.shadow, { width: w, height: shade * k }]} />
          <View style={[styles.shadow, { width: shade * k * 0.8, height: h }]} />
        </React.Fragment>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  light: { position: "absolute", left: 0, top: 0 },
  shadow: { position: "absolute", left: 0, top: 0, backgroundColor: "rgba(20,48,24,0.13)" },
});
