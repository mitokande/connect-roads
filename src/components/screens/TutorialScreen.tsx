// The tutorial: tiny boards, one line of text at a time, and a hand that does
// each gesture on the exact square it wants before the player does.
//
// What is taught is data (`src/game/tutorial.ts`), what a touch comes to is the
// gate's business (`src/game/lesson.ts`, which runs the game's own reducer), and
// this screen is the teacher: it says the line, shows the hand, gets out of the
// way when the player moves, and shows it again when they do something else.

import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { attempt, isDone, openLesson, remaining } from "../../game/lesson";
import { reduce, type Action, type GameState } from "../../game/play";
import { LESSONS, type Technique } from "../../game/tutorial";
import { useRoom } from "../../hooks/useRoom";
import { between, fadeIn, useArrival, useHop } from "../../motion";
import { touchFeel, useBoardFeel } from "../../state/useBoardFeel";
import { FLASH_MS } from "../../state/useGame";
import { font, theme } from "../../theme";
import { Board } from "../board/Board";
import { Scenery } from "../scenery/Scenery";
import { Recap, TechniqueCard } from "../tutorial/Cards";
import { GuideHand, handFor } from "../tutorial/GuideHand";
import { Button } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { Paper } from "../ui/Paper";
import { RichText } from "../ui/Text";

/** How long the hand keeps out of the way after the player moves. */
const REST_MS = 1400;
/** On a your-turn step, how long the player is left alone before a nudge. */
const IDLE_MS = 4000;
/** The least time between two nudges: a stroke reports every square it crosses. */
const NUDGE_MS = 1200;
/** How long a slip's answer stands in for the line. */
const NOTE_MS = 2200;
/** How long after a lone tap it is clear that no second one is coming. */
const HALF_TAP_MS = 380;
/** Pause after a step's goal is met before the next line appears. */
const STEP_MS = 350;
/** The same after the convoy has driven — the ride itself was the pause. */
const DRIVE_MS = 450;
/** Tutorial boards are tiny; a full-length ride here is mostly waiting. */
const RIDE_PACE = 0.6;

/** Everything on the screen that isn't the board, on a short phone and on any other. */
const SHORT = 620;
const CHROME = 290;
const CHROME_SHORT = 250;

/** One timer that a new call replaces and leaving the screen clears. */
function useTimer() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const set = useCallback(
    (run: () => void, ms: number) => {
      clear();
      timer.current = setTimeout(run, ms);
    },
    [clear],
  );
  useEffect(() => clear, [clear]);
  return { set, clear };
}

/**
 * When the hand is shown. At the start of a step straight away (it *is* the
 * instruction), then out of the way whenever the player moves, back once they
 * pause. A your-turn step holds it back until they have been stuck for a while.
 */
function useHand(step: string, idle: boolean) {
  const [on, setOn] = useState(true);
  /** Bumped to start the demonstration over. */
  const [take, setTake] = useState(0);
  const { set, clear } = useTimer();
  const nudged = useRef(0);

  const rest = useCallback(() => {
    setOn(false);
    set(() => setOn(true), idle ? IDLE_MS : REST_MS);
  }, [idle, set]);

  useEffect(() => {
    if (idle) rest();
    else {
      clear();
      setOn(true);
    }
  }, [step, idle, rest, clear]);

  /** An off-script move: show the gesture again, right now. */
  const nudge = useCallback(() => {
    const now = Date.now();
    if (now - nudged.current < NUDGE_MS) return;
    nudged.current = now;
    clear();
    setOn(true);
    setTake((n) => n + 1);
  }, [clear]);

  return { on, take, rest, nudge };
}

/**
 * The basics (the default), or one technique's course. A course ends on a card
 * naming the trick; `go` says what its button goes on to ("Play level 20") —
 * without one (replayed from the help) it just closes.
 */
