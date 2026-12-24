// The world the board sits in: a painted landscape, and the sky over it.
//
// **Each region is its own painting** (`BACK_ART`): windmills over the meadows, a
// skyline past the city's parks, a lighthouse on the harbour, a volcano on Ember
// Ridge. The land is painted and the sky is drawn, for one reason: every screen
// wants the horizon somewhere else — high behind the home screen's diorama, low
// under the board — so the painting is hung by its horizon, and the sky above it
// and the land below carry on in the two colours it ends in. One picture fits
// every screen, a small phone's and an iPad's, without being stretched.
//
// **It runs to the edges of the glass.** The screens keep inside the notch and the
// home indicator; the world behind them doesn't stop there, so this reaches back out
// past its parent by exactly those insets. What a screen asks for — the horizon, the
// sky it leaves showing — is still measured on the part it has to itself.
//
// Only the sky moves, and slowly — the backdrop is there to make the board
// feel like an object in a place, and anything busier would compete with the
// puzzle. Every motion is a native-driver transform or opacity, so the scenery
// costs the JS thread nothing while the player is dragging road. And it is
// memoised on its props: the game screen re-renders on every step of road, and
// the sky has no reason to be redrawn with it.

import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaFrame, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";

import { BACK_ART, BACK_TALL, SHADE_ART, SKY_ART } from "../../art";
import type { RegionId } from "../../game/levels";
import { lookFor } from "../../theme";
import { Picture } from "../ui/Picture";
import { Foreground } from "./Foreground";
import { darker, lighter, rnd } from "./kit";
import { SkyLife } from "./SkyLife";
import { WeatherLayer } from "./WeatherLayer";

export const Scenery = React.memo(function Scenery({
  horizon = 0.62,
  sun = true,
  width,
  height,
  region,
  life,
  foreground = false,
}: {
  /** Where the land meets the sky, as a fraction of the height inside the insets. */
  horizon?: number;
  /** The sun, or the night's moon. */
  sun?: boolean;
  /** The size of a parent that already covers the whole screen, insets and all. */
  width?: number;
  height?: number;
  /** Whose world to draw; the classic one when unset. */
  region?: RegionId;
  /**
   * The stretch of sky (fractions of the same height) where the region's sky life
   * flies — the part of the sky the screen leaves showing. None when unset.
   */
  life?: readonly [number, number];
  /** The region's props along the bottom corners: a fence and a sheep, a snowman, a castle wall. */
  foreground?: boolean;
}) {
  const frame = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const covered = height !== undefined;
  const w = width ?? frame.width;
  const h = height ?? frame.height;
  const out = covered ? NO_INSETS : insets;
  const room = h - out.top - out.bottom;
  const base = out.top + room * horizon;
  const look = lookFor(region);
  const back = BACK_ART[region ?? "classic"];

  const tall = Math.ceil(w * BACK_TALL);
  const top = Math.round(base - tall * back.horizon);
  // Ids are looked up across the whole page on the web, so each sky has its own.
  const id = `sky-${region ?? "classic"}`;

  return (
    <View
      pointerEvents="none"
      style={[styles.world, { left: -out.left, top: -out.top, width: w, height: h, backgroundColor: back.foot }]}
    >
      {top > 0 ? (
        <Svg width={w} height={top + 1} style={styles.at0}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={darker(back.seam, 0.08)} />
              <Stop offset="1" stopColor={back.seam} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={w} height={top + 1} fill={`url(#${id})`} />
        </Svg>
      ) : null}
      <Picture src={back.src} width={w} height={tall} stretch style={[styles.at0, { top }]} />
      {look.weather === "stars" ? <StarField w={w} h={base * 0.82} /> : null}
      <View style={{ position: "absolute", left: 0, top: out.top, width: w, height: room }}>
        {sun ? look.night ? <Moon w={w} h={room} /> : <Sun w={w} h={room} colour={look.sun} /> : null}
      </View>
      <WeatherLayer key={look.weather} kind={look.weather} look={look} w={w} h={h} base={base} />
      <View style={{ position: "absolute", left: 0, top: out.top, width: w, height: room }}>
        {life && region ? <SkyLife key={region} region={region} w={w} h={room} band={life} /> : null}
      </View>
      {foreground && region ? <Foreground region={region} w={w} h={h} /> : null}
    </View>
  );
});

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

// --- the sky ------------------------------------------------------------------

/** Up on the left, where the light on everything in the game comes from. */
const SUN_X = 0.15;
const SUN_Y = 0.1;

/** A warm ball of light in a wide soft glow, brightest where the light comes from. */
function Sun({ w, h, colour }: { w: number; h: number; colour: string }) {
  const id = `sun-${colour.slice(1)}`;
  const glow = Math.min(w, h) * 0.95;
  const disc = glow * 0.15;
  const at = (d: number) => ({ position: "absolute" as const, left: w * SUN_X - d / 2, top: h * SUN_Y - d / 2 });
  return (
    <>
      <Picture src={SHADE_ART.glow} width={glow} tint={colour} style={[at(glow), { opacity: 0.6 }]} />
      <Svg width={disc} height={disc} viewBox="0 0 100 100" style={at(disc)}>
        <Defs>
          <RadialGradient id={id} cx="40" cy="36" r="52" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.45" stopColor={lighter(colour, 0.7)} />
            <Stop offset="1" stopColor={lighter(colour, 0.15)} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={49} fill={lighter(colour, 0.5)} opacity={0.35} />
        <Circle cx={50} cy={50} r={41} fill={`url(#${id})`} />
      </Svg>
    </>
  );
}

function Moon({ w, h }: { w: number; h: number }) {
  const { src, aspect } = SKY_ART.moon;
  const size = Math.min(w, h) * 0.17;
  const glow = size * 3.4;
  const at = (dw: number, dh: number) => ({ position: "absolute" as const, left: w * SUN_X - dw / 2, top: h * SUN_Y - dh / 2 });
  return (
    <>
      <Picture src={SHADE_ART.glow} width={glow} tint="#FFF1C4" style={[at(glow, glow), { opacity: 0.28 }]} />
      <Picture src={src} width={size * aspect} height={size} style={at(size * aspect, size)} />
    </>
  );
}

/** The night's fixed stars, thinning towards the horizon. */
function StarField({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h} style={styles.at0}>
      {Array.from({ length: 60 }, (_, i) => (
        <Circle
          key={i}
          cx={rnd(i, 20) * w}
          cy={Math.pow(rnd(i, 21), 1.6) * h}
          r={0.6 + rnd(i, 22) * 1.1}
          fill="#FFFFFF"
          opacity={0.35 + rnd(i, 23) * 0.5}
        />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  world: { position: "absolute", overflow: "hidden" },
  at0: { position: "absolute", left: 0, top: 0 },
});
