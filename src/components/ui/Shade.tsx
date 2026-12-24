// The light on everything raised: buttons, badges, stops on the map, the signs
// round the board. One soft highlight from the top and one soft shade at the foot,
// laid over a flat colour, so a colour is still assigned by function in one place
// and the light is the same light everywhere.

import { Image, StyleSheet, type ImageStyle, type StyleProp } from "react-native";

import { SHADE_ART } from "../../art";

/**
 * Lies over its parent, edge to edge. `round` is for discs; the parent of a
 * straight one clips it to its own corners.
 */
export function Shade({ round = false, style }: { round?: boolean; style?: StyleProp<ImageStyle> }) {
  return (
    <Image
      accessible={false}
      fadeDuration={0}
      source={round ? SHADE_ART.dome : SHADE_ART.sheen}
      resizeMode="stretch"
      style={[StyleSheet.absoluteFill, styles.fill, style]}
    />
  );
}

// An image has a size of its own, so filling its parent has to be said twice.
const styles = StyleSheet.create({ fill: { width: "100%", height: "100%" } });
