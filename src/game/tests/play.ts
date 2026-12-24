// The reducer, played the way fingers play it.
//
// Everything a touch can do to a board goes through `play.ts`, and none of it
// used to be reachable from here: the rules were tested, and the code that spent
// the hearts was not. Two halves. The first plays every board to a win. The second
// throws thousands of random touches at them and asks, after each one, whether
// the board still keeps its promises — because the interesting bugs are in the
// order touches arrive in, which nobody would think to write down.

import {
  connectComplete,
  foundTotal,
  isGiven,
  isRoadCell,
  MARK_BLOCKED,
  MARK_NONE,
  MARK_ROAD,
  markAt,
  replayRoute,
  type Marks,
} from "../board";
import { dailyId, DAILY_EPOCH } from "../daily";
import { mulberry32 } from "../generator";
import { LEVEL_COUNT, puzzleForLevel } from "../levels";
import {
  boardFor,
  canRevive,
  freshBoard,
  gripAt,
  hasWork,
  inPlay,
  MAX_HEARTS,
  reduce,
  type Action,
  type GameState,
} from "../play";
import { saveBoard } from "../save";
import { same, type Coord } from "../types";
import { check } from "./harness";

const run = (s: GameState, ...actions: Action[]): GameState => actions.reduce(reduce, s);
const grab = (cell: Coord): Action => ({ type: "GRAB", cell });
const drag = (target: Coord): Action => ({ type: "DRAG", target });
const release: Action = { type: "RELEASE" };

const sameMarks = (a: Marks, b: Marks) => a.length === b.length && a.every((m, i) => m === b[i]);

/** The squares where a route turns, and its end: all a fast finger might report. */
const corners = (path: Coord[]): Coord[] =>
  path.filter((_, i) => {
    const a = path[i - 1];
    const b = path[i + 1];
    return a && (!b || (a.r !== b.r && a.c !== b.c));
  });

