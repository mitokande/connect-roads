// The front door: a sunny landscape, the wordmark, and a finished little board
// with toy cars going round it — what the game *is*, running, before a word of
// instruction. Below it, one way in.

import Ionicons from "@expo/vector-icons/Ionicons";
import React from "react";
import { Animated, StyleSheet, View } from "react-native";

import { currentStreak, DAILY_UNLOCK, WEEK, WEEKDAYS, weekday } from "../../game/daily";
import { fleetById, totalStars } from "../../game/garage";
import { bandFor, bandLevels, LEVEL_COUNT } from "../../game/levels";
import { clearedCount, isCleared, type Progress } from "../../game/progress";
import { useRoom } from "../../hooks/useRoom";
import { useToday } from "../../hooks/useToday";
import { between, useSwing } from "../../motion";
import { font, REGIONS, shadow, theme } from "../../theme";
import { Diorama, dioramaHeight } from "../scenery/Diorama";
import { Foreground } from "../scenery/Foreground";
import { Scenery } from "../scenery/Scenery";
import { Block, HelpGlyph, IconButton, type Tone } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { Icon } from "../ui/Icon";
import { Logo } from "../ui/Logo";
import { Meter } from "../ui/Meter";
import { Text } from "../ui/Text";

/** The page's widest on a phone-sized tablet: about a big phone's, so it gets the same front door. */
const CONTENT_MAX = 560;
const CONTENT_MAX_TABLET = 680;
/** The sky between the wordmark and the diorama, where the region's sky life flies. */
const SKY_BAND = [0.2, 0.34] as const;
/** The same on a short phone, where the wordmark reaches further down the page. */
const SKY_BAND_SHORT = [0.27, 0.36] as const;
/** The page's side margins. */
const PAGE_PAD = 20;
/** How far below the play card's top edge the props behind it have their feet. */
const CORNER_FOOT = 16;
/** From this height up there is hill between the tray and the card for them to stand on. */
const CORNERS_FROM = 700;
/** Below this much height the page closes up. */
const SHORT = 660;

/**
 * The page's fixed parts, for working out what is left for the diorama: the top
 * bar and its padding, the tagline, and the play card with the pair under it. The
 * wordmark stands `LOGO_H` times its size.
 */
const TOP_H = 56;
const TAGLINE_H = 34;
const BOTTOM_H = 214;
const WRAP_PAD = 8;
const LOGO_H = 1.83;

/**
 * The diorama that fits: as wide as the page will take it and never taller than
 * the space left over. Four rows where there is height for them at full width —
 * a tall screen gets a taller loop — and three otherwise, which is what a small
 * phone and a tablet on its side both have room for.
 */
function fitDiorama(room: number, widest: number): { rows: number; width: number } {
  if (dioramaHeight(widest, 4) <= room) return { rows: 4, width: widest };
  let width = widest;
  while (width > 120 && dioramaHeight(width, 3) > room) width -= 6;
  return { rows: 3, width };
}

