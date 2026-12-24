// The board: a tray of lawn, the counts beside it, and everything drawn on it.
//
// It draws a board and reports what the finger does, and that is all it does.
// What a touch means is `useBoardTouch`; what it changes is the reducer's
// (`src/game/play.ts`). The road gesture and the deduction gestures share the
// grid for the whole board rather than taking turns, which is what lets a player
// lay road as soon as they can see it instead of holding it in their head until
// the deduction is finished.

import React, { useMemo } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";

import {
  blockedTotal,
  foundTotal,
  lineOverCrossed,
  lineSettled,
  MARK_BLOCKED,
  MARK_ROAD,
  markAt,
  roadTotal,
  routePieces,
  shownPiece,
  type Marks,
} from "../../game/board";
import type { Line } from "../../game/deduce";
import type { Paint } from "../../game/garage";
import { regionForSize, type RegionId } from "../../game/levels";
import type { GameState } from "../../game/play";
import {
  bit,
  DC,
  DIRS,
  DR,
  hasDir,
  isFogged,
  isScenery,
  key,
  opposite,
  same,
  type Coord,
  type Piece,
  type Puzzle,
} from "../../game/types";
import { lookFor } from "../../theme";
import { CarRide } from "./CarRide";
import { Cell } from "./Cell";
import { ClueSign } from "./ClueSign";
import { FinishFlag, StartLine, Terminal } from "./Ends";
import { Lawn } from "./Lawn";
import { LitRoad } from "./LitRoad";
import { RoadShadow } from "./RoadPiece";
import { HeadRing, LitSquare, PointRing } from "./Rings";
import { ClueRail, Tray, TRAY_TOP } from "./Tray";
import { useBoardTouch, type BoardTouch } from "./useBoardTouch";

/**
 * Nothing on the board may be selected — a web necessity, not a nicety.
 *
 * Left selectable, a stroke across the grid selects the clue digits, and the
 * *next* press inside that selection is read by the browser as the start of a
 * native drag-and-drop: `dragstart` fires, the pointer stream is cancelled, and
 * the responder is terminated mid-gesture, so the road silently stops following
 * the finger. Phones never see it; the web build did.
 *
 * The cast is because React Native's `ViewStyle` doesn't carry `userSelect` —
 * it is web-only, and ignored everywhere else.
 */
const NO_SELECT = { userSelect: "none" } as unknown as ViewStyle;

/** How long the town waits for the light, and how fast it then spreads, in ms. */
const TOWN_DELAY = 350;
const TOWN_STEP = 70;

const NOWHERE: Coord[] = [];

/** Where things are, in the board's own coordinates (its top-left is 0,0). */
export type BoardGeometry = {
  cell: number;
  /** The grid's top-left corner. */
  gridX: number;
  gridY: number;
  gutter: number;
  /** Diameter of a clue sign. */
  clue: number;
  /** The whole board's box, clues and frame included. */
  width: number;
  height: number;
};

/**
 * How a board of `n` squares a side fits a width. The gutter holds the clue
 * signs; the frame is thick enough to read as wood and to carry the road out
 * through it at the two terminals. Squares are whole pixels, so the lawn's
 * checker has no seams.
 */
function layOut(n: number, room: number): BoardGeometry & { frame: number; grid: number } {
  const gutter = Math.max(24, Math.min(36, room * 0.088));
  const frame = Math.max(8, Math.round(room * 0.024));
  const cell = Math.max(1, Math.floor((room - gutter - frame * 2) / n));
  const grid = cell * n;
  return {
    cell,
    grid,
    frame,
    gutter,
    gridX: gutter + frame,
    gridY: gutter + TRAY_TOP + frame,
    clue: Math.min(30, gutter - 6, cell * 0.72),
    width: gutter + grid + frame * 2,
    height: gutter + TRAY_TOP + grid + frame * 2,
  };
}

type BoardProps = BoardTouch &
  Pick<GameState, "puzzle" | "marks" | "route" | "phase"> & {
    /** Width the board may occupy, gutters included. */
    width: number;
    /** Takes no touches: the board has been lost. */
    locked?: boolean;
    /** A square to light besides the road's end — the one a lesson is about. */
    lit?: Coord | null;
    wrong?: Coord | null;
    /** The squares a hint is about — ringed until the player has acted on it. */
    pointAt?: Coord[];
    /** The clue a hint's reason rests on. */
    pointLine?: Line | null;
    riding?: boolean;
    onRideDone?: () => void;
    /** Duration multiplier for the car ride; see `CarRide`. */
    ridePace?: number;
    /** The convoy's paint job; see `CarRide`. */
    paints?: readonly Paint[];
    /** Whose tray, lawn and town this is; the one its size would be if unset. */
    region?: RegionId;
    /**
     * Drawn over the whole board, gutters included, and never touchable — the
     * tutorial's hand. It is handed the board's own measurements so it can point
     * at a square or a clue without re-deriving the layout.
     */
    overlay?: (geo: BoardGeometry) => React.ReactNode;
  };