export function testPlay() {
  // --- every board can be won with a finger ----------------------------------
  let flawless = 0;
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const fresh = freshBoard(level);
    const { path } = fresh.puzzle;
    // One stroke from the start line, never claiming anything first: the road
    // finds every square itself.
    const won = run(fresh, grab(path[0]), ...path.slice(1).map(drag));
    if (won.phase === "won" && won.hearts === MAX_HEARTS) flawless++;
    check(won.phase === "won", `level ${level}: one stroke along the answer wins`);
    check(won.riding && !won.celebrate, `level ${level}: the convoy sets off before the win card`);
    check(!won.marks.includes(MARK_NONE), `level ${level}: a won board states its whole answer`);
    check(won.grip === null, `level ${level}: the win lets go of the road`);

    // Claimed first and dragged fast, reporting only the corners.
    let s = path.reduce((b, cell) => reduce(b, { type: "CLAIM", cell }), fresh);
    check(s.phase === "connect", `level ${level}: claiming every road square ends the deduction`);
    s = run(s, grab(path[0]), ...corners(path).map(drag));
    check(s.phase === "won", `level ${level}: a fast drag round the corners still wins`);
  }
  check(flawless === LEVEL_COUNT, `every board can be won without losing a heart (${flawless})`);

  // --- a refused claim, and what it ends --------------------------------------
  {
    const s0 = freshBoard(30);
    const { puzzle } = s0;
    const n = puzzle.size;
    const empty: Coord[] = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!isRoadCell(puzzle, r, c) && markAt(s0.marks, n, r, c) === MARK_NONE) empty.push({ r, c });
      }
    }
    const once = reduce(s0, { type: "CLAIM", cell: empty[0] });
    check(once.hearts === MAX_HEARTS - 1, "a wrong claim costs one heart");
    check(markAt(once.marks, n, empty[0].r, empty[0].c) === MARK_BLOCKED, "and crosses the square out");
    check(!!once.wrong && same(once.wrong, empty[0]), "and flashes the square it was");

    const lost = empty.slice(0, 3).reduce((s, cell) => reduce(s, { type: "CLAIM", cell }), s0);
    check(lost.failed && lost.hearts === 0, "three wrong claims lose the board");
    const locked: Action[] = [
      { type: "TAP", cell: empty[3] },
      { type: "PAINT", cell: empty[3], value: MARK_BLOCKED },
      { type: "CLAIM", cell: puzzle.path[2] },
      grab(puzzle.path[0]),
      drag(puzzle.path[1]),
      { type: "HINT" },
    ];
    check(locked.every((a) => reduce(lost, a) === lost), "a lost board takes no more moves");
    check(!hasWork(lost), "a lost board is not kept");

    check(canRevive(lost), "a lost board can be brought back");
    const back = reduce(lost, { type: "REVIVE" });
    check(!back.failed && back.hearts === 1, "it comes back with one heart");
    check(sameMarks(back.marks, lost.marks), "and exactly as it was lost");
    const again = reduce(back, { type: "CLAIM", cell: empty[3] });
    check(again.failed && !canRevive(again), "a second loss is final");
    check(reduce(s0, { type: "REVIVE" }) === s0, "a board in play has nothing to revive");
  }

  // --- one mistake, one heart -------------------------------------------------
  {
    const twice = (s: GameState, cell: Coord) => run(s, { type: "TAP", cell }, { type: "CLAIM", cell });
    for (const level of [5, 33, 110, 140, 520]) {
      const s0 = freshBoard(level);
      const { puzzle } = s0;
      const n = puzzle.size;
      const cells = Array.from({ length: n * n }, (_, i): Coord => ({ r: Math.floor(i / n), c: i % n }));
      const blank = cells.find((c) => markAt(s0.marks, n, c.r, c.c) === MARK_NONE && !isRoadCell(puzzle, c.r, c.c) && !isGiven(puzzle, c.r, c.c))!;
      const once = twice(s0, blank);
      check(once.hearts === MAX_HEARTS - 1, `level ${level}: a wrong double tap costs a heart`);
      check(twice(once, blank).hearts === once.hearts, `level ${level}: and the same square never costs a second`);
      check(reduce(once, { type: "TAP", cell: blank }).marks === once.marks, `level ${level}: its ✕ can't be rubbed out`);
      const kept = reduce(s0, { type: "NEW", level, saved: JSON.parse(JSON.stringify(saveBoard(once))) });
      check(twice(kept, blank).hearts === once.hearts, `level ${level}: nor after leaving and coming back`);
      const revived = reduce({ ...once, hearts: 0, failed: true }, { type: "REVIVE" });
      check(twice(revived, blank).hearts === 1, `level ${level}: nor after a revive`);

      // A full line has crossed its own rest out, in plain sight: not a bet either.
      const all = puzzle.path.slice(0, -2).reduce((s, cell) => reduce(s, { type: "CLAIM", cell }), s0);
      const swept = cells.filter((c) => markAt(all.marks, n, c.r, c.c) === MARK_BLOCKED);
      check(swept.length > 0 && swept.every((c) => twice(all, c).hearts === MAX_HEARTS), `level ${level}: a full line's ✕ costs nothing to tap`);
      // The player's own ✕ is only a note, and claiming over one is a bet like any other.
      const noted = reduce(s0, { type: "TAP", cell: blank });
      check(twice(noted, blank).hearts === MAX_HEARTS - 1, `level ${level}: a claim over the player's own ✕ is still a claim`);
    }
  }

  // --- a tap on a claim, and other touches that must do nothing ---------------
  {
    const s = reduce(freshBoard(12), { type: "CLAIM", cell: puzzleForLevel(12).path[3] });
    const claimed = s.puzzle.path[3];
    check(reduce(s, { type: "TAP", cell: claimed }) === s, "a claim can't be tapped away");
    check(reduce(s, { type: "PAINT", cell: claimed, value: MARK_BLOCKED }) === s, "or swiped away");
    check(reduce(s, drag(s.puzzle.path[5])) === s, "a drag with nothing in hand does nothing");
    const prod = run(s, grab(claimed), release);
    check(prod.marks === s.marks && prod.route === s.route, "a prod at a claim changes nothing");
    check(reduce(s, { type: "RIDE_DONE" }) === s, "a drive that never started can't finish");
  }

  // --- the road follows the finger ---------------------------------------------
  {
    const s0 = freshBoard(8);
    const { path } = s0.puzzle;
    const out = run(s0, grab(path[0]), ...path.slice(1, 6).map(drag), release);
    check(out.route.length === 6, "the road is paid out square by square");
    const held = reduce(out, grab(path[2]));
    check(held.route === out.route, "taking hold of the road does not move it");
    check(reduce(held, drag(path[3])).route.length === 4, "dragging back along it winds it in to the finger");

    const all = path.reduce((s, cell) => reduce(s, { type: "CLAIM", cell }), s0);
    const away = path.find((c) => !same(c, path[0]) && !same(c, path[1]))!;
    const late = run(all, grab(away), drag(path[0]));
    check(late.route.length === 1, "with every square found, a stroke that reaches the start begins the road");
  }

  // --- a hint stays while it is followed ----------------------------------------
  {
    let tipped = 0;
    for (let level = 1; level <= 40; level++) {
      const s = reduce(freshBoard(level), { type: "HINT" });
      if (!s.tip) continue;
      tipped++;
      const entry = s.puzzle.path[0];
      // A finger down on the start line and lifted again draws one square of
      // road; one on road already drawn changes nothing at all.
      const drawn = { ...s, route: [entry] };
      check(run(drawn, grab(entry), release).tip === s.tip, `level ${level}: a finger on the road leaves the hint up`);
      const open = s.tip.point.filter((c) => markAt(s.marks, s.puzzle.size, c.r, c.c) === MARK_NONE);
      if (open.length > 1) {
        const following = reduce(s, { type: "TAP", cell: open[0] });
        check(following.tip === s.tip, `level ${level}: the hint waits while it is being followed`);
        const done = open.slice(1).reduce((b, cell) => reduce(b, { type: "TAP", cell }), following);
        check(done.tip === null, `level ${level}: and goes once it has been`);
      }
    }
    check(tipped > 20, `hints were given (${tipped})`);
  }

  fuzz();
}

