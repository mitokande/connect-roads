// The tutorial's hand: a finger that performs the gesture it wants, on the very
// square it wants it on, over and over until the player copies it.
//
// It is drawn in the board's own coordinates (`Board`'s `overlay` slot), so it
// can never point at a square the board has drawn somewhere else. A press shows
// as a ripple under the fingertip; a stroke leaves a faint dotted guide behind,
// so the route is readable between loops and not only while the hand is on it.
//
// Everything animates translate, scale and opacity only — native driver
// throughout, so the hand keeps time however busy the JS thread is.

import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Polyline } from "react-native-svg";

import { ICON_ART } from "../../art";
import { remaining } from "../../game/lesson";
import type { GameState } from "../../game/play";
import type { TutorialStep } from "../../game/tutorial";
import { same, type Coord } from "../../game/types";
import { between, useSwing } from "../../motion";
import { theme } from "../../theme";
import type { BoardGeometry } from "../board/Board";
import { Picture } from "../ui/Picture";

export type HandMove =
  /** The tip goes to x,y; the ring (diameter `ring`) circles rx,ry. */
  | { kind: "point"; x: number; y: number; rx: number; ry: number; ring: number }
  | { kind: "tap"; x: number; y: number }
  | { kind: "double"; x: number; y: number }
  | { kind: "swipe"; pts: [number, number][] }
  | { kind: "drag"; pts: [number, number][] };

/** What a step's gesture comes to on the board as it stands, in the board's coordinates. */
export function handFor(step: TutorialStep, s: GameState, g: BoardGeometry): HandMove | null {
  const { gesture } = step;
  if (!gesture) return null;
  const mid = (c: Coord): [number, number] => [
    g.gridX + (c.c + 0.5) * g.cell,
    g.gridY + (c.r + 0.5) * g.cell,
  ];

  switch (gesture.kind) {
    case "square": {
      const [x, y] = mid(gesture.cell);
      return { kind: "point", x, y: y + g.cell * 0.28, rx: x, ry: y, ring: g.cell * 0.96 };
    }
    case "point": {
      const along = (gesture.index + 0.5) * g.cell;
      const col = gesture.axis === "col";
      const rx = col ? g.gridX + along : g.gutter / 2;
      const ry = col ? g.gutter / 2 : g.gridY + along;
      return { kind: "point", x: rx, y: ry + g.clue / 2 + 2, rx, ry, ring: g.clue + 14 };
    }
    case "drag": {
      // From wherever the road has got to — or from the start, if it has gone
      // somewhere the answer doesn't.
      const { path } = s.puzzle;
      if (s.phase === "won") return null;
      const onTrack = s.route.every((c, i) => same(c, path[i]));
      const pts = path.slice(onTrack ? Math.max(0, s.route.length - 1) : 0).map(mid);
      return pts.length > 1 ? { kind: "drag", pts } : null;
    }
    default: {
      const todo = remaining(step.goal, s);
      if (todo.length === 0) return null;
      if (gesture.kind === "swipe" && todo.length > 1) return { kind: "swipe", pts: todo.map(mid) };
      const [x, y] = mid(todo[0]);
      return { kind: gesture.kind === "double" ? "double" : "tap", x, y };
    }
  }
}

/** The fingertip, as a fraction of the painted hand's box. */
const TIP_X = 0.56;
const TIP_Y = 0.03;

