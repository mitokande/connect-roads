// The game's painted icons, one square each.
//
// **Things are painted, actions are glyphs.** A heart, a star, a hint, the map, a
// day on the calendar are things in this world, and they are painted like the rest
// of it. Going back, trying again, playing, closing are something the player does,
// and those stay Ionicons in the ink of the text — so a row of controls reads as
// controls, and what the eye is caught by is what the game counts and gives.

import type { ImageStyle, StyleProp } from "react-native";

import { ICON_ART } from "../../art";
import { Picture } from "./Picture";

export type IconName = keyof typeof ICON_ART;

export function Icon({ name, size, style }: { name: IconName; size: number; style?: StyleProp<ImageStyle> }) {
  return <Picture src={ICON_ART[name]} width={size} style={style} />;
}