export function HomeScreen({
  progress,
  onPlay,
  onLevels,
  onDaily,
  onGarage,
  onSettings,
  onHelp,
}: {
  progress: Progress;
  onPlay: () => void;
  onLevels: () => void;
  onDaily: () => void;
  /** The star count opens the garage — somewhere for the stars to go. */
  onGarage: () => void;
  onSettings: () => void;
  onHelp: () => void;
}) {
  const { width, height, tablet, narrow } = useRoom();
  const { region } = bandFor(progress.unlockedLevel);
  const stars = totalStars(progress.stars);
  const short = height < SHORT;
  // On a tablet the page is a phone-width column in the middle of the landscape:
  // a play button stretched across a whole iPad reads as a banner, not a button.
  // A big tablet's column grows a little with it, or the front door is a strip
  // of buttons under a lot of lawn.
  const column = tablet ? Math.min(width, CONTENT_MAX_TABLET, Math.max(CONTENT_MAX, width * 0.62)) : width;
  const logo = Math.min(tablet ? 92 : 76, width * 0.17);
  const heroGap = short ? 4 : 18;
  const diorama = fitDiorama(
    height - TOP_H - heroGap - logo * LOGO_H - TAGLINE_H - WRAP_PAD * 2 - BOTTOM_H,
    tablet ? column - 44 : Math.min(width - 44, 380),
  );

  // The wordmark floats, very gently: the only thing on the page besides the
  // traffic that moves, and it says "this is a toy" before anything else does.
  const bob = useSwing(3600);

  return (
    <View style={styles.page}>
      {/* The world the player has got to: the home screen is where the trip shows. */}
      <Scenery horizon={0.36} region={region} life={short ? SKY_BAND_SHORT : SKY_BAND} />

      <View style={[styles.content, { maxWidth: column }]}>
        <View style={styles.topBar}>
          <View style={styles.chips}>
            <Chip label={`Garage. ${stars} stars`} onPress={onGarage}>
              <Icon name="star" size={24} />
              {`${stars}`}
              {narrow ? null : <Icon name="car" size={26} />}
            </Chip>
            <Chip label={`${progress.hints} hints`}>
              <Icon name="bulb" size={25} />
              {`${progress.hints}`}
            </Chip>
          </View>
          <View style={styles.topRight}>
            <IconButton label="How to play" onPress={onHelp}>
              <HelpGlyph />
            </IconButton>
            <IconButton label="Settings" onPress={onSettings}>
              <Ionicons name="settings-sharp" size={21} color={theme.text} />
            </IconButton>
          </View>
        </View>

        <Animated.View
          style={[styles.hero, { marginTop: heroGap, transform: [{ translateY: between(bob, 0, -6) }] }]}
        >
          <Logo size={logo} />
          <Chip height={32} style={styles.tagline}>
            <Text style={styles.taglineText}>Count the clues · Lay the road</Text>
          </Chip>
        </Animated.View>

        <View style={styles.dioramaWrap}>
          <Diorama
            width={diorama.width}
            rows={diorama.rows}
            paints={fleetById(progress.fleet).paints}
            region={region}
          />
        </View>

        <View style={styles.bottom}>
          {/* The region's own things standing on the hill behind the card, either
              side of the tray — where a short phone has no room to spare. */}
          {height < CORNERS_FROM ? null : (
            <View pointerEvents="none" style={styles.corners}>
              <Foreground region={region} w={column} h={CORNER_FOOT} scale={0.82} />
            </View>
          )}
          <PlayCard progress={progress} onPress={onPlay} />
          <View style={styles.pair}>
            <Tile
              tone="teal"
              title="All levels"
              sub={`${clearedCount(progress)} of ${LEVEL_COUNT} built`}
              art={<Icon name="map" size={narrow ? 26 : 32} />}
              onPress={onLevels}
            />
            <DailyTile progress={progress} onPress={onDaily} />
          </View>
        </View>
      </View>
    </View>
  );
}

/**
 * The single call to action: what pressing it starts, and how far through its
 * region that is, on one raised face — the app's button idiom, grown to hold three
 * lines. The bar counts the region and not the ladder: against six hundred levels a
 * whole evening's play moved it by a hair, and the whole trip is on the map's
 * button below.
 */
function PlayCard({ progress, onPress }: { progress: Progress; onPress: () => void }) {
  const { narrow } = useRoom();
  const level = progress.unlockedLevel;
  const band = bandFor(level);
  const { name } = REGIONS[band.region];
  const levels = bandLevels(band);
  const done = levels.filter((l) => isCleared(progress, l)).length;
  const label = clearedCount(progress) > 0 ? "Continue" : "Play";
  const where = `Level ${level} · ${name} · ${band.size}×${band.size}`;
  return (
    <Block
      tone="primary"
      depth={6}
      label={`${label}. ${where}. ${done} of ${levels.length} built in ${name}`}
      onPress={onPress}
      faceStyle={styles.playCard}
    >
      <View style={[styles.playRow, narrow && styles.playRowNarrow]}>
        <View style={[styles.playGlyph, narrow && styles.playGlyphNarrow]}>
          <Ionicons name="play" size={28} color={theme.accent} style={{ marginLeft: 4 }} />
        </View>
        <View style={styles.playText}>
          <Text style={styles.playLabel}>{label}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.playSub, narrow && styles.playSubNarrow]}>
            {where}
          </Text>
        </View>
      </View>
      <View style={styles.playProgress}>
        <Meter share={done / levels.length} color={theme.gold} groove="rgba(122,45,4,0.32)" height={16} style={{ flex: 1 }} />
        <Text style={styles.progressCount}>
          {done}/{levels.length}
        </Text>
      </View>
    </Block>
  );
}

/** One of the pair under the play card: a picture, a name, and where it stands. */
function Tile({
  tone,
  title,
  sub,
  art,
  label = `${title}. ${sub}`,
  disabled,
  onPress,
  over,
}: {
  tone: Tone;
  title: string;
  sub: string;
  art: React.ReactNode;
  /** What it is called out loud, where that is more than the two lines. */
  label?: string;
  disabled?: boolean;
  onPress: () => void;
  /** Pinned to its corner; see `Block`. */
  over?: (drop: number) => React.ReactNode;
}) {
  const { narrow } = useRoom();
  const ink = { color: disabled ? theme.textDim : tone === "gold" ? theme.text : theme.onAccent };
  return (
    <Block
      tone={tone}
      disabled={disabled}
      dim={false}
      label={label}
      onPress={onPress}
      style={styles.half}
      faceStyle={[styles.tile, narrow && styles.tileNarrow]}
      over={over}
    >
      {art}
      <View style={{ flexShrink: 1 }}>
        <Text numberOfLines={1} style={[styles.tileTitle, ink]}>
          {title}
        </Text>
        <Text numberOfLines={1} style={[styles.tileSub, ink]}>
          {sub}
        </Text>
      </View>
    </Block>
  );
}

