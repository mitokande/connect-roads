// How a board answers the hand: its sounds, its buzzes, and the shake of its
// head when a claim is wrong. One hook for the level and the lesson both, because
// a tutorial that felt different from the game would be teaching the wrong one.
//
// Like the sounds, everything here is read off what *changed*, not off the touch
// that changed it: a road step may come from a drag, from a push that claimed its
// way forward or from the hint button, and all three should feel the same under
// the thumb. The two buzzes that aren't here — a mark going down, and a double
// tap — belong to the touch itself, and fire with it (`touchFeel`).

import { useEffect, useRef } from "react";

import { foundTotal } from "../game/board";
import type { GameState } from "../game/play";
import { haptics } from "../haptics";
import { useShake } from "../motion";
import { useGameSounds, type Audible } from "./useGameSounds";

/** Returns the board's sideways offset, for the shake. */
export function useBoardFeel(game: Audible & Pick<GameState, "grip">) {
  useGameSounds(game);

  const { level, shake } = game;
  const found = foundTotal(game.marks);
  const laid = game.route.length;
  const stretching = game.grip?.kind === "works";
  const was = useRef({ level, shake, found, laid });
  useEffect(() => {
    const prev = was.current;
    was.current = { level, shake, found, laid };
    if (prev.level !== level) return;
    if (shake > prev.shake) haptics.wrong();
    else if (laid !== prev.laid) haptics.road();
    else if (stretching && found > prev.found) haptics.claim();
  }, [level, shake, found, laid, stretching]);

  return useShake(shake);
}

/** The buzz that goes with a finger, at the moment it lands. */
export const touchFeel = { mark: haptics.tap, claim: haptics.claim };
