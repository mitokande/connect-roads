// The app's buttons: a chunky face sitting on a thicker bottom edge, like a toy
// block, which drops by the edge's height when pressed. One block, several
// paints — a labelled button, a card-sized one, and a round one for icons.

import React, { useState } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { haptics } from "../../haptics";
import { useRoom } from "../../hooks/useRoom";
import { sound } from "../../sound";
import { font, radius, theme } from "../../theme";
import { Shade } from "./Shade";
import { Text } from "./Text";

export type Tone = "primary" | "teal" | "ghost" | "soft" | "danger" | "gold" | "locked";

const TONES: Record<Tone, { face: string; edge: string; ink: string }> = {
  primary: { face: theme.accent, edge: theme.accentDark, ink: theme.onAccent },
  teal: { face: theme.teal, edge: theme.tealDark, ink: theme.onAccent },
  danger: { face: theme.danger, edge: theme.dangerDark, ink: "#FFFFFF" },
  gold: { face: theme.gold, edge: theme.goldDark, ink: theme.text },
  ghost: { face: theme.panel, edge: theme.panelEdge, ink: theme.text },
  // The second choice on a card. A ghost's face is the card's own paper, so on a
  // card it vanished and left a label floating over a line; this is darker paper on
  // a wooden edge, so it still reads as a button — just not the one to press first.
  soft: { face: "#F1E2C6", edge: "#CDB489", ink: theme.text },
  // Not open yet, in the paint the map's locked stops wear.
  locked: { face: theme.lockedFace, edge: theme.locked, ink: theme.textDim },
};

const DEPTH = 5;

/** A press the player can feel and hear — for anything tappable that isn't a block. */
export const pressed = (onPress: () => void) => () => {
  haptics.tap();
  sound.press();
  onPress();
};

/**
 * The block every wide button is cut from. Pressed, the edge folds away and the
 * face drops by exactly its height, so the block's outer box never changes size
 * under the finger.
 */
export function Block({
  tone,
  onPress,
  disabled,
  dim = disabled,
  depth = DEPTH,
  label,
  hint,
  style,
  faceStyle,
  children,
  over,
}: {
  tone: Tone;
  onPress: () => void;
  disabled?: boolean;
  /** Fade it, too. A disabled block does unless its paint already says so. */
  dim?: boolean;
  depth?: number;
  /** What a screen reader calls it. */
  label: string;
  hint?: string;
  style?: StyleProp<ViewStyle>;
  faceStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  /** Something pinned to the block's corner, handed how far the face has dropped. */
  over?: (drop: number) => React.ReactNode;
}) {
  const [down, setDown] = useState(false);
  const c = TONES[tone];
  const drop = down ? depth : 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onPress={pressed(onPress)}
      style={[dim && styles.dim, style]}
    >
      <View style={{ paddingTop: drop }}>
        <View
          style={[
            styles.face,
            { backgroundColor: c.face, borderBottomColor: c.edge, borderBottomWidth: depth - drop },
            faceStyle,
          ]}
        >
          <Shade />
          <View style={styles.rim} />
          {children}
        </View>
      </View>
      {over?.(drop)}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  tone = "primary",
  size = "md",
  disabled,
  style,
  icon,
}: {
  label: string;
  onPress: () => void;
  tone?: Tone;
  size?: "md" | "lg";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: React.ReactNode;
}) {
  const tall = size === "lg";
  // On the narrowest phones two buttons share a row by giving up padding, not words.
  const { narrow } = useRoom();
  return (
    <Block
      tone={tone}
      label={label}
      onPress={onPress}
      disabled={disabled}
      style={style}
      faceStyle={[tall ? styles.tall : styles.plain, narrow && (tall ? styles.tallNarrow : styles.plainNarrow)]}
    >
      {icon}
      {/* One line, shrunk to fit before it is ever broken: a button whose label
          wraps is a different height from the one beside it. */}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        style={[styles.label, { color: TONES[tone].ink, fontSize: tall ? 22 : 17 }]}
      >
        {label}
      </Text>
    </Block>
  );
}

/**
 * The help button's "?", set in the game's own bold type. Ionicons' `help` is a
 * hairline, and beside the filled gear it read as the one control drawn in pencil.
 */
export function HelpGlyph({ size = 27 }: { size?: number }) {
  return (
    <Text allowFontScaling={false} style={[styles.help, { fontSize: size, lineHeight: size * 1.2 }]}>
      ?
    </Text>
  );
}

/** A round icon button — the header's controls, and the tools under a board. */
export function IconButton({
  children,
  label,
  onPress,
  size = 44,
  badge,
  disabled,
  tone = "ghost",
  style,
}: {
  children: React.ReactNode;
  /** An icon says nothing to a screen reader; this is what it is called there. */
  label: string;
  onPress: () => void;
  size?: number;
  /** A count in the corner — or a small glyph, when the count has run out and something else is on offer. */
  badge?: number | React.ReactElement;
  disabled?: boolean;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
}) {
  const [down, setDown] = useState(false);
  const c = TONES[tone];
  const depth = Math.round(size * 0.09);
  const drop = down ? depth : 0;
  const disc = { width: size, height: size, borderRadius: size / 2 };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      hitSlop={4}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onPress={pressed(onPress)}
      style={[{ width: size, height: size + depth }, disabled && styles.dim, style]}
    >
      <View style={[styles.disc, disc, { backgroundColor: c.edge, top: depth }]} />
      <View style={[styles.disc, disc, { backgroundColor: c.face, top: drop }]}>
        <Shade round />
        {children}
      </View>
      {badge !== undefined ? (
        <View style={[styles.badge, { top: drop - 4 }]}>
          {typeof badge === "number" ? (
            <Text allowFontScaling={false} style={styles.badgeText}>
              {badge}
            </Text>
          ) : (
            badge
          )}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dim: { opacity: 0.45 },
  face: {
    borderRadius: radius.md + 2,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    overflow: "hidden",
  },
  // Heights of their own, so two in a row match whether or not one has a picture on it.
  plain: { minHeight: 44, paddingVertical: 8, paddingHorizontal: 20 },
  plainNarrow: { paddingHorizontal: 10, gap: 6 },
  tall: { minHeight: 56, paddingVertical: 10, paddingHorizontal: 30 },
  tallNarrow: { paddingHorizontal: 20 },
  /** A hair of light round the lip of the face, which is what makes it a moulded thing. */
  rim: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.md + 2,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.28)",
  },
  label: { fontFamily: font.bold, letterSpacing: 0.3, flexShrink: 1 },
  help: { fontFamily: font.bold, color: theme.text, includeFontPadding: false, textAlign: "center" },
  disc: {
    position: "absolute",
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  // In ink. It was red, and red here is hearts and mistakes: a count of hints in it
  // read as five things wrong.
  badge: {
    position: "absolute",
    right: -5,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: 11,
    backgroundColor: theme.text,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  badgeText: { color: "#FFFFFF", fontSize: 12, fontFamily: font.bold, includeFontPadding: false },
});