/**
 * Today's road, beside the map: what kind of day it is (the weekday says how hard,
 * the size says it at a glance), the streak riding on it, and — once built — that
 * there is nothing more until tomorrow. Locked until the first region is cleared,
 * and says so, so it is something to look forward to rather than a mystery.
 */
function DailyTile({ progress, onPress }: { progress: Progress; onPress: () => void }) {
  const now = useToday();
  const { narrow } = useRoom();
  const locked = progress.unlockedLevel < DAILY_UNLOCK;
  const built = progress.daily.stars[now] !== undefined;
  const streak = locked ? 0 : currentStreak(progress.daily, now);
  const { size } = WEEK[weekday(now)];
  const sub = locked
    ? `Clear level ${DAILY_UNLOCK - 1}`
    : built
      ? "Back tomorrow"
      : `${WEEKDAYS[weekday(now)]} · ${size}×${size}`;
  return (
    <Tile
      // Locked, it wears the map's locked-stop paint rather than a faded gold:
      // gold at 60% over the hills came out olive, which read as broken.
      tone={locked ? "locked" : "gold"}
      title={built ? "Built today!" : "Daily road"}
      sub={sub}
      label={`Daily road. ${built ? "Built today. " : ""}${sub}${streak ? `. ${streak} days in a row` : ""}`}
      disabled={locked}
      onPress={onPress}
      art={
        built ? (
          <Ionicons name="checkmark-circle" size={28} color={theme.text} />
        ) : (
          <Icon name={locked ? "lock" : "calendar"} size={narrow ? 25 : 32} style={locked && styles.asleep} />
        )
      }
      over={(drop) =>
        streak > 0 ? (
          <View style={[styles.streak, { top: drop - 8 }]}>
            <Icon name="flame" size={16} />
            <Text allowFontScaling={false} style={styles.streakText}>
              {streak}
            </Text>
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { flex: 1, width: "100%", alignSelf: "center", paddingHorizontal: PAGE_PAD, paddingTop: 8 },

  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  chips: { flexDirection: "row", gap: 8 },
  topRight: { flexDirection: "row", gap: 10 },

  hero: { alignItems: "center" },
  tagline: { marginTop: 2, paddingHorizontal: 16 },
  taglineText: { fontSize: 16, fontFamily: font.semi, color: theme.text },

  dioramaWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: WRAP_PAD },

  bottom: { marginBottom: 18 },
  corners: { position: "absolute", left: -PAGE_PAD, right: -PAGE_PAD, top: 0 },
  playCard: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 0,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
    ...shadow,
  },
  playRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  playGlyph: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.onAccent,
    alignItems: "center",
    justifyContent: "center",
  },
  playRowNarrow: { gap: 10 },
  playGlyphNarrow: { width: 44, height: 44 },
  playText: { flex: 1 },
  playLabel: { fontSize: 28, fontFamily: font.bold, color: theme.onAccent, letterSpacing: 0.3, lineHeight: 32 },
  playSub: { fontSize: 14.5, fontFamily: font.semi, color: "rgba(255,255,255,0.9)", marginTop: 1 },
  playSubNarrow: { fontSize: 12.5 },
  playProgress: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
  progressCount: { fontSize: 16, fontFamily: font.bold, color: theme.onAccent },

  pair: { flexDirection: "row", gap: 10, marginTop: 12 },
  half: { flex: 1 },
  tile: { height: 58, paddingHorizontal: 10 },
  tileNarrow: { paddingHorizontal: 6, gap: 5 },
  tileTitle: { fontFamily: font.bold, fontSize: 17, lineHeight: 21 },
  tileSub: { fontFamily: font.semi, fontSize: 12.5, lineHeight: 16 },
  asleep: { opacity: 0.75 },
  streak: {
    position: "absolute",
    right: -4,
    flexDirection: "row",
    alignItems: "center",
    gap: 1,
    backgroundColor: theme.text,
    borderRadius: 11,
    paddingHorizontal: 6,
    height: 22,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  streakText: { color: "#FFFFFF", fontSize: 12, fontFamily: font.bold, includeFontPadding: false },
});