export function Board(props: BoardProps) {
  const { puzzle, marks, route, phase, lit = null, wrong = null, riding = false } = props;
  const { pointAt = NOWHERE, pointLine = null } = props;
  const n = puzzle.size;
  const region = props.region ?? regionForSize(n);
  const look = lookFor(region);
  const geo = useMemo(() => layOut(n, props.width), [n, props.width]);
  const { cell, grid, frame, gutter } = geo;
  const touch = useBoardTouch({ ...props, cell });

  const drawn = useMemo(() => routePieces(puzzle, route), [puzzle, route]);
  const onRoute = useMemo(() => new Set(route.map((c) => key(c.r, c.c))), [route]);
  // A won board is read for one thing only: the finished route glows, and every
  // square it missed — proved empty now, and crossed out as the win lands — is
  // built on instead, so the road ends up running through the town it made.
  const won = phase === "won";
  // The lit cell is where the next road goes: the moving end of the drawn route,
  // or — before there is one — the entry, the only place a road may start. It is
  // lit from the first moment of the board, because that is when laying road
  // becomes possible; nothing is lit once the board is won and there is no next
  // step to point at.
  const head: Coord | null = won ? null : (route[route.length - 1] ?? puzzle.entry);

  // Every piece of road on the board, printed or laid, for the shadow under it.
  const roads = useMemo(() => {
    const all: [Coord, Piece][] = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const piece = shownPiece(puzzle, r, c) ?? drawn.get(key(r, c));
        if (piece) all.push([{ r, c }, piece]);
      }
    }
    return all;
  }, [puzzle, drawn, n]);

  const clues = (counts: readonly number[], column: boolean) =>
    counts.map((value, i) => (
      <ClueSign
        key={i}
        index={i}
        value={value}
        column={column}
        done={lineSettled(puzzle, marks, i, column)}
        warn={lineOverCrossed(puzzle, marks, i, column)}
        fogged={isFogged(puzzle, column, i)}
        pointed={pointLine?.column === column && pointLine.index === i}
        size={cell}
        badge={geo.clue}
        dim={won}
      />
    ));

  const square = (r: number, c: number) => {
    const k = key(r, c);
    const mark = markAt(marks, n, r, c);
    // The printed clue outranks everything: it is the same piece the road
    // would draw anyway, and it stays whole while the road's end rests on it.
    const piece = shownPiece(puzzle, r, c) ?? drawn.get(k) ?? null;
    const claimed = piece === null && mark === MARK_ROAD;
    const town = won && !onRoute.has(k);
    return (
      <Cell
        key={k}
        size={cell}
        r={r}
        c={c}
        piece={piece}
        claimed={claimed}
        ways={claimed ? claimWays(puzzle, marks, drawn, r, c) : undefined}
        blocked={mark === MARK_BLOCKED}
        town={town}
        delay={town ? TOWN_DELAY + (r + c) * TOWN_STEP : 0}
        seed={puzzle.seed}
        region={region}
        scenery={isScenery(puzzle, r, c)}
      />
    );
  };

  return (
    <View style={[{ width: geo.width }, NO_SELECT]}>
      <View style={[styles.rail, { left: geo.gridX - 3, top: 0 }]}>
        <ClueRail region={region} column length={grid + 6} gutter={gutter} tuck={frame} />
      </View>
      <View style={[styles.rail, { left: 0, top: geo.gridY - 3 }]}>
        <ClueRail region={region} column={false} length={grid + 8} gutter={gutter} tuck={frame} />
      </View>
      <View style={[styles.row, { marginLeft: geo.gridX, height: gutter }]}>{clues(puzzle.cols, true)}</View>

      <View style={styles.row}>
        <View style={{ width: gutter, marginTop: frame + TRAY_TOP }}>{clues(puzzle.rows, false)}</View>

        <Tray region={region} frame={frame} width={grid} height={grid}>
          <View
            testID="board-grid"
            accessible
            accessibilityLabel={describe(puzzle, marks, route, won)}
            style={[styles.lawn, { width: grid, height: grid, backgroundColor: look.lawn[0] }]}
            {...touch}
          >
            <Lawn n={n} cell={cell} colours={look.lawn} />
            {head ? <LitSquare at={head} cell={cell} /> : null}
            {lit && !(head && same(lit, head)) ? <LitSquare at={lit} cell={cell} /> : null}
            {wrong ? <LitSquare at={wrong} cell={cell} wrong /> : null}
            <RoadShadow pieces={roads} cell={cell} width={grid} />
            {/* Under the cells, so the road's own tarmac and kerbs stay on top
                of it and the light reads as coming from around the road rather
                than painted over it. */}
            {won ? <LitRoad puzzle={puzzle} route={route} cell={cell} grid={grid} /> : null}
            {Array.from({ length: n * n }, (_, i) => square(Math.floor(i / n), i % n))}
            {head ? <HeadRing at={head} cell={cell} /> : null}
            {pointAt.map((at) => (
              <PointRing key={key(at.r, at.c)} at={at} cell={cell} />
            ))}
            {/* The start line goes once the car is away — there is nothing left
                to start. The finish flag stays put, so both ends say what they
                are with no instruction. */}
            {won ? null : <StartLine t={puzzle.entry} cell={cell} />}
            <FinishFlag t={puzzle.exit} piece={puzzle.solution[puzzle.exit.r][puzzle.exit.c]} cell={cell} />
            {riding ? (
              <CarRide
                puzzle={puzzle}
                cell={cell}
                onDone={props.onRideDone}
                pace={props.ridePace}
                paints={props.paints}
              />
            ) : null}
          </View>
          <Terminal t={puzzle.entry} cell={cell} n={n} frame={frame} inward />
          <Terminal t={puzzle.exit} cell={cell} n={n} frame={frame} />
        </Tray>
      </View>
      {props.overlay ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {props.overlay(geo)}
        </View>
      ) : null}
    </View>
  );
}

