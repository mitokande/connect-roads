// Every touch the game understands, read off one PanResponder on the grid.
//
// One responder rather than a pressable per square, because three of the four
// gestures are *strokes* — crossing out a row, drawing the road, stretching the
// works — and a stroke can't be assembled out of independent button presses. The
// squares take no touches of their own, so the grid always owns them, and the
// grant records where the grid is on the page (page minus location), so later
// moves resolve to a square without measuring anything.
//
// It says what the finger is doing and decides nothing. What a touch takes hold
// of is `gripAt`, and how far a drag gets and what it costs is the reducer's
// (`GRAB`, `DRAG`): touches arrive faster than the screen redraws, so anything
// decided from here would be decided from a board that has already moved on.
//
// **Double tap is optimistic**: the first tap applies its ✕ at once and the
// second *replaces* it with a claim. Waiting out the double-tap window before
// showing anything would put ~250ms of lag on the single most repeated action in
// the game; taking it back is invisible by comparison.

import { useMemo, useRef } from "react";
import { PanResponder, type GestureResponderHandlers } from "react-native";

import { isGiven, MARK_BLOCKED, MARK_NONE, markAt } from "../../game/board";
import { gripAt, type GameState } from "../../game/play";
import { same, type Coord } from "../../game/types";

const DOUBLE_TAP_MS = 280;
/** How far, in squares, a finger on a claim travels before the works stretch. */
const STRETCH_SLOP = 0.4;

export type BoardTouch = {
  onTap: (cell: Coord) => void;
  onClaim: (cell: Coord) => void;
  /** A stroke has crossed onto this square, marking as it goes. */
  onPaint: (cell: Coord, value: number) => void;
  /** A finger down on something that can be dragged — the road, or a claim. */
  onGrab: (cell: Coord) => void;
  /** And where that finger has got to. */
  onDrag: (target: Coord) => void;
  onRelease: () => void;
};

type Live = BoardTouch &
  Pick<GameState, "puzzle" | "marks" | "route" | "phase"> & {
    /** Cell size in px. */
    cell: number;
    /** The board is over, or not ready: touches do nothing. */
    locked?: boolean;
  };

type Gesture =
  | { kind: "none" }
  /** Marking every square it crosses the way the first one went. */
  | { kind: "paint"; value: number }
  /** Dragging whatever the reducer took hold of; `slop` px before it counts. */
  | { kind: "drag"; slop: number };

const NONE: Gesture = { kind: "none" };

export function useBoardTouch(now: Live): GestureResponderHandlers {
  // The responder is created once and would otherwise keep the first render's
  // props for the life of the board.
  const live = useRef(now);
  live.current = now;

  return useMemo(() => {
    let gesture = NONE;
    /** The grid's top-left, in page space. */
    let origin = { x: 0, y: 0 };
    /** Where the finger last was, in the grid's px, and the square that made. */
    let from = { x: 0, y: 0 };
    let last: Coord | null = null;
    let tapped: { cell: Coord; at: number } | null = null;

    const cellAt = (x: number, y: number): Coord | null => {
      const { cell, puzzle } = live.current;
      const c = Math.floor(x / cell);
      const r = Math.floor(y / cell);
      return r >= 0 && c >= 0 && r < puzzle.size && c < puzzle.size ? { r, c } : null;
    };

    const lift = () => {
      if (gesture.kind === "drag") live.current.onRelease();
      gesture = NONE;
      last = null;
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,

      onPanResponderGrant: (e) => {
        const { locationX: x, locationY: y, pageX, pageY } = e.nativeEvent;
        const { puzzle, marks, cell, locked, onTap, onClaim, onGrab } = live.current;
        origin = { x: pageX - x, y: pageY - y };
        from = { x, y };
        gesture = NONE;
        const at = cellAt(x, y);
        last = at;
        if (!at || locked) return;

        const grip = gripAt(live.current, at);
        if (grip) {
          // A claim is where a player prods while reading the road through it, and
          // a prod that wobbles over the edge into the next square must not claim
          // it: the works only stretch once the finger has really set off.
          gesture = { kind: "drag", slop: grip === "works" ? cell * STRETCH_SLOP : 0 };
          tapped = null;
          onGrab(at);
          return;
        }
        // Nothing left to mark once the road is all found; scenery never was.
        if (live.current.phase !== "deduce" || isGiven(puzzle, at.r, at.c)) return;

        const t = Date.now();
        if (tapped && same(tapped.cell, at) && t - tapped.at < DOUBLE_TAP_MS) {
          tapped = null;
          onClaim(at);
          return;
        }
        tapped = { cell: at, at: t };
        // A stroke continues whatever its first tap is about to do — and never
        // rubs out a claim it crosses (`PAINT`), which is hard-won and easy to
        // swipe over.
        const blank = markAt(marks, puzzle.size, at.r, at.c) === MARK_NONE;
        gesture = { kind: "paint", value: blank ? MARK_BLOCKED : MARK_NONE };
        onTap(at);
      },

      onPanResponderMove: (_e, { moveX, moveY, dx, dy, numberActiveTouches }) => {
        // A second finger — a thumb resting on the glass — drags the reported
        // point off to somewhere between the two, which is nowhere the player is
        // pointing. The stroke waits until there is one again.
        if (gesture.kind === "none" || numberActiveTouches > 1) return;
        if (gesture.kind === "drag" && Math.hypot(dx, dy) < gesture.slop) return;
        const to = { x: moveX - origin.x, y: moveY - origin.y };
        const was = from;
        from = to;
        const at = cellAt(to.x, to.y);
        if (at && last && same(at, last)) return;
        tapped = null; // a stroke is not the first half of a double tap
        if (gesture.kind === "drag") {
          if (!at) return;
          last = at;
          live.current.onDrag(at);
          return;
        }
        // A quick swipe is reported only every few squares, and a row crossed out
        // with gaps in it is a row to go back over: mark what the finger passed
        // over on the way, not only where it was seen.
        const steps = Math.ceil(Math.hypot(to.x - was.x, to.y - was.y) / (live.current.cell / 4));
        for (let i = 1; i <= steps; i++) {
          const over = cellAt(was.x + ((to.x - was.x) * i) / steps, was.y + ((to.y - was.y) * i) / steps);
          if (!over || (last && same(over, last))) continue;
          last = over;
          live.current.onPaint(over, gesture.value);
        }
      },

      onPanResponderRelease: lift,
      onPanResponderTerminate: lift,
    }).panHandlers;
  }, []);
}
