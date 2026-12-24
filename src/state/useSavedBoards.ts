// Unfinished boards, kept on the device by level.
//
// Leaving a level — the map button, the back gesture, the app being swept away —
// doesn't throw its board away: each unfinished one is stored, hearts and all,
// and opening the level again picks it up. `src/game/save.ts` says what a save
// is and why the hearts go with it; this says when one is written.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { dayOf, isDaily, today } from "../game/daily";
import { hasWork, MAX_HEARTS, type GameState } from "../game/play";
import { saveBoard, type SavedBoard } from "../game/save";

/** Kept apart from progress so a board's churn never rewrites it. A key, not a label. */
const BOARDS_KEY = "tracks.boards.v1";
/**
 * How long a board's marks wait before they are written. A swipe crosses a
 * square every few milliseconds; one write at the end of it is enough.
 */
const SAVE_DELAY_MS = 400;

type Boards = Record<number, SavedBoard>;

/**
 * What was stored, less the dailies nobody can finish any more: one is only
 * worth keeping while it still counts for its streak — today's, or yesterday's
 * started before midnight.
 */
function readBoards(raw: string | null): Boards {
  const stored: unknown = raw ? JSON.parse(raw) : null;
  if (typeof stored !== "object" || stored === null) return {};
  const boards = { ...(stored as Boards) };
  for (const id of Object.keys(boards).map(Number)) {
    if (isDaily(id) && dayOf(id) < today() - 1) delete boards[id];
  }
  return boards;
}

export function useSavedBoards() {
  /**
   * Boards by level, as last written. A ref rather than state: nothing renders
   * from it, it is only read when a level is opened.
   */
  const boards = useRef<Boards>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(BOARDS_KEY)
      .then(readBoards)
      // A damaged store costs the boards in it, never the game.
      .catch((): Boards => ({}))
      .then((stored) => {
        if (!alive) return;
        boards.current = stored;
        setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const write = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    AsyncStorage.setItem(BOARDS_KEY, JSON.stringify(boards.current)).catch(() => {});
  }, []);

  // Anything still waiting goes down before the app can be killed in the
  // background — which is exactly where "swept away mid-board" happens.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active" && timer.current) write();
    });
    return () => {
      sub.remove();
      if (timer.current) write();
    };
  }, [write]);

  const at = useCallback((level: number): SavedBoard | undefined => boards.current[level], []);

  /**
   * The board as it now stands, kept — or dropped, once it is over. A lost board
   * isn't kept (its *Try again* is a fresh board) and nor is a won one, or one
   * with nothing on it.
   *
   * **A heart is written at once.** Marks can wait for the end of a stroke, but
   * a lost heart can't: if it sat in the delay, killing the app straight after a
   * wrong claim would bring the board back with the heart and the answer both —
   * a free look at a square, which is the one thing hearts price. A board that
   * is over is written at once for the same reason, from the other side: a win
   * already paid must not leave its board behind to be won again.
   */
  const keep = useCallback(
    (state: GameState) => {
      const { level } = state;
      const before = boards.current[level];
      if (!hasWork(state)) {
        if (!before) return;
        const { [level]: _over, ...rest } = boards.current;
        boards.current = rest;
        write();
        return;
      }
      boards.current = { ...boards.current, [level]: saveBoard(state) };
      if (state.hearts !== (before?.hearts ?? MAX_HEARTS)) {
        write();
        return;
      }
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(write, SAVE_DELAY_MS);
    },
    [write],
  );

  const drop = useCallback(
    (level: number) => {
      if (!boards.current[level]) return;
      const { [level]: _dropped, ...rest } = boards.current;
      boards.current = rest;
      write();
    },
    [write],
  );

  const dropAll = useCallback(() => {
    boards.current = {};
    write();
  }, [write]);

  return { loaded, at, keep, drop, dropAll };
}