export function TutorialScreen({
  technique,
  go,
  onDone,
}: {
  technique?: Technique;
  go?: string;
  onDone: () => void;
}) {
  const lessons = technique ? technique.lessons : LESSONS;
  const [lesson, setLesson] = useState(0);
  const [stepAt, setStepAt] = useState(0);
  const [finished, setFinished] = useState(false);
  const step = lessons[lesson].steps[stepAt];
  const stepKey = `${lesson}.${stepAt}`;

  // The board, and the board as of *now*: touches come faster than renders, and
  // each has to be judged against what the last one left.
  // Every opening gets an id of its own, so that starting a course over reads as
  // a board opening rather than as everything on this one being taken back.
  const openings = useRef(0);
  const [game, setGame] = useState<GameState>(() => openLesson(lessons[0], openings.current++));
  const live = useRef(game);
  const commit = useCallback((s: GameState) => {
    live.current = s;
    setGame(s);
  }, []);

  const hand = useHand(stepKey, !!step.idle);
  const tap = useTimer();

  // The short-lived line that answers a slip, in place of the step's own.
  const [note, setNote] = useState<string | null>(null);
  const noteTimer = useTimer();
  const say = (text: string) => {
    setNote(text);
    noteTimer.set(() => setNote(null), NOTE_MS);
  };
  useEffect(() => setNote(null), [stepKey]);

  const act = (a: Action) => {
    if (a.type === "CLAIM") tap.clear();
    const out = attempt(step.goal, live.current, a);
    switch (out.kind) {
      case "moved":
        if (a.type === "CLAIM") touchFeel.claim();
        else if (a.type === "TAP" || a.type === "PAINT") touchFeel.mark();
        commit(out.state);
        hand.rest();
        break;
      case "refused":
        commit(out.state);
        say("No road there — that would cost a heart");
        hand.rest();
        break;
      case "held":
        if (out.state !== live.current) commit(out.state);
        break;
      case "half":
        // The board can't tell a single tap from the first half of a double
        // until the window for the second has passed.
        tap.set(() => say("Tap *twice*, quickly!"), HALF_TAP_MS);
        break;
      case "off":
        hand.nudge();
        break;
    }
  };

  const open = (index: number) => {
    setLesson(index);
    setStepAt(0);
    commit(openLesson(lessons[index], openings.current++));
  };
  const advance = () => {
    if (stepAt + 1 < lessons[lesson].steps.length) setStepAt(stepAt + 1);
    else if (lesson + 1 < lessons.length) open(lesson + 1);
    else setFinished(true);
  };
  const again = () => {
    setFinished(false);
    open(0);
  };

  const next = useRef(advance);
  next.current = advance;
  const done = !finished && isDone(step.goal, game);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => next.current(), step.goal.kind === "drive" ? DRIVE_MS : STEP_MS);
    return () => clearTimeout(t);
  }, [done, step]);

  // Flashes are transient, as in the game.
  useEffect(() => {
    if (!game.wrong) return;
    const t = setTimeout(() => commit(reduce(live.current, { type: "CLEAR_FLASH" })), FLASH_MS);
    return () => clearTimeout(t);
  }, [game.wrong, commit]);

  const shake = useBoardFeel(game);
  const enter = useArrival(finished ? "card" : lesson);
  const room = useRoom();
  const boardWidth = Math.min(
    room.width - 28,
    380,
    room.height - (room.height < SHORT ? CHROME_SHORT : CHROME),
  );
  const handSize = Math.max(40, Math.min(64, (boardWidth / game.puzzle.size) * 0.62));
  // The square a claim step is about stays lit even while the hand is away.
  const lit = step.goal.kind === "claim" ? (remaining(step.goal, game)[0] ?? null) : null;

  return (
    <View style={styles.page}>
      {/* The meadows, where the first real board is waiting. */}
      <Scenery region="meadow" horizon={0.8} sun={false} foreground />

      <View style={styles.header}>
        <View style={styles.side} />
        <Dots of={lessons.length + 1} at={finished ? lessons.length : lesson} />
        <View style={styles.side}>
          {finished ? null : (
            <Chip label="Skip" height={34} onPress={onDone}>
              Skip
            </Chip>
          )}
        </View>
      </View>

      {finished ? (
        <Animated.View style={[styles.stage, { opacity: enter, transform: [{ scale: between(enter, 0.9, 1) }] }]}>
          {technique ? (
            <TechniqueCard technique={technique} go={go} onPlay={onDone} onAgain={again} />
          ) : (
            <Recap go={go} onPlay={onDone} onAgain={again} />
          )}
        </Animated.View>
      ) : (
        <View style={[styles.stage, room.height < SHORT && styles.stageShort]}>
          <Caption text={note ?? step.say} warn={note !== null} bump={`${stepKey}.${note}`} />

          <Animated.View
            style={{
              alignItems: "center",
              opacity: fadeIn(enter),
              transform: [{ translateX: shake }, { translateY: between(enter, 40, 0) }],
            }}
          >
            <Board
              puzzle={game.puzzle}
              marks={game.marks}
              route={game.route}
              phase={game.phase}
              width={boardWidth}
              lit={lit}
              wrong={game.wrong}
              riding={game.riding}
              ridePace={RIDE_PACE}
              onRideDone={() => act({ type: "RIDE_DONE" })}
              onTap={(cell) => act({ type: "TAP", cell })}
              onClaim={(cell) => act({ type: "CLAIM", cell })}
              onPaint={(cell, value) => act({ type: "PAINT", cell, value })}
              onGrab={(cell) => act({ type: "GRAB", cell })}
              onDrag={(target) => act({ type: "DRAG", target })}
              onRelease={() => act({ type: "RELEASE" })}
              overlay={(geo) => {
                const move = handFor(step, game, geo);
                return move ? (
                  <GuideHand
                    key={`${stepKey}.${hand.take}`}
                    move={move}
                    size={handSize}
                    visible={hand.on && !game.riding}
                    width={geo.width}
                    height={geo.height}
                  />
                ) : null;
              }}
            />
          </Animated.View>

          <View style={styles.under}>
            {step.goal.kind === "next" ? <Button label="Got it" onPress={advance} /> : null}
          </View>
        </View>
      )}
    </View>
  );
}

