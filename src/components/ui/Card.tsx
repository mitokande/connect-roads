// The two cards the game talks over the board with.
//
// A **modal card** sits in the middle and is about the app — settings, the help,
// the garage. Its name is a road sign bolted over its top edge, with a ✕ on the
// corner. A **sheet** rises from the bottom and is about the board, so the board it
// is asking about stays in view above it.
//
// Both close on a tap outside and on Android's back button, and the backdrop is
// the card's *sibling* rather than its parent: a card nested inside a pressable
// backdrop is, to a screen reader, one enormous button with everything on it.

import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { useBackHandler } from "../../hooks/useBackHandler";
import { useRoom } from "../../hooks/useRoom";
import { between, fadeIn, useArrival } from "../../motion";
import { font, overlayLift, radius, shadow, theme } from "../../theme";
import { IconButton } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Sign, signInk } from "./Sign";
import { Text } from "./Text";

const NOTHING = () => {};

/** The strip of page left showing above and below a long card. */
const MARGIN = 14;
/** How far a card's sign stands above it, and how far it hangs over its top edge. */
const SIGN_UP = 24;
const SIGN_OVER = 30;

export function ModalCard({
  icon,
  title,
  maxWidth = 440,
  toEnd = false,
  onClose,
  children,
  footer,
}: {
  icon: IconName;
  title: string;
  maxWidth?: number;
  /** Something has opened at the foot of the body: bring it into view. */
  toEnd?: boolean;
  onClose: () => void;
  /** Scrolls when the screen is too short for it. */
  children: React.ReactNode;
  /** Always in view, whatever the body does: the one thing to do from here. */
  footer?: React.ReactNode;
}) {
  useBackHandler(() => {
    onClose();
    return true;
  });
  const insets = useSafeAreaInsets();
  const { height } = useRoom();
  const rise = useArrival(0, { friction: 8, tension: 95 });
  return (
    <View
      style={[styles.over, styles.middle, { paddingTop: insets.top + MARGIN, paddingBottom: insets.bottom + MARGIN }]}
      accessibilityViewIsModal
    >
      {/* Not announced: the ✕ is the way out a screen reader is given. */}
      <Backdrop onPress={onClose} shade={0.5} silent />
      <Animated.View
        pointerEvents="box-none"
        style={{ width: "100%", maxWidth, opacity: fadeIn(rise), transform: [{ scale: between(rise, 0.93, 1) }] }}
      >
        <SignCard
          icon={icon}
          title={title}
          maxHeight={height - MARGIN * 2}
          corner={
            <IconButton label="Close" onPress={onClose}>
              <Ionicons name="close" size={26} color={theme.text} />
            </IconButton>
          }
        >
          <Scroller toEnd={toEnd} foot={!footer}>
            {children}
          </Scroller>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </SignCard>
      </Animated.View>
    </View>
  );
}

/** A card with its name on a road sign, bolted over its top edge. */
export function SignCard({
  icon,
  title,
  maxHeight,
  corner,
  children,
}: {
  icon: IconName;
  title: string;
  /** Sign and all. */
  maxHeight?: number;
  /** Pinned to the top right: the way out, if there is one. */
  corner?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View pointerEvents="box-none" style={styles.signed}>
      <View style={[styles.card, styles.under, maxHeight ? { maxHeight: maxHeight - SIGN_UP } : null]}>{children}</View>
      <View pointerEvents="none" style={[styles.signSlot, corner ? styles.signBeside : null]}>
        <Sign label={title} faceStyle={styles.sign}>
          <Icon name={icon} size={32} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.signText, signInk(theme.tealDark)]}>
            {title}
          </Text>
        </Sign>
      </View>
      {corner ? <View style={styles.corner}>{corner}</View> : null}
    </View>
  );
}

/**
 * A card's scrolling body. Where there is more above or below, the paper fades over
 * it: a line cut clean through by the edge of a card reads as a layout bug, and a
 * line fading out reads as one to scroll to.
 */
function Scroller({
  toEnd,
  foot,
  children,
}: {
  toEnd: boolean;
  /** Nothing under it: it ends with the card, and is cut to the card's corners. */
  foot: boolean;
  children: React.ReactNode;
}) {
  const [more, setMore] = useState({ above: false, below: false });
  const at = useRef({ y: 0, view: 0, all: 0 });
  const scroll = useRef<ScrollView>(null);
  const look = (seen: Partial<typeof at.current>) => {
    const { y, view, all } = Object.assign(at.current, seen);
    const above = y > 3;
    const below = view > 0 && y + view < all - 3;
    // Against the latest, not the last drawn: a card growing reports its body's size
    // and its own in one go, and the second answer has to be able to undo the first.
    setMore((was) => (was.above === above && was.below === below ? was : { above, below }));
  };
  return (
    <View style={[styles.body, foot && styles.bodyFoot]}>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.bodyIn}
        scrollEventThrottle={32}
        onScroll={(e) => look({ y: e.nativeEvent.contentOffset.y })}
        onLayout={(e) => look({ view: e.nativeEvent.layout.height })}
        onContentSizeChange={(_, all) => {
          look({ all });
          if (toEnd) scroll.current?.scrollToEnd();
        }}
      >
        {children}
      </ScrollView>
      {more.above ? <Fade edge="top" /> : null}
      {more.below ? <Fade edge="bottom" /> : null}
    </View>
  );
}

