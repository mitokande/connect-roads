// A lesson being played: the tutorial's boards, run through the game's own
// reducer behind a **gate**.
//
// The lessons are data (`tutorial.ts`) and the moves are the game's (`play.ts`),
// so what is taught is what the game does. The gate is all this adds: each step
// accepts only the moves its goal is about, and answers anything else by saying
// so, which the screen turns into the hand showing the gesture again. Nothing can
// be skipped by accident, and nothing can knock a lesson off its script.
//
// Two of the game's rules are softened here, and only here, because a lesson is
// not the place to be punished for learning:
//
//  - **A wrong claim costs no heart.** It is still refused — the square flashes,
//    the board shakes, the same sound plays — and the line says what it *would*
//    have cost, which is how the hearts get taught without taking one.
//  - **A road square can't be crossed out.** That keeps the lesson on its rails,
//    and it is also what lets a lone tap on a square that should be double-tapped
//    be caught and answered with "twice, quickly".

import { isRoadCell, MARK_BLOCKED, MARK_NONE, MARK_ROAD, markAt, withMark } from "./board";
import { boardFor, reduce, type Action, type GameState } from "./play";
import { lessonPuzzle, type Goal, type Lesson } from "./tutorial";
import { same, type Coord } from "./types";

/** Lesson boards get ids past the ladder, so each one "opens" like any other. */
const LESSON_ID = 1000;

/** A lesson's board as it opens. `opening` tells one from the next, for anything watching. */
export function openLesson(lesson: Lesson, opening: number): GameState {
  const puzzle = lessonPuzzle(lesson);
  let marks: Uint8Array | undefined;
  if (lesson.marks) {
    marks = Uint8Array.from(lesson.marks, Number);
  } else if (lesson.claimed) {
    marks = new Uint8Array(puzzle.size * puzzle.size);
    for (const { r, c } of puzzle.path) marks[r * puzzle.size + c] = MARK_ROAD;
  }
  return boardFor(puzzle, LESSON_ID + opening, marks);
}

const mark = (s: GameState, c: Coord) => markAt(s.marks, s.puzzle.size, c.r, c.c);

/** The goal's squares still to do, in the order the lesson lists them. */
export function remaining(goal: Goal, s: GameState): Coord[] {
  if (goal.kind === "claim") return goal.cells.filter((c) => mark(s, c) !== MARK_ROAD);
  if (goal.kind === "cross") return goal.cells.filter((c) => mark(s, c) !== MARK_BLOCKED);
  if (goal.kind === "solve") return s.puzzle.path.filter((c) => mark(s, c) !== MARK_ROAD);
  return [];
}

/** Has this step been done? `next` never is: the player says when they've read it. */
export function isDone(goal: Goal, s: GameState): boolean {
  switch (goal.kind) {
    case "claim":
    case "cross":
      return remaining(goal, s).length === 0;
    case "solve":
      return s.phase !== "deduce";
    case "drive":
      return s.celebrate;
    case "next":
      return false;
  }
}

/** What a touch came to. */
export type Outcome =
  /** The board after a move the step wanted. */
  | { kind: "moved"; state: GameState }
  /** A finger taking hold, or letting go. No move yet, and nothing to say about it. */
  | { kind: "held"; state: GameState }
  /** Refused as the game refuses it, with the heart given back. */
  | { kind: "refused"; state: GameState }
  /** One tap on a square that wants two — or the first half of them. */
  | { kind: "half" }
  /** Not what this step is about: show the gesture again. */
  | { kind: "off" }
  /** Nothing happened, and it isn't worth remarking on. */
  | { kind: "nothing" };

const OFF: Outcome = { kind: "off" };
const NOTHING: Outcome = { kind: "nothing" };

/** One touch on a lesson's board, as the step it is on would have it. */
export function attempt(goal: Goal, s: GameState, a: Action): Outcome {
  switch (a.type) {
    case "GRAB": {
      const state = reduce(s, a);
      // Laying road is its own lesson. Works may be taken hold of on any step:
      // that changes nothing, and only where they are then stretched to is on or
      // off the script.
      if (state.grip?.kind === "road" && goal.kind !== "drive") return OFF;
      return { kind: "held", state };
    }
    case "RELEASE":
      return { kind: "held", state: reduce(s, a) };
    case "DRAG": {
      if (!s.grip) return NOTHING;
      const wanted =
        s.grip.kind === "road" ? goal.kind === "drive" : goal.kind === "claim" || goal.kind === "solve";
      if (!wanted) return OFF;
      const next = reduce(s, a);
      return goal.kind === "claim" && !claimsOnly(goal.cells, s, next) ? OFF : settle(s, next);
    }
    case "TAP":
    case "PAINT":
    case "CLAIM": {
      if (!asks(goal, a.type, a.cell)) return OFF;
      // A road square is never crossed out here. A lone tap on one is the first
      // half of a double tap or a player who hasn't heard of them yet, and only
      // time tells which; a stroke that runs over one simply leaves it be.
      if (a.type !== "CLAIM" && isRoadCell(s.puzzle, a.cell.r, a.cell.c) && mark(s, a.cell) === MARK_NONE) {
        return a.type === "TAP" ? { kind: "half" } : NOTHING;
      }
      return settle(s, reduce(s, a));
    }
    // The ride ending and a flash dying down are the board's own business.
    default:
      return { kind: "held", state: reduce(s, a) };
  }
}

/** Does this goal ask for this kind of mark, here? */
function asks(goal: Goal, type: "TAP" | "PAINT" | "CLAIM", cell: Coord): boolean {
  const listed = (cells: Coord[]) => cells.some((c) => same(c, cell));
  switch (goal.kind) {
    case "claim":
      return type !== "PAINT" && listed(goal.cells);
    case "cross":
      return type !== "CLAIM" && listed(goal.cells);
    case "solve":
      return true;
    default:
      return false;
  }
}

/**
 * On a claim step the works may claim the squares asked for and nothing else — a
 * stretch running on past them is off the script, not a mistake.
 */
function claimsOnly(cells: Coord[], before: GameState, after: GameState): boolean {
  const n = before.puzzle.size;
  const asked = new Set(cells.map((c) => c.r * n + c.c));
  const { wrong } = after;
  if (after.shake > before.shake && wrong && !asked.has(wrong.r * n + wrong.c)) return false;
  return after.marks.every((m, i) => m !== MARK_ROAD || before.marks[i] === MARK_ROAD || asked.has(i));
}

/**
 * A move's result, softened. Whatever a stroke laid or claimed before a bad push
 * stands, as it would in the game; only the heart and the refusal's ✕ are given
 * back.
 */
function settle(before: GameState, after: GameState): Outcome {
  if (after === before) return NOTHING;
  if (after.hearts >= before.hearts) return { kind: "moved", state: after };
  const { wrong, marks } = after;
  return {
    kind: "refused",
    state: {
      ...after,
      hearts: before.hearts,
      refused: before.refused,
      failed: false,
      marks: wrong ? withMark(marks, before.puzzle.size, wrong.r, wrong.c, mark(before, wrong)) : marks,
    },
  };
}