/** Where in the course the player is, the closing card included. */
function Dots({ of, at }: { of: number; at: number }) {
  return (
    <View accessible accessibilityLabel={`Step ${at + 1} of ${of}`} style={styles.dots}>
      {Array.from({ length: of }, (_, i) => (
        <View key={i} style={[styles.dot, i < at && styles.dotDone, i === at && styles.dotNow]} />
      ))}
    </View>
  );
}

/** One line. A slip's answer is shown in red. */
function Caption({ text, warn, bump }: { text: string; warn: boolean; bump: string }) {
  const hop = useHop(bump, 0.88);
  const ink = warn && { color: theme.dangerDark };
  return (
    <Animated.View style={{ maxWidth: 400, transform: [{ scale: hop }] }}>
      <Paper style={[styles.bubble, warn && styles.bubbleWarn]}>
        <RichText accessibilityLiveRegion="polite" style={[styles.caption, ink]} strong={ink}>
          {text}
        </RichText>
      </Paper>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: "center", paddingTop: 6 },
  header: {
    width: "100%",
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  dots: { flexDirection: "row", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.6)" },
  dotDone: { backgroundColor: theme.good },
  dotNow: { backgroundColor: theme.accent, width: 26 },
  side: { width: 76, alignItems: "flex-end" },
  stage: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingBottom: 30,
    paddingHorizontal: 14,
  },
  stageShort: { gap: 10, paddingBottom: 6 },
  bubble: { paddingHorizontal: 18, paddingVertical: 12, minHeight: 52 },
  bubbleWarn: { borderBottomColor: theme.danger },
  caption: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: font.medium,
    color: theme.text,
    textAlign: "center",
  },
  under: { minHeight: 60, justifyContent: "center" },
});
