// The one instruction that matters right now, above the board.
//
// It is deliberately a *phase* line rather than a tip feed. There are only two
// things to know — claim the road squares, and draw the route through them — and
// although the road may be laid from the first move, the moment the last square
// is claimed is the moment the board changes character: nothing is left to deduce
// and the whole route is drawable. The banner earns its space by marking that.
//
// A hint's reason takes the instruction's place while it is up: the banner is for
// the one thing that matters, and while a hint is being followed, that is the hint.

import { Animated, StyleSheet, useWindowDimensions, View } from "react-native";

import type { GameState } from "../../game/play";
import { useHop } from "../../motion";
import { font, theme } from "../../theme";
import { Icon } from "../ui/Icon";
import { Paper } from "../ui/Paper";
import { MAX_FONT_SCALE, RichText } from "../ui/Text";

/** Two lines, broken by hand: one sentence per gesture. Left to wrap, it broke wherever the width said. */
const DEDUCE = "*Double tap* where the road must go\n*Tap* or *swipe* to rule a square out";

type Line = { say: string; tone?: "bad" | "good"; hint?: boolean };

function lineFor({ failed, phase, tip, route }: Pick<GameState, "failed" | "phase" | "tip" | "route">): Line {
  // The sheet below has said what happened. This is about the board between them.
  if (failed) return { say: "Your marks are all still here", tone: "bad" };
  if (phase === "won") return { say: "Green light — go!", tone: "good" };
  if (tip) return { say: tip.say, hint: true };
  if (phase === "deduce") return { say: DEDUCE };
  return {
    say: route.length
      ? "Every piece found! *Drag* the road on to the flag"
      : "Every piece found! *Drag* from the start line to lay the road",
  };
}

/**
 * The banner's box: two lines at the size the phone sets type, and the paper round
 * them. `GameScreen` holds it open whatever is in it, so a hint coming and going
 * never jogs the board.
 */
export const bannerBox = (fontScale: number) => 28 + 44 * Math.min(fontScale, MAX_FONT_SCALE);

const PAD = 16;
const BULB = 30;
const BULB_GAP = 9;
/** How wide this type runs, a letter, in its own size — a little over, to be safe. */
const LETTER = 0.48;
/** Two lines hold this much of two lines' width: words don't break where it would suit. */
const FILL = 1.8;

/**
 * As large as the line can be set and stay inside the box. Most are two lines at full
 * size; the longest hints are a size or two down, and on the narrowest phone they
 * take a third line, set close, rather than go too small to read.
 */
function typeFor(say: string, room: number) {
  const run = say.replaceAll("*", "").length * LETTER;
  const size = [16, 15, 14].find((s) => run * s <= room * FILL);
  return size ? { size, line: size * 1.375, pad: 11 } : { size: 14, line: 17, pad: 8 };
}

export function Banner({ game, width }: { game: GameState; width: number }) {
  const line = lineFor(game);
  const hop = useHop(line.say);
  const scale = Math.min(useWindowDimensions().fontScale, MAX_FONT_SCALE);
  const room = width - PAD * 2 - (line.hint ? BULB + BULB_GAP : 0);
  const type = line.say === DEDUCE ? typeFor("", room) : typeFor(line.say, room / scale);
  const ink = line.tone && { color: line.tone === "bad" ? theme.dangerDark : theme.goodDark };
  return (
    <Animated.View style={{ transform: [{ scale: hop }] }}>
      <Paper style={{ paddingHorizontal: PAD, paddingVertical: type.pad }}>
        <View style={styles.row}>
          {line.hint ? <Icon name="bulb" size={BULB} /> : null}
          {/* Read out as it changes: for a player who can't see the board move, this
              line is where the game says what just happened. */}
          <RichText accessibilityLiveRegion="polite" style={[styles.say, { fontSize: type.size, lineHeight: type.line }, ink]}>
            {line.say}
          </RichText>
        </View>
      </Paper>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: BULB_GAP },
  say: {
    flexShrink: 1,
    fontFamily: font.medium,
    color: theme.text,
    textAlign: "center",
  },
});