const FADE_H = 34;

function Fade({ edge }: { edge: "top" | "bottom" }) {
  const top = edge === "top";
  return (
    <View pointerEvents="none" style={[styles.fade, top ? { top: 0 } : { bottom: 0 }]}>
      <Svg width="100%" height={FADE_H}>
        <Defs>
          <LinearGradient id={`fade-${edge}`} x1="0" y1={top ? "1" : "0"} x2="0" y2={top ? "0" : "1"}>
            <Stop offset="0" stopColor={theme.panel} stopOpacity={0} />
            <Stop offset="0.85" stopColor={theme.panel} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={FADE_H} fill={`url(#fade-${edge})`} />
      </Svg>
    </View>
  );
}

export function Sheet({
  icon,
  title,
  body,
  onClose,
  busy = false,
  delay = 0,
  children,
}: {
  icon: IconName;
  title: string;
  body: string;
  /**
   * What a tap outside means. Without it there is no backdrop at all, and the
   * board behind can still be looked over — a lost board's sheet is not a
   * question to be waved away.
   */
  onClose?: () => void;
  /** Something is under way that must not be walked out on: the ways out do nothing. */
  busy?: boolean;
  /** How long the sheet lets the board have the moment first, in ms. */
  delay?: number;
  children: React.ReactNode;
}) {
  const close = busy ? NOTHING : onClose;
  useBackHandler(() => {
    close?.();
    return !!close;
  });
  const rise = useArrival(0, { friction: 7.5, tension: 78, delay });
  return (
    <View style={[styles.over, styles.low]} pointerEvents="box-none" accessibilityViewIsModal={!!close}>
      {close ? <Backdrop onPress={close} shade={0.28} /> : null}
      <Animated.View style={[styles.card, styles.sheet, { transform: [{ translateY: between(rise, 300, 0) }] }]}>
        <View style={styles.head}>
          <Icon name={icon} size={54} />
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={styles.sheetTitle}>
              {title}
            </Text>
            <Text style={styles.sheetBody}>{body}</Text>
          </View>
        </View>
        {children}
      </Animated.View>
    </View>
  );
}

/** The sheet's row of answers: the one to lead with takes the room. */
export function SheetRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

/** A video that had nothing to show — a line, not an error. */
export function NoVideo() {
  return <Text style={styles.missed}>No video right now — try again in a moment.</Text>;
}

/** Dims the whole screen, out past the insets a sheet's parent keeps inside of. */
function Backdrop({ onPress, shade, silent = false }: { onPress: () => void; shade: number; silent?: boolean }) {
  const { top, right, bottom, left } = useSafeAreaInsets();
  return (
    <Pressable
      accessible={!silent}
      aria-hidden={silent}
      importantForAccessibility={silent ? "no" : "auto"}
      accessibilityRole="button"
      accessibilityLabel="Close"
      onPress={onPress}
      style={{
        position: "absolute",
        top: -top,
        right: -right,
        bottom: -bottom,
        left: -left,
        backgroundColor: `rgba(46,42,69,${shade})`,
      }}
    />
  );
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, ...overlayLift },
  middle: { alignItems: "center", justifyContent: "center", paddingHorizontal: 18 },
  low: { justifyContent: "flex-end", padding: 12 },
  card: {
    width: "100%",
    backgroundColor: theme.panel,
    borderRadius: radius.lg,
    borderBottomColor: theme.panelEdge,
    ...shadow,
  },
  signed: { width: "100%", paddingTop: SIGN_UP },
  under: { paddingTop: SIGN_OVER + 4, borderBottomWidth: 6 },
  signSlot: { position: "absolute", top: 0, left: 12, right: 12, alignItems: "center" },
  /** Short of whatever is on the corner. */
  signBeside: { left: 44, right: 44 },
  sign: {
    flexDirection: "row",
    alignItems: "center",
    height: SIGN_UP + SIGN_OVER - 4,
    gap: 9,
    paddingLeft: 16,
    paddingRight: 20,
  },
  signText: { flexShrink: 1, fontSize: 25, lineHeight: 30, fontFamily: font.bold },
  corner: { position: "absolute", top: SIGN_UP - 14, right: -8 },
  body: { flexGrow: 0, flexShrink: 1 },
  bodyFoot: { borderBottomLeftRadius: radius.lg - 2, borderBottomRightRadius: radius.lg - 2, overflow: "hidden" },
  bodyIn: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 },
  footer: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
  fade: { position: "absolute", left: 0, right: 0, height: FADE_H },
  // Edge to edge on a phone; on a tablet a card the width of the screen reads as
  // a banner rather than a question, so it stops at about a phone's width.
  sheet: { padding: 14, borderBottomWidth: 5, maxWidth: 520, alignSelf: "center" },
  head: { flexDirection: "row", gap: 12 },
  sheetTitle: { fontSize: 21, fontFamily: font.bold, color: theme.text },
  sheetBody: { fontSize: 14.5, lineHeight: 20, color: theme.textDim, marginTop: 2, fontFamily: font.medium },
  row: { flexDirection: "row", gap: 10, marginTop: 12 },
  missed: { fontSize: 13.5, color: theme.textDim, fontFamily: font.medium, textAlign: "center", marginTop: 8 },
});