export function GuideHand({
  move,
  size,
  visible,
  width,
  height,
}: {
  move: HandMove;
  /** Glyph size. */
  size: number;
  /** False while the player is busy — the hand steps out of the way. */
  visible: boolean;
  /** The board's box, for the stroke guide. */
  width: number;
  height: number;
}) {
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const press = useRef(new Animated.Value(0)).current;
  const alpha = useRef(new Animated.Value(0)).current;
  const show = useRef(new Animated.Value(visible ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(show, {
      toValue: visible ? 1 : 0,
      duration: visible ? 260 : 120,
      useNativeDriver: true,
    }).start();
  }, [visible, show]);

  // One loop per gesture; a new gesture (or the same one re-asked) restarts it.
  const sig = JSON.stringify(move);
  useEffect(() => {
    const at = (x: number, y: number, ms: number, ease = Easing.inOut(Easing.quad)) =>
      Animated.timing(pos, { toValue: { x, y }, duration: ms, easing: ease, useNativeDriver: true });
    const to = (v: Animated.Value, value: number, ms: number) =>
      Animated.timing(v, { toValue: value, duration: ms, useNativeDriver: true });
    const tapOnce = [to(press, 1, 90), to(press, 0, 160)];
    const enter = (x: number, y: number) => [
      at(x + size * 0.55, y + size * 0.7, 0),
      Animated.parallel([to(alpha, 1, 220), at(x, y, 480, Easing.out(Easing.cubic))]),
    ];
    const leave = [Animated.delay(350), to(alpha, 0, 240), Animated.delay(450)];

    let seq: Animated.CompositeAnimation[];
    if (move.kind === "point") {
      const bob = [at(move.x, move.y + size * 0.14, 280), at(move.x, move.y, 280)];
      seq = [...enter(move.x, move.y), ...bob, ...bob, ...bob, ...leave];
    } else if (move.kind === "tap" || move.kind === "double") {
      seq = [
        ...enter(move.x, move.y),
        Animated.delay(120),
        ...tapOnce,
        ...(move.kind === "double" ? [Animated.delay(40), ...tapOnce] : []),
        Animated.delay(250),
        ...leave,
      ];
    } else {
      const [first, ...rest] = move.pts;
      seq = [
        ...enter(first[0], first[1]),
        to(press, 1, 120),
        ...rest.map(([x, y]) => at(x, y, 340, Easing.linear)),
        Animated.delay(160),
        to(press, 0, 160),
        ...leave,
      ];
    }
    alpha.setValue(0);
    press.setValue(0);
    const loop = Animated.loop(Animated.sequence(seq));
    loop.start();
    return () => loop.stop();
    // `sig` stands for `move`: a fresh object with the same gesture must not
    // restart the loop mid-demonstration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, size, pos, press, alpha]);

  const tipX = size * TIP_X;
  const tipY = size * TIP_Y;
  const ripple = size * 0.62;
  const opacity = Animated.multiply(alpha, show);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {move.kind === "swipe" || move.kind === "drag" ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: show }]}>
          <Svg width={width} height={height}>
            <Polyline
              points={move.pts.map(([x, y]) => `${x},${y}`).join(" ")}
              fill="none"
              stroke={theme.onDark}
              strokeOpacity={0.75}
              strokeWidth={Math.max(3, size * 0.09)}
              strokeDasharray={[1, size * 0.22]}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Animated.View>
      ) : null}

      {move.kind === "point" ? <Ring x={move.rx} y={move.ry} d={move.ring} show={show} /> : null}

      <Animated.View
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: size,
          height: size,
          opacity,
          transform: [
            { translateX: Animated.add(pos.x, -tipX) },
            { translateY: Animated.add(pos.y, -tipY) },
          ],
        }}
      >
        <Animated.View
          style={{
            position: "absolute",
            left: tipX - ripple / 2,
            top: tipY - ripple / 2,
            width: ripple,
            height: ripple,
            borderRadius: ripple / 2,
            backgroundColor: theme.onDark,
            opacity: between(press, 0, 0.6),
            transform: [{ scale: between(press, 0.3, 1) }],
          }}
        />
        <Animated.View
          style={{
            width: size,
            height: size,
            transform: [{ scale: between(press, 1, 0.88) }],
          }}
        >
          <Picture src={ICON_ART.hand} width={size} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** A ring breathing round a clue the lesson is talking about. */
function Ring({ x, y, d, show }: { x: number; y: number; d: number; show: Animated.Value }) {
  const beat = useSwing(1200);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: x - d / 2,
        top: y - d / 2,
        width: d,
        height: d,
        borderRadius: d / 2,
        borderWidth: 3,
        borderColor: theme.accent,
        opacity: show,
        transform: [{ scale: between(beat, 1, 1.18) }],
      }}
    />
  );
}

