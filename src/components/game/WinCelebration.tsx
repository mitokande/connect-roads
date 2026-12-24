// The win, built around the board rather than over it.
//
// The road the player drew *is* the reward: the convoy drives it, the light
// runs down it, and the squares it missed grow into a town round it (`Cell`'s
// `town`). A modal card over the top would cover all of that, so the
// celebration comes in pieces dropped into slots `GameScreen` already has — the
// congratulation where the instruction was, the next-level button where the
// tools were, the hearts turning to stars where the hearts already were — and
// only the confetti is an overlay, because it belongs to the whole screen and
// touches nothing.

import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useMemo } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaFrame, useSafeAreaInsets } from "react-native-safe-area-context";

import { currentStreak, isDaily, today } from "../../game/daily";
import { LEVEL_COUNT } from "../../game/levels";
import { MAX_HEARTS } from "../../game/play";
import { haptics } from "../../haptics";
import { between, useArrival, useLoop, useReducedMotion } from "../../motion";
import type { Game } from "../../state/useGame";
import { overlayLift, theme } from "../../theme";
import { Button, IconButton } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { TitleCard } from "./TitleCard";

/**
 * The line under the title: the news, if this win brought any, else what it was.
 * A daily's is its streak, which is the daily's whole point.
 */
function newsOf(game: Game): string {
  if (game.newFleet) return `New paint job: ${game.newFleet.name}!`;
  if (isDaily(game.level)) {
    const streak = currentStreak(game.progress.daily, today());
    return streak > 1 ? `${streak} days in a row!` : "Today's road is built";
  }
  return game.level >= LEVEL_COUNT ? "That's every road built — more soon!" : `Level ${game.level} complete`;
}

/**
 * The congratulation, picked by how the board went. A clean sheet gets its own
 * word, because "no hearts lost and no hints spent" is the only thing here the
 * player can't already read off the screen; a board won on its last heart gets
 * the word the player is already thinking.
 */
export function WinTitle({ game }: { game: Game }) {
  useEffect(() => haptics.win(), []);
  const perfect = game.hearts === MAX_HEARTS && game.hintsUsed === 0;
  return (
    <TitleCard color={theme.gold} size={44} under={newsOf(game)}>
      {perfect ? "FLAWLESS!" : game.hearts === 1 ? "PHEW!" : "WELL DONE!"}
    </TitleCard>
  );
}

/**
 * What to do next, in the slot the tools were using. The next level is the big
 * one and it is named rather than labelled "Next" — a number is a place, and the
 * ladder is the thing the player is climbing. Replay and the map sit either side:
 * available, not offered.
 */
export function WinActions({
  game,
  onExit,
  onNext,
}: {
  game: Game;
  onExit: () => void;
  /** Open the next level — through the app, which may have a trick to show first. */
  onNext: () => void;
}) {
  // After a daily, the next board is wherever the road trip was left.
  const daily = isDaily(game.level);
  const next = daily ? game.progress.unlockedLevel : game.level + 1;
  const rise = useArrival(0, { friction: 6, tension: 80, delay: 500 });
  return (
    <Animated.View style={[styles.actions, { opacity: rise, transform: [{ translateY: between(rise, 30, 0) }] }]}>
      <IconButton size={52} label="Play this board again" onPress={game.retry}>
        <Ionicons name="refresh" size={25} color={theme.text} />
      </IconButton>
      {next > LEVEL_COUNT ? (
        <Button label="Road trip" size="lg" onPress={onExit} />
      ) : (
        <Button
          label={`Level ${next}`}
          size="lg"
          onPress={onNext}
          icon={<Icon name="car" size={34} style={{ marginVertical: -4 }} />}
        />
      )}
      <IconButton size={52} label={daily ? "Home" : "Map"} onPress={onExit}>
        <Icon name={daily ? "cottage" : "map"} size={34} />
      </IconButton>
    </Animated.View>
  );
}

const CONFETTI_COLORS = [theme.accent, theme.good, theme.gold, theme.danger, "#8E6CF0", "#3FA7F5"];
const BITS = 34;
const FALL_MS = 3200;

/**
 * Scraps of paper falling over the whole screen, on a loop. It sits above
 * everything and takes no touches, so the board underneath is still readable and
 * the buttons still press. The loop matters: a single burst ends in a bare
 * screen a couple of seconds later, which reads as the celebration breaking
 * rather than finishing. Each scrap has faded out by the end of its fall, so the
 * restart has nothing to jump. It starts above the glass, not above the notch: a
 * scrap waiting its turn just under the notch hangs there in plain sight.
 */
export function WinConfetti() {
  const { width, height } = useSafeAreaFrame();
  const above = useSafeAreaInsets().top + 20;
  const drift = useLoop(FALL_MS);
  const still = useReducedMotion();

  const bits = useMemo(
    () =>
      Array.from({ length: BITS }, (_, i) => ({
        key: i,
        x: Math.random() * width,
        size: 7 + Math.random() * 8,
        round: i % 4 === 0,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        delay: Math.random() * 0.45,
        spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
        sway: (Math.random() - 0.5) * 100,
      })),
    [width],
  );

  if (still) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, overlayLift]}>
      {bits.map((b) => {
        const t = drift.interpolate({ inputRange: [b.delay, 1], outputRange: [0, 1], extrapolate: "clamp" });
        return (
          <Animated.View
            key={b.key}
            style={{
              position: "absolute",
              left: b.x,
              top: -above,
              width: b.size,
              height: b.round ? b.size : b.size * 0.5,
              borderRadius: b.round ? b.size / 2 : 2,
              backgroundColor: b.color,
              opacity: t.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, height + 20] }) },
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, b.sway] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${b.spin}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", alignItems: "center", gap: 18 },
});
