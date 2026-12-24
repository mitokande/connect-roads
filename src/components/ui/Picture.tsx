// One of the game's painted pictures (`src/art.ts`), drawn at a size.
//
// Everything painted goes through here because three things have to be true of
// all of it. It appears with the thing it belongs to: Android fades every image
// in over a third of a second unless told not to, and a town that fades in after
// it has sprung up is a town springing up empty. It is never announced: a picture
// says nothing a label beside it hasn't. And it can't be picked up: a browser
// starts dragging an image the moment a finger moves on it, which on the board
// would be the end of the stroke.

import React from "react";
import { Image, type ImageStyle, type StyleProp } from "react-native";

const STILL = { draggable: false } as object;

export const Picture = React.memo(function Picture({
  src,
  width,
  height = width,
  tint,
  stretch = false,
  cover = false,
  style,
}: {
  src: number;
  width: number;
  /** Square, unless it says otherwise. */
  height?: number;
  /** Paint every opaque part this one colour, keeping only the picture's shape. */
  tint?: string;
  /** Fill the box exactly, whatever that does to the shape — for light and shade. */
  stretch?: boolean;
  /** Fill the box and lose what hangs over, instead of fitting inside it. */
  cover?: boolean;
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      {...STILL}
      source={src}
      accessible={false}
      fadeDuration={0}
      resizeMode={stretch ? "stretch" : cover ? "cover" : "contain"}
      tintColor={tint}
      style={[{ width, height }, style]}
    />
  );
});
