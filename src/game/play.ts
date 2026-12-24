// A board in play: everything that can happen to one, as a pure reducer.
//
// `board.ts` owns what is *legal*; this module owns *when* those rules are
// consulted and what it costs to be wrong. It knows nothing of React, storage or
// touch, which is what lets `npm test` play whole boards through the very code
// the player's finger drives — and lets the tutorial teach through it.
//
// Two decisions are load-bearing:
//
// **A claim is checked, a cross is not.** Double-tapping a cell that has no
// road is refused and costs a heart, so a ✓ on the board is always true and the
// road can trust the claimed set completely. Crossing out is free and
// unchecked — it is note-taking, and charging for notes would make the game's
// most repeated move feel like a gamble.
//
// There are three ways to claim and they cost the same: the double tap,
// dragging the road into a square nothing is known about, and stretching road
// works out of a claim by dragging from it. `refuse` is shared between them so
// that can't drift — a claim that is cheaper by one route would make that route
// the only one worth using.
//
// **Losing the last heart doesn't wipe the board, and doesn't give the answer
// away either.** `failed` locks input and leaves the grid exactly as the player
// built it — every claim, every cross, still there to look at. It used to draw
// the solution dimmed underneath as well, and that was the puzzle handing over
// the one thing it exists to withhold: a loss became a free look at the answer,
// so the cheapest way past a hard board was to spend three hearts on purpose,
// read the route off the grid, and hit *Try again*. Nothing else in the game
// ever shows a square the player hasn't earned — a refused claim reports only
// that one square, and a hint costs stock — so the board must not either.
//
// What's left is still worth the moment: the marks that lost the board are the
// evidence of where the reasoning went wrong, and re-reading them against the
// clues is the same act the puzzle was asking for all along.
//
// **A lost board can be brought back once, for a video** (`REVIVE`). It comes
// back with one heart, not three: the stars are the hearts left at the win, so a
// revived board can still be won but never cleanly, and a second loss on it is
// final. What it does *not* do is reveal anything — the board returns exactly as
// it was lost, the refused claim's ✕ included.

import {
  connectComplete,
  connectStep,
  crossOutRest,
  deductionComplete,
  grabsRoad,
  initialMarks,
  isGiven,
  isRoadCell,
  MARK_BLOCKED,
  MARK_NONE,
  MARK_ROAD,
  markAt,
  onSettledLine,
  paveStep,
  stretchStep,
  sweepSettled,
  withMark,
  type Marks,
} from "./board";
import { dailyPuzzle, dayOf, isDaily } from "./daily";
import { deductionTip, routeTip, type Tip } from "./hint";
import { puzzleForLevel } from "./levels";
import { restoreBoard, worthKeeping, type SavedBoard } from "./save";
import { same, type Coord, type Puzzle } from "./types";

export const MAX_HEARTS = 3;
/** Times one board may be brought back from a loss by a video. */
export const REVIVES_PER_BOARD = 1;

export type Phase = "deduce" | "connect" | "won";

/**
 * What the finger that is down has hold of.
 *
 * Reducer state rather than the touch handler's, because only the reducer knows
 * how far a drag got and what it cost. Touch events arrive faster than the
 * screen redraws, so a handler deciding from what it last *rendered* could wind
 * the road back from a route that had already moved on, or go on pushing after a
 * push that cost a heart. Held here, a refused claim lets go (`refuse`) before
 * the next event is even looked at, and one careless flick can spend one heart,
 * never three.
 *
 * A gesture, not a fact about the board: never saved, and dropped on `RELEASE`.
 */
export type Grip =
  /** The road's moving end follows the finger. */
  | { kind: "road" }
  /** Road works stretched out of a claim, and the square they have reached. */
  | { kind: "works"; at: Coord };

