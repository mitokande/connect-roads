// The game as the screens see it: the board being played, the progress that
// outlives it, and everything the player can do to either.
//
// It is a joint, not a rulebook. What a move does is `src/game/play.ts`, what a
// win pays is `src/game/progress.ts`, and both are pure and tested there; what
// is stored is `useProgress` and `useSavedBoards`. All that is left here is
// *when*: the board is kept as it changes, a win is paid the moment it lands,
// and a hint is charged only when there was one to give.

import { useCallback, useEffect, useReducer, useRef, useState } from "react";

import type { Fleet } from "../game/garage";
import {
  canRevive,
  freshBoard,
  hasWork,
  reduce,
  type Action,
} from "../game/play";
import { awardClear, startOver, stockHint } from "../game/progress";
import type { Coord } from "../game/types";
import { useProgress } from "./useProgress";
import { useSavedBoards } from "./useSavedBoards";

/** How long a refused square stays lit before it can flash again. */
export const FLASH_MS = 700;

export function useGame() {
  const { progress, loaded, latest, update, patch } = useProgress();
  const boards = useSavedBoards();
  const [state, dispatch] = useReducer(reduce, 1, freshBoard);
  /** A paint job this board's win just opened in the garage — said on the win card. */
  const [newFleet, setNewFleet] = useState<Fleet | null>(null);

  const now = useRef(state);
  now.current = state;

  /**
   * False until a level is actually opened. The reducer starts on a placeholder
   * level-1 board nobody has played; kept like any other it would look like an
   * untouched level 1 and drop the save waiting there.
   */
  const opened = useRef(false);

  // --- a win, paid ------------------------------------------------------------
  // The moment the road is finished, not when the convoy has driven it. The
  // drive is several seconds long and a player may well leave during it — and by
  // then the board is gone from the store, so a clear still waiting on the win
  // card used to be lost with it: no stars, no unlock, and nothing to win again.
  // Paid before the finished board is dropped (below), for the same reason.
  const paid = useRef(false);
  useEffect(() => {
    if (state.phase !== "won") {
      paid.current = false;
      return;
    }
    if (paid.current) return;
    paid.current = true;
    const { progress: next, fleet } = awardClear(latest.current, state.level, state.hearts);
    setNewFleet(fleet);
    update(() => next);
  }, [state.phase, state.level, state.hearts, latest, update]);

  // --- the board in play, kept as it changes ----------------------------------
  // Hearts, hints and the revive never move without the marks, the route or
  // `failed` moving too, but they are what a save is *for*, so they are named.
  useEffect(() => {
    if (opened.current) boards.keep(now.current);
  }, [
    boards.keep,
    state.level,
    state.puzzle,
    state.marks,
    state.route,
    state.hearts,
    state.hintsUsed,
    state.revived,
    state.phase,
    state.failed,
  ]);

  // Flashes are transient — clear them so a later shake re-triggers.
  useEffect(() => {
    if (!state.wrong) return;
    const t = setTimeout(() => dispatch({ type: "CLEAR_FLASH" }), FLASH_MS);
    return () => clearTimeout(t);
  }, [state.wrong]);

  /**
   * Open a level: the board left unfinished there, or a fresh one. `fresh` is
   * *Try again* — the saved board is dropped first, so this is the one way back
   * to three hearts and it costs everything on the board, as it always has.
   */
  const start = useCallback(
    (level: number, fresh = false) => {
      opened.current = true;
      paid.current = false;
      setNewFleet(null);
      if (fresh) boards.drop(level);
      dispatch({ type: "NEW", level, saved: boards.at(level) });
    },
    [boards.at, boards.drop],
  );

  /** What the reducer would make of an action: it is pure, so asking is free. */
  const would = useCallback((action: Action) => reduce(now.current, action) !== now.current, []);

  /**
   * Is there a hint to give on this board as it stands? Asked before one is
   * charged for, and before a video is offered for one — a spent hint that did
   * nothing is a small theft, and nobody should sit through an ad to be told
   * nothing.
   */
  const hintToGive = useCallback(() => would({ type: "HINT" }), [would]);

  const useHint = useCallback(() => {
    if (latest.current.hints <= 0 || !hintToGive()) return;
    update((p) => ({ ...p, hints: p.hints - 1 }));
    dispatch({ type: "HINT" });
  }, [latest, update, hintToGive]);

  /**
   * A hint paid for with a video. It is given at once — the player pressed the
   * bulb because they wanted one now — and the stock is untouched. If the board
   * has moved on and there is nothing to give, it goes into the stock instead:
   * a video watched is never a reward lost.
   */
  const rewardHint = useCallback(() => {
    if (hintToGive()) dispatch({ type: "HINT" });
    else update((p) => ({ ...p, hints: stockHint(p.hints) }));
  }, [update, hintToGive]);

  return {
    ...state,
    progress,
    /** Progress and boards are both in: until then neither can be trusted, or saved over. */
    loaded: loaded && boards.loaded,
    newFleet,
    /** Something on this board would be lost by starting it again. */
    inProgress: hasWork(state),
    /** A lost board that a video may still bring back. */
    canRevive: canRevive(state),
    start,
    retry: useCallback(() => start(now.current.level, true), [start]),
    tap: useCallback((cell: Coord) => dispatch({ type: "TAP", cell }), []),
    claim: useCallback((cell: Coord) => dispatch({ type: "CLAIM", cell }), []),
    paint: useCallback((cell: Coord, value: number) => dispatch({ type: "PAINT", cell, value }), []),
    grab: useCallback((cell: Coord) => dispatch({ type: "GRAB", cell }), []),
    drag: useCallback((target: Coord) => dispatch({ type: "DRAG", target }), []),
    release: useCallback(() => dispatch({ type: "RELEASE" }), []),
    rideDone: useCallback(() => dispatch({ type: "RIDE_DONE" }), []),
    /**
     * Bring the lost board on `level` back — the video for it has been watched.
     * The level is the one the video was started on, so a reward landing late
     * can never revive some other board.
     */
    revive: useCallback((level: number) => {
      if (now.current.level === level) dispatch({ type: "REVIVE" });
    }, []),
    useHint,
    hintToGive,
    rewardHint,
    patch,
    update,
    /** Erase the ladder, the stars and every board in progress. */
    reset: useCallback(() => {
      opened.current = false;
      boards.dropAll();
      update(startOver);
      dispatch({ type: "NEW", level: 1 });
    }, [boards.dropAll, update]),
  };
}

export type Game = ReturnType<typeof useGame>;
