// The tutorial's gate: every lesson can be finished by doing what it says, and
// no amount of doing anything else can break one.

import { isGiven, isRoadCell, MARK_BLOCKED, MARK_NONE, MARK_ROAD, markAt } from "../board";
import { mulberry32 } from "../generator";
import { attempt, isDone, openLesson, remaining } from "../lesson";
import { gripAt, reduce, type Action, type GameState } from "../play";
import { LESSONS, TECHNIQUES, type Goal, type Lesson } from "../tutorial";
import type { Coord } from "../types";
import { check } from "./harness";

const courses: { name: string; lessons: Lesson[] }[] = [
  { name: "lesson", lessons: LESSONS },
  ...TECHNIQUES.map((t) => ({ name: t.id, lessons: t.lessons })),
];

/** The moves a step's hand demonstrates, as the actions a finger makes of them. */
function script(goal: Goal, s: GameState): Action[] {
  const todo = remaining(goal, s);
  switch (goal.kind) {
    case "claim":
    case "solve":
      return todo.flatMap((cell): Action[] => [{ type: "TAP", cell }, { type: "CLAIM", cell }]);
    case "cross":
      return todo.map((cell): Action => ({ type: "TAP", cell }));
    case "drive":
      return [
        { type: "GRAB", cell: s.puzzle.path[0] },
        ...s.puzzle.path.slice(1).map((target): Action => ({ type: "DRAG", target })),
        { type: "RELEASE" },
        { type: "RIDE_DONE" },
      ];
    case "next":
      return [];
  }
}

export function testLessons() {
  let refused = 0;
  let off = 0;
  for (const { name, lessons } of courses) {
    lessons.forEach((lesson, i) => {
      const board = `${name} ${i + 1}`;
      const rnd = mulberry32(i * 101 + name.length);
      let s = openLesson(lesson, i);
      const n = s.puzzle.size;
      const start = s;

      // Every wrong claim there is to make: refused, explained, and free.
      for (let at = 0; at < n * n; at++) {
        const cell = { r: Math.floor(at / n), c: at % n };
        if (s.marks[at] !== MARK_NONE || isGiven(s.puzzle, cell.r, cell.c) || isRoadCell(s.puzzle, cell.r, cell.c)) continue;
        const out = attempt({ kind: "solve" }, s, { type: "CLAIM", cell });
        check(out.kind === "refused", `${board}: a wrong claim is refused`);
        if (out.kind !== "refused") continue;
        refused++;
        check(out.state.hearts === s.hearts && !out.state.failed, `${board}: and costs no heart`);
        check(out.state.marks[at] === MARK_NONE && out.state.refused.length === 0, `${board}: and leaves the square as it was`);
      }

      for (const { goal, say } of lesson.steps) {
        // A player who does everything but what they're told, for a while.
        for (let k = 0; k < 120; k++) {
          const cell: Coord = { r: Math.floor(rnd() * n), c: Math.floor(rnd() * n) };
          const roll = rnd();
          const touch: Action = gripAt(s, cell)
            ? { type: "GRAB", cell }
            : roll < 0.4
              ? { type: "TAP", cell }
              : roll < 0.7
                ? { type: "CLAIM", cell }
                : { type: "PAINT", cell, value: MARK_BLOCKED };
          for (const a of [touch, { type: "DRAG", target: { r: cell.r, c: Math.floor(rnd() * n) } }, { type: "RELEASE" }] as Action[]) {
            // The step's own moves are for the script below, or there'd be none left.
            const out = attempt(goal, s, a);
            if (out.kind === "off") off++;
            if (!("state" in out)) continue;
            if (isDone(goal, out.state) || out.state.phase === "won") continue;
            s = out.state;
            check(s.hearts === start.hearts && !s.failed, `${board}: nothing in a lesson costs a heart`);
            const truthful = s.marks.every((m, at) => {
              const road = isRoadCell(s.puzzle, Math.floor(at / n), at % n);
              return road ? m !== MARK_BLOCKED : m !== MARK_ROAD;
            });
            check(truthful, `${board}: no road square is crossed out, and no empty one claimed`);
          }
        }
        if (goal.kind === "next") continue;
        for (const a of script(goal, s)) {
          const out = attempt(goal, s, a);
          check(out.kind !== "off" && out.kind !== "refused", `${board}, "${say}": doing as shown is on script (${a.type})`);
          if ("state" in out) s = out.state;
        }
        check(isDone(goal, s), `${board}, "${say}": doing as shown finishes the step`);
      }
      check(
        s.puzzle.path.every((c) => markAt(s.marks, n, c.r, c.c) === MARK_ROAD),
        `${board}: ends with every road square found`,
      );
    });
  }
  check(off > 100, `the gate turns things away (${off})`);
  check(refused > 10, `wrong claims are refused in lessons too (${refused})`);

  const s = openLesson(LESSONS[0], 0);
  const held = reduce(s, { type: "GRAB", cell: s.puzzle.path[0] });
  check(attempt({ kind: "next" }, held, { type: "RELEASE" }).kind === "held", "a finger can always let go");
}