export type GameState = {
  /** Which board this is. The tutorial's lessons use ids past the ladder. */
  level: number;
  puzzle: Puzzle;
  marks: Marks;
  route: Coord[];
  phase: Phase;
  hearts: number;
  failed: boolean;
  /** The car is running; the win card waits for it. */
  riding: boolean;
  celebrate: boolean;
  /** Cell to flash red — a refused claim. */
  wrong: Coord | null;
  /**
   * The hint on screen: what it says, and what it is pointing at. Up until the
   * player does something other than act on it (`followTip`).
   */
  tip: Tip | null;
  /** Bumped whenever the board should shake. */
  shake: number;
  hintsUsed: number;
  /** Times this board has been brought back from a loss (`REVIVE`). */
  revived: number;
  /** Squares a refused claim has proved empty, as `r * size + c` (see `proven`). */
  refused: readonly number[];
  grip: Grip | null;
};

export type Action =
  /** A board for a level: the one left unfinished there, if `saved` holds up, else fresh. */
  | { type: "NEW"; level: number; saved?: SavedBoard }
  | { type: "TAP"; cell: Coord }
  | { type: "CLAIM"; cell: Coord }
  | { type: "PAINT"; cell: Coord; value: number }
  /** A finger down on something that can be dragged: the road, or a claim (`gripAt`). */
  | { type: "GRAB"; cell: Coord }
  /** The finger that grabbed is now over this cell. */
  | { type: "DRAG"; target: Coord }
  | { type: "RELEASE" }
  | { type: "HINT" }
  /** A lost board back in play with one heart — paid for with a video. */
  | { type: "REVIVE" }
  | { type: "RIDE_DONE" }
  | { type: "CLEAR_FLASH" };

/** A board by id: a ladder level, or a day's daily road (`DAILY_BASE + day`). */
export function freshBoard(level: number): GameState {
  return boardFor(isDaily(level) ? dailyPuzzle(dayOf(level)) : puzzleForLevel(level), level);
}

/**
 * A fresh board for any puzzle, not only a level's. `marks` lets the tutorial
 * open a board part-solved; the phase is read off them like anywhere else, and a
 * line they already fill is swept like anywhere else (`sweepSettled`) — a board
 * whose terminal meets a 1 opens with the rest of that line crossed.
 */
export function boardFor(puzzle: Puzzle, level: number, marks?: Marks): GameState {
  const m = sweepSettled(puzzle, marks ?? initialMarks(puzzle));
  return {
    level,
    puzzle,
    marks: m,
    route: [],
    phase: deductionComplete(puzzle, m) ? "connect" : "deduce",
    hearts: MAX_HEARTS,
    failed: false,
    riding: false,
    celebrate: false,
    wrong: null,
    tip: null,
    shake: 0,
    hintsUsed: 0,
    revived: 0,
    refused: [],
    grip: null,
  };
}

/** Still being played: neither lost nor won. */
export const inPlay = (state: GameState): boolean => !state.failed && state.phase !== "won";

/** In play, and with something on it a player would mind losing. */
export const hasWork = (state: GameState): boolean => inPlay(state) && worthKeeping(state, MAX_HEARTS);

/** A lost board that a video may still bring back. */
export const canRevive = (state: GameState): boolean =>
  state.failed && state.revived < REVIVES_PER_BOARD;

/**
 * What a finger put down on `cell` takes hold of, if anything — the one question
 * that keeps the two gestures from fighting over a square.
 *
 * Road first, at any point in the board: a touch on the drawn road, or on the
 * entry before there is one (`grabsRoad`). Once the deduction is finished there
 * are no marks left to make, so any touch may extend the road. Any other square
 * known to carry road — a claim, or a printed piece, which is one the board
 * made — takes hold of the works. Everything else is a square to mark.
 */
