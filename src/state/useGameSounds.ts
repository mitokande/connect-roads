// What the board sounds like, derived from what changed in it.
//
// The obvious way to do this is to put a `sound.claim()` next to every dispatch,
// and it is wrong here for the same reason the haptics gave up on it: a claim can
// arrive from a double tap, from the hint button, or from a drag that paved its
// way into an unknown square, and a cross can be taken back by a tap or a
// swipe. Watching the *state* instead means every one of those routes makes
// the right noise exactly once, and a new route to the same outcome gets its
// sound for free.
//
// One state change makes one sound. Several things can move in a single reducer
// pass — a push into the unknown claims a square *and* extends the road — so the
// rules are ranked and the loudest event wins. Two sounds landing on the same
// frame is the difference between a game and a slot machine.
//
// It runs as a *layout* effect, at the commit rather than after the paint. The
// haptics fire on the touch itself, so every frame the sound waits behind is a
// frame it trails its own buzz — and a claim, which redraws its neighbours'
// necks and may sweep a whole line, is exactly the change that takes longest to
// paint.

import { useLayoutEffect, useRef } from "react";

import { blockedTotal, foundTotal } from "../game/board";
import type { GameState } from "../game/play";
import { sound } from "../sound";

/** Anything shaped like a board in play — a level, or a tutorial lesson. */
export type Audible = Pick<
  GameState,
  "level" | "marks" | "route" | "hintsUsed" | "shake" | "phase" | "riding" | "celebrate" | "failed" | "revived"
>;

type Snapshot = {
  level: number;
  found: number;
  blocked: number;
  route: number;
  hints: number;
  shake: number;
  phase: string;
  riding: boolean;
  celebrate: boolean;
  failed: boolean;
  revived: number;
};

const snapshot = (game: Audible): Snapshot => ({
  level: game.level,
  found: foundTotal(game.marks),
  blocked: blockedTotal(game.marks),
  route: game.route.length,
  hints: game.hintsUsed,
  shake: game.shake,
  phase: game.phase,
  riding: game.riding,
  celebrate: game.celebrate,
  failed: game.failed,
  revived: game.revived,
});

export function useGameSounds(game: Audible) {
  const was = useRef<Snapshot | null>(null);

  useLayoutEffect(() => {
    const now = snapshot(game);
    const prev = was.current;
    was.current = now;

    // A board opening — including the first, since this hook lives on the board
    // screen and mounting it *is* a board opening. Nothing else this pass is a
    // move the player made.
    if (!prev || prev.level !== now.level) {
      sound.open();
      return;
    }

    // Ranked, most consequential first. Exactly one of these fires.
    //
    // `fail` outranks `wrong` deliberately: losing the last heart bumps the
    // shake as well, and the claim being refused is no longer the news.
    if (now.failed && !prev.failed) sound.fail();
    // A revived board is the board opening again, as it was left.
    else if (now.revived > prev.revived) sound.open();
    else if (now.shake !== prev.shake) sound.wrong();
    else if (now.celebrate && !prev.celebrate) sound.win();
    else if (now.riding && !prev.riding) sound.drive();
    else if (now.phase === "connect" && prev.phase === "deduce") sound.settled();
    else if (now.hints > prev.hints) sound.hint();
    else if (now.found > prev.found) sound.claim();
    else if (now.found < prev.found) sound.uncross();
    else if (now.blocked > prev.blocked) sound.cross();
    else if (now.blocked < prev.blocked) sound.uncross();
    else if (now.route > prev.route) sound.pave();
    else if (now.route < prev.route) sound.unpave();
  });
}