/** The board in a sentence, for a screen reader: how big, and how far along. */
function describe(puzzle: Puzzle, marks: Marks, route: Coord[], won: boolean): string {
  const size = `${puzzle.size} by ${puzzle.size} board`;
  if (won) return `${size}, road finished`;
  const found = `${foundTotal(marks)} of ${roadTotal(puzzle)} road squares found`;
  return `${size}. ${found}, ${blockedTotal(marks)} ruled out, ${route.length} laid.`;
}

/**
 * The sides a claimed square reaches out of (`ClaimGlyph`'s necks), as a
 * direction mask: every side but one facing off the board, onto printed
 * scenery, into a square a full line has crossed out, or into a whole piece of
 * road — printed or laid — that turns away from it. Those are the board's own
 * facts, and a neck into any of them would be a road that can't exist: out
 * through the frame, over a rock, into a ✕ the board itself wrote, or a
 * T-junction in the side of a straight. The road's moving end is only a stub,
 * and still open, so a claim beside it keeps its neck that way.
 *
 * Any other ✕ is deliberately not consulted: outside a full line a ✕ is the
 * player's note, unchecked and possibly wrong, and a claim whose necks withdrew
 * from every one would draw "two ways out" for the player the moment the
 * second-last neighbour was crossed — the deduction the board is there to leave
 * to them.
 */
function claimWays(
  puzzle: Puzzle,
  marks: Marks,
  drawn: Map<number, Piece>,
  r: number,
  c: number,
): number {
  const n = puzzle.size;
  let ways = 0;
  for (const d of DIRS) {
    const nr = r + DR[d];
    const nc = c + DC[d];
    if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
    if (isScenery(puzzle, nr, nc)) continue;
    // Proved empty: not road, in a line whose count its claims already meet.
    const proved =
      markAt(marks, n, nr, nc) !== MARK_ROAD &&
      (lineSettled(puzzle, marks, nr, false) || lineSettled(puzzle, marks, nc, true));
    if (proved) continue;
    const other = shownPiece(puzzle, nr, nc) ?? drawn.get(key(nr, nc)) ?? null;
    const whole = other !== null && (other & (other - 1)) !== 0;
    if (whole && !hasDir(other, opposite(d))) continue;
    ways |= bit(d);
  }
  return ways;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  rail: { position: "absolute" },
  lawn: { overflow: "hidden", borderRadius: 4 },
});