export function gripAt(
  { puzzle, marks, route, phase }: Pick<GameState, "puzzle" | "marks" | "route" | "phase">,
  cell: Coord,
): Grip["kind"] | null {
  if (phase === "won") return null;
  if (phase === "connect" || grabsRoad(puzzle, route, cell)) return "road";
  return markAt(marks, puzzle.size, cell.r, cell.c) === MARK_ROAD ? "works" : null;
}

/**
 * Marks after a change, plus what that change settles: any line it filled has
 * the rest of its squares crossed out (`sweepSettled`), and the phase it may
 * have unlocked.
 *
 * Every change comes through here, so the sweep can't be missed by one route to
 * a claim — a double tap, a push, a hint. It also means a full line's ✕ can't be
 * rubbed out: a tap takes one off and the sweep puts it straight back. That is
 * the claim's rule over again — the square is proved, and a mark that can only
 * be true has nothing to gain from coming off.
 *
 * The road needs no looking after here. Claims only ever accumulate — nothing
 * takes one back (see `TAP`) — so a square the road stands on can't stop being
 * claimed underneath it, and every cell of the route stays one `connectStep`
 * would accept.
 */
function settle(state: GameState, changed: Marks): GameState {
  const marks = sweepSettled(state.puzzle, changed);
  const phase: Phase = deductionComplete(state.puzzle, marks) ? "connect" : "deduce";
  return { ...state, marks, phase };
}

/** The board with one square marked, and whatever that settles. */
const marked = (state: GameState, { r, c }: Coord, value: number): GameState =>
  settle(state, withMark(state.marks, state.puzzle.size, r, c, value));

/**
 * A claim the board refuses: a heart, and the square crossed out instead. Shared
 * by the three ways of claiming — a double tap, a road pushed into an unknown
 * square, and works stretched into one — because they are the same commitment
 * and must cost the same.
 */
function refuse(state: GameState, cell: Coord): GameState {
  const hearts = state.hearts - 1;
  return {
    ...marked(state, cell, MARK_BLOCKED),
    refused: [...state.refused, cell.r * state.puzzle.size + cell.c],
    hearts,
    failed: hearts <= 0,
    wrong: cell,
    shake: state.shake + 1,
    // A refusal ends the drag it came from: lifting the finger is the pause that
    // stops one flick spending all three hearts.
    grip: null,
  };
}

/**
 * The route just drawn, and the win it may have completed.
 *
 * Winning also crosses out whatever is left unmarked (`crossOutRest`): a finished
 * route means the deduction is finished too, so the last empties are already
 * proved and the grid may as well say so. That needs no policing — a complete
 * route is `roadTotal` distinct claimed cells, and claims are checked, so every
 * road cell must have been found to draw it.
 */
function laid(state: GameState, route: Coord[]): GameState {
  if (connectComplete(state.puzzle, route)) {
    return { ...state, route, marks: crossOutRest(state.marks), phase: "won", riding: true, grip: null };
  }
  return { ...state, route };
}

/**
 * The road's end taken to where the finger is, one step at a time.
 *
 * Dragging back onto a square the road already runs through winds it in to
 * there; anything else pays more road out. A step onto an unknown square is a
 * claim, so this is where the two halves of the game meet: it can lay road, find
 * road, or cost a heart.
 */
function dragRoad(state: GameState, target: Coord): GameState {
  // Nothing drawn yet: the road begins when the finger reaches the entry.
  if (state.route.length === 0) {
    const start = connectStep(state.puzzle, state.marks, state.route, target);
    return start ? laid(state, start) : state;
  }
  const on = state.route.findIndex((c) => same(c, target));
  if (on >= 0) {
    return on < state.route.length - 1 ? laid(state, state.route.slice(0, on + 1)) : state;
  }
  let s = state;
  // Each square on the way costs at most two passes: the claim, then the step.
  for (let guard = 0; guard < 4 * s.puzzle.size && s.phase !== "won"; guard++) {
    const step = paveStep(s.puzzle, s.marks, s.route, target);
    if (!step) break;
    if (step.kind === "move") {
      s = laid(s, step.route);
    } else {
      // A wrong push stops the road where it stands — the square it tried is
      // now crossed out, and the shake is the answer to the gesture.
      if (!isRoadCell(s.puzzle, step.cell.r, step.cell.c)) return refuse(s, step.cell);
      s = marked(s, step.cell, MARK_ROAD);
    }
  }
  return s;
}