/**
 * Random fingers. A stroke is a run of touches with nothing lifted in between,
 * and they jump about the board as a fast one would.
 */
function fuzz() {
  let strokes = 0;
  let hurt = 0;
  let wins = 0;
  const ids: number[] = [];
  for (let level = 1; level <= LEVEL_COUNT; level += 7) ids.push(level);
  for (let day = 0; day < 21; day++) ids.push(dailyId(DAILY_EPOCH + day));

  for (const id of ids) {
    const rnd = mulberry32(id * 7919 + 13);
    const pickInt = (n: number) => Math.floor(rnd() * n);
    let s = freshBoard(id);
    const { puzzle } = s;
    const n = puzzle.size;
    const anywhere = (): Coord => ({ r: pickInt(n), c: pickInt(n) });
    // From careless to careful, board by board: a finger that was only ever wrong
    // would never see past the losing half of the game.
    const care = 0.6 + 0.4 * rnd() ** 0.3;
    const somewhere = () => (rnd() < care ? puzzle.path[pickInt(puzzle.path.length)] : anywhere());

    for (let i = 0; i < 150 && inPlay(s); i++) {
      strokes++;
      const before = s;
      const down = rnd() < 0.5 && s.route.length ? s.route[s.route.length - 1] : somewhere();
      const touches: Action[] = [];
      if (gripAt(s, down)) {
        touches.push(grab(down));
        for (let k = pickInt(6); k >= 0; k--) touches.push(drag(somewhere()));
        if (rnd() < 0.8) touches.push(release);
      } else if (rnd() < 0.4) {
        touches.push({ type: "TAP", cell: down }, { type: "CLAIM", cell: down });
      } else if (rnd() < 0.9) {
        touches.push({ type: "TAP", cell: down });
        for (let k = pickInt(4); k > 0; k--) {
          touches.push({ type: "PAINT", cell: anywhere(), value: rnd() < 0.7 ? MARK_BLOCKED : MARK_NONE });
        }
      } else {
        touches.push({ type: "HINT" });
      }

      for (const a of touches) {
        const was = s;
        s = reduce(s, a);
        const why = `board ${id}, ${a.type}`;
        let honest = true;
        for (let k = 0; k < s.marks.length; k++) {
          const r = Math.floor(k / n);
          const c = k % n;
          if (s.marks[k] === MARK_ROAD && !isRoadCell(puzzle, r, c)) honest = false;
          if (was.marks[k] === MARK_ROAD && s.marks[k] !== MARK_ROAD) honest = false;
          if (isGiven(puzzle, r, c) && s.phase !== "won" && s.marks[k] !== before.marks[k]) honest = false;
        }
        check(honest, `${why}: every ✓ is true, none is ever lost, and nothing printed is marked`);
        check(was.hearts - s.hearts <= 1, `${why}: one touch costs one heart at most`);
        check(s.failed === (s.hearts <= 0), `${why}: the board is lost exactly when the hearts are gone`);
        check(
          replayRoute(puzzle, s.marks, s.route).length === s.route.length,
          `${why}: the road drawn is one the rules would draw`,
        );
        check((s.phase === "won") === connectComplete(puzzle, s.route), `${why}: won means a finished road`);
      }
      // The rule the grip exists for: however far a finger was flicked, lifting it
      // is the pause before a second heart can go.
      check(before.hearts - s.hearts <= 1, `board ${id}: one stroke costs one heart at most`);
      if (s.hearts < before.hearts) hurt++;

      if (hasWork(s)) {
        const back = reduce(boardFor(puzzle, id), {
          type: "NEW",
          level: id,
          saved: JSON.parse(JSON.stringify(saveBoard(s))),
        });
        check(
          sameMarks(back.marks, s.marks) &&
            back.route.length === s.route.length &&
            back.hearts === s.hearts &&
            back.phase === s.phase &&
            back.revived === s.revived,
          `board ${id}: left and opened again, it is the same board`,
        );
      }
    }
    if (s.phase === "won") wins++;
    check(foundTotal(s.marks) <= puzzle.path.length, `board ${id}: never more road than there is`);
  }
  check(wins > 0, `and some of them win (${wins})`);
  check(hurt > 50, `random fingers lose hearts (${hurt} of ${strokes} strokes)`);
  console.log(`  play: ${strokes} random strokes on ${ids.length} boards, ${hurt} cost a heart, ${wins} won`);
}
