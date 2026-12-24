// The board's pointing fingers: rings that breathe round the square, or the clue,
// that matters next.

import { Animated, View } from "react-native";

import type { Coord } from "../../game/types";
import { between, useSwing } from "../../motion";
import { theme } from "../../theme";

const HEAD_MS = 1300;
const HINT_MS = 1040;

/** A square's ring: inset from the cell, and rounded with it. */
const round = (at: Coord, cell: number, inset: number, corner: number) => ({
  position: "absolute" as const,
  left: at.c * cell + inset,
  top: at.r * cell + inset,
  width: cell - inset * 2,
  height: cell - inset * 2,
  borderRadius: cell * corner,
});

/**
 * A square lit up on the lawn, under whatever stands on it: where the next road
 * goes, or the square a lesson is about — or, in red, a claim just refused.
 */
export function LitSquare({ at, cell, wrong = false }: { at: Coord; cell: number; wrong?: boolean }) {
  return (
    <View
      pointerEvents="none"
      style={{ ...round(at, cell, cell * 0.03, 0.2), backgroundColor: wrong ? theme.cellWrong : theme.cellHot }}
    />
  );
}

/**
 * A ring breathing round the square where the next road goes. The tint under it
 * (`LitSquare`) says *where*; the movement says *now* — it is the only
 * thing on an untouched board that moves, so the eye goes there first.
 */
export function HeadRing({ at, cell }: { at: Coord; cell: number }) {
  const beat = useSwing(HEAD_MS);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        ...round(at, cell, Math.max(2, cell * 0.05), 0.22),
        borderWidth: Math.max(2.5, cell * 0.06),
        borderColor: theme.onDark,
        opacity: between(beat, 0.95, 0.35),
        transform: [{ scale: between(beat, 0.94, 1.02) }],
      }}
    />
  );
}

/**
 * A hint's finger: an orange ring round each square the hint is about, and round
 * the clue its reason rests on (`ClueRing`). Orange is the palette's "the next
 * thing to do", and it is deliberately not the head's white — half the squares a
 * hint rings are *empty* ones, and "a hint is on about this square" must never
 * read as "the road goes here".
 */
export function PointRing({ at, cell }: { at: Coord; cell: number }) {
  const beat = useSwing(HINT_MS);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        ...round(at, cell, Math.max(1.5, cell * 0.03), 0.24),
        borderWidth: Math.max(3, cell * 0.075),
        borderColor: theme.accent,
        opacity: between(beat, 1, 0.55),
        transform: [{ scale: between(beat, 1, 0.9) }],
      }}
    />
  );
}

export function ClueRing({ badge }: { badge: number }) {
  const beat = useSwing(HINT_MS);
  const d = badge + 12;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: d,
        height: d,
        borderRadius: d / 2,
        borderWidth: 3,
        borderColor: theme.accent,
        opacity: between(beat, 1, 0.55),
        transform: [{ scale: between(beat, 1, 0.88) }],
      }}
    />
  );
}