/**
 * Road works stretched to where the finger is: the road's push without the road
 * (`stretchStep`) — free across what is already claimed, a claim, and a heart if
 * it is wrong, into the unknown.
 */
function dragWorks(state: GameState, from: Coord, target: Coord): GameState {
  let s = state;
  let at = from;
  for (let guard = 0; guard < 2 * s.puzzle.size; guard++) {
    const step = stretchStep(s.puzzle, s.marks, at, target);
    if (!step) break;
    if (step.kind === "claim") {
      if (!isRoadCell(s.puzzle, step.cell.r, step.cell.c)) return refuse(s, step.cell);
      s = marked(s, step.cell, MARK_ROAD);
      // The claim that finds the last road square ends the deduction, and with
      // it anything left to stretch into.
      if (s.phase !== "deduce") return { ...s, grip: null };
    }
    at = step.cell;
  }
  return same(at, from) ? s : { ...s, grip: { kind: "works", at } };
}

/**
 * A hint stays up while the player is acting on it — crossing out the squares it
 * points at, one by one — and goes the moment they do anything else. A reason
 * that lingered after the board had moved on would be explaining a board that
 * isn't there any more. Only the board moving on counts: a finger put down on
 * the road, or lifted off it, has changed nothing.
 */
function followTip(before: GameState, after: GameState): GameState {
  const { tip } = before;
  if (!tip || !after.tip) return after;
  if (after.marks === before.marks && after.route === before.route) return after;
  if (after.route === before.route) {
    const n = after.puzzle.size;
    const pointed = new Set(tip.point.map(({ r, c }) => r * n + c));
    const onTip = after.marks.every((m, i) => m === before.marks[i] || pointed.has(i));
    const open = tip.point.some(({ r, c }) => markAt(after.marks, n, r, c) === MARK_NONE);
    if (onTip && open) return after;
  }
  return { ...after, tip: null };
}

/**
 * The rules of a board in play. The tutorial runs its lessons through this very
 * reducer — gated, but never re-implemented — so what it teaches can't drift
 * from what the game does.
 */
export function reduce(state: GameState, action: Action): GameState {
  const next = apply(state, action);
  return next === state || action.type === "HINT" ? next : followTip(state, next);
}

