// A row or column's count, as a round sign on the tray's rail (`ClueRail`): paper while there is
// road left to find, green once it is all found — and a red-rimmed warning
// triangle when the player has ruled out too much for it to be met.

import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Ellipse, Polygon } from "react-native-svg";

import { font, theme } from "../../theme";
import { Shade } from "../ui/Shade";
import { Text } from "../ui/Text";
import { ClueRing } from "./Rings";

export const ClueSign = React.memo(function ClueSign({
  value,
  done,
  warn,
  size,
  badge,
  dim,
  pointed,
  fogged,
  column,
  index,
}: {
  value: number;
  done: boolean;
  /** The player has ruled out too much of this line for the clue to be met. */
  warn: boolean;
  /** The square the sign stands beside. */
  size: number;
  /** Diameter of the sign the number is painted on. */
  badge: number;
  /** The board is won — there is nothing left to count. */
  dim: boolean;
  /** A hint's reason rests on this line. */
  pointed: boolean;
  /** The count is hidden: the sign is a cloud with a ?, and says nothing else. */
  fogged: boolean;
  /** Counts a column, and so stands above the tray rather than beside it. */
  column: boolean;
  index: number;
}) {
  const count = fogged ? "hidden" : `${value}${done ? ", all found" : warn ? ", too much ruled out" : ""}`;
  return (
    <View
      accessible
      accessibilityLabel={`${column ? "Column" : "Row"} ${index + 1}: ${count}`}
      style={[column ? { width: size } : { height: size }, styles.box, dim && styles.dim]}
    >
      {pointed ? <ClueRing badge={badge} /> : null}
      {fogged ? (
        <FogSign badge={badge} />
      ) : warn ? (
        <WarningSign value={value} badge={badge} />
      ) : (
        <RoundSign value={value} badge={badge} done={done} />
      )}
    </View>
  );
});

function RoundSign({ value, badge, done }: { value: number; badge: number; done: boolean }) {
  return (
    <View
      style={[
        styles.round,
        {
          width: badge,
          height: badge,
          borderRadius: badge / 2,
          backgroundColor: done ? theme.good : theme.panel,
          borderColor: done ? theme.goodDark : theme.panelEdge,
        },
      ]}
    >
      <Shade round />
      <Text
        allowFontScaling={false}
        style={{
          fontSize: Math.max(12, badge * 0.6),
          lineHeight: Math.max(14, badge * 0.72),
          fontFamily: font.bold,
          color: done ? theme.onDark : theme.text,
          includeFontPadding: false,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

/**
 * A fogged clue: the sign is lost in cloud, and only a ? shows through.
 *
 * A misty grey-blue puff rather than the paper disc, so it never reads as a
 * count that happens to be unset; and it never turns green or red — either would
 * tell the player what the count is, which is the one thing fog keeps.
 */
function FogSign({ badge }: { badge: number }) {
  const w = badge + 6;
  const h = badge;
  return (
    <View style={{ width: w, height: h, alignItems: "center", justifyContent: "center" }}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Ellipse cx={w * 0.3} cy={h * 0.58} rx={w * 0.26} ry={h * 0.3} fill={theme.fog} />
        <Ellipse cx={w * 0.55} cy={h * 0.42} rx={w * 0.3} ry={h * 0.36} fill={theme.fog} />
        <Ellipse cx={w * 0.74} cy={h * 0.6} rx={w * 0.22} ry={h * 0.28} fill={theme.fog} />
        <Ellipse cx={w * 0.5} cy={h * 0.68} rx={w * 0.4} ry={h * 0.2} fill={theme.fog} />
      </Svg>
      <Text
        allowFontScaling={false}
        style={{
          fontSize: Math.max(12, badge * 0.55),
          lineHeight: Math.max(14, badge * 0.66),
          fontFamily: font.bold,
          color: theme.fogInk,
          includeFontPadding: false,
          marginTop: badge * 0.06,
        }}
      >
        ?
      </Text>
    </View>
  );
}

/**
 * An over-crossed clue: a road **warning sign**, not a red disc.
 *
 * Settled and over-crossed used to differ by colour alone — green against red,
 * the one pair the commonest colour blindness can't tell apart — and on a board
 * whose whole bargain is that what it shows can be trusted, a warning some
 * players can't see is no warning. A shape says it to everyone, and the red-rimmed
 * triangle is the sign every road already uses for "something is wrong ahead".
 *
 * It stays inside the gutter: the round sign is at most `gutter − 6` across, and
 * the triangle takes exactly those 6 back, so nothing shifts when a clue flips.
 * The digit sits low, where the triangle is wide enough to hold it.
 */
function WarningSign({ value, badge }: { value: number; badge: number }) {
  const w = badge + 6;
  const tall = w * 0.87; // equilateral
  const drop = 2.5; // the bottom edge every sign on the board stands on
  const rim = Math.max(2, badge * 0.11);
  const inset = rim / 2 + 0.5;
  const tri = (dy: number) =>
    `${w / 2},${inset + dy} ${w - inset},${tall - inset + dy} ${inset},${tall - inset + dy}`;
  const fontSize = Math.max(11, badge * 0.5);
  const lineHeight = fontSize * 1.2;
  const mid = inset + 0.62 * (tall - 2 * inset);
  return (
    <View style={{ width: w, height: tall + drop }}>
      <Svg width={w} height={tall + drop} style={StyleSheet.absoluteFill}>
        <Polygon
          points={tri(drop)}
          fill={theme.dangerDark}
          stroke={theme.dangerDark}
          strokeWidth={rim}
          strokeLinejoin="round"
        />
        <Polygon
          points={tri(0)}
          fill={theme.panel}
          stroke={theme.danger}
          strokeWidth={rim}
          strokeLinejoin="round"
        />
      </Svg>
      <Text
        allowFontScaling={false}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: mid - lineHeight / 2,
          textAlign: "center",
          fontSize,
          lineHeight,
          fontFamily: font.bold,
          color: theme.text,
          includeFontPadding: false,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "center" },
  dim: { opacity: 0.55 },
  round: {
    borderWidth: 1,
    borderBottomWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#2A1A10",
    shadowOpacity: 0.35,
    shadowRadius: 2.5,
    shadowOffset: { width: 0.5, height: 1.5 },
    elevation: 2,
  },
});
