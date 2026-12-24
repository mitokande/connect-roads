// The app's text: Fredoka, and only so large.
//
// Phones let their owner scale every app's type, and this one should listen — but
// it is a board game drawn to fit a screen, and at the top of that range a banner
// is nine lines tall and the board is off the bottom of the page. So text grows
// with the setting up to `MAX_FONT_SCALE` and stops there; anything sized to its
// frame rather than to be read as prose (a clue's digit, the wordmark) passes
// `allowFontScaling={false}` and doesn't grow at all.
//
// Everything that draws words uses these rather than React Native's own `Text`,
// which is the only way the cap can't be forgotten: React 19 dropped the
// `defaultProps` it used to be set with once for the whole app.

import { StyleSheet, Text as NativeText, type StyleProp, type TextProps, type TextStyle } from "react-native";

import { font, theme } from "../../theme";

/** As far as the system's text size is followed. */
export const MAX_FONT_SCALE = 1.2;

export function Text(props: TextProps) {
  return <NativeText maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />;
}

/**
 * A line with `*words*` in bold — how the hints, the lessons and the tricks mark
 * the one part of a sentence that matters. The bold takes the accent unless the
 * line is telling the player off, when it stays the line's own colour.
 */
export function RichText({
  children,
  strong,
  ...rest
}: Omit<TextProps, "children"> & {
  children: string;
  /** Over the bold words, on top of the usual accent. */
  strong?: StyleProp<TextStyle>;
}) {
  return (
    <Text {...rest}>
      {children.split("*").map((part, i) =>
        i % 2 ? (
          <Text key={i} style={[styles.strong, strong]}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  strong: { fontFamily: font.bold, color: theme.accentDark },
});