function apply(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "NEW": {
      const fresh = freshBoard(action.level);
      const back = action.saved ? restoreBoard(fresh.puzzle, action.saved, MAX_HEARTS) : null;
      if (!back) return fresh;
      // Through `boardFor` like any board, so the phase is read off the restored
      // marks rather than trusted from anywhere.
      return {
        ...boardFor(fresh.puzzle, action.level, back.marks),
        route: back.route,
        hearts: back.hearts,
        hintsUsed: back.hintsUsed,
        revived: back.revived,
        refused: back.refused,
      };
    }

    case "TAP": {
      if (!markable(state, action.cell)) return state;
      const now = markAt(state.marks, state.puzzle.size, action.cell.r, action.cell.c);
      return marked(state, action.cell, now === MARK_NONE ? MARK_BLOCKED : MARK_NONE);
    }

    case "PAINT": {
      if (!markable(state, action.cell)) return state;
      const now = markAt(state.marks, state.puzzle.size, action.cell.r, action.cell.c);
      return now === action.value ? state : marked(state, action.cell, action.value);
    }

    case "CLAIM":
      if (!markable(state, action.cell)) return state;
      // A refused claim leaves the cell crossed out: it *is* now known to be
      // empty, and paying a heart for nothing would be worse than the mistake.
      return isRoadCell(state.puzzle, action.cell.r, action.cell.c)
        ? marked(state, action.cell, MARK_ROAD)
        : refuse(state, action.cell);

    case "GRAB": {
      const kind = inPlay(state) ? gripAt(state, action.cell) : null;
      if (kind === null) return state.grip ? { ...state, grip: null } : state;
      if (kind === "works") return { ...state, grip: { kind, at: action.cell } };
      const held: GameState = { ...state, grip: { kind } };
      // Taking hold of the road is not itself a move: putting a finger down on a
      // drawn cell leaves the road exactly where it is, and only dragging back
      // off it rubs anything out. A touch anywhere else takes the step, if it is
      // a legal one.
      if (state.route.some((c) => same(c, action.cell))) return held;
      const next = connectStep(state.puzzle, state.marks, state.route, action.cell);
      return next ? laid(held, next) : held;
    }

    case "DRAG":
      if (!state.grip || !inPlay(state)) return state;
      return state.grip.kind === "road"
        ? dragRoad(state, action.target)
        : dragWorks(state, state.grip.at, action.target);

    case "RELEASE":
      return state.grip ? { ...state, grip: null } : state;

    case "HINT": {
      // A hint is a reason, not just an answer — see `hint.ts`.
      if (!inPlay(state)) return state;
      if (state.phase === "connect") {
        const next = routeTip(state.puzzle, state.route);
        if (!next) return state;
        // Through `laid` like every other way of finishing, so a hint that lays
        // the last piece wins the board on exactly the same terms.
        return laid({ ...state, tip: next.tip, hintsUsed: state.hintsUsed + 1 }, next.route);
      }
      const tip = deductionTip(state.puzzle, state.marks, state.route);
      if (!tip) return state;
      let marks = state.marks;
      for (const { r, c } of tip.claim) marks = withMark(marks, state.puzzle.size, r, c, MARK_ROAD);
      const next = settle(state, marks);
      return {
        ...next,
        // A hint that finds the last road square has better news than its
        // reason: the board has changed phase, and the banner is for that.
        tip: next.phase === "deduce" ? tip : null,
        hintsUsed: state.hintsUsed + 1,
      };
    }

    case "REVIVE":
      if (!canRevive(state)) return state;
      return { ...state, failed: false, hearts: 1, revived: state.revived + 1, wrong: null };

    case "RIDE_DONE":
      return state.riding ? { ...state, riding: false, celebrate: true } : state;

    case "CLEAR_FLASH":
      return state.wrong ? { ...state, wrong: null } : state;
  }
}

/**
 * Can this square take a mark? Not once the deduction is over, not on anything
 * the board printed — and never on a claim.
 *
 * A claim is permanent. It was checked when it went down, so it is true, and
 * taking it back could only ever lose something — a verified square, and the
 * road standing on it. A tap is also the most careless touch there is, and a
 * claimed square is exactly where a player prods while reading the road through
 * it; that tap must not quietly unpick their work.
 */
function markable(state: GameState, { r, c }: Coord): boolean {
  return (
    !state.failed &&
    state.phase === "deduce" &&
    !isGiven(state.puzzle, r, c) &&
    markAt(state.marks, state.puzzle.size, r, c) !== MARK_ROAD &&
    !proven(state, { r, c })
  );
}

/**
 * Is this ✕ one the board itself stands behind — the rest of a full line, or the
 * square of a claim it has already refused?
 *
 * Such a ✕ can only be true, so it can't be rubbed out, and claiming the square
 * again costs nothing: the player is being shown the answer. Without this a
 * nervous run of taps on one wrong square was two double taps, and cost two
 * hearts for one mistake.
 */
function proven({ puzzle, marks, refused }: GameState, cell: Coord): boolean {
  return refused.includes(cell.r * puzzle.size + cell.c) || onSettledLine(puzzle, marks, cell);
}
