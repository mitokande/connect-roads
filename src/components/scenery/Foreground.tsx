// The near corners of each region: painted props standing on the nearest hill,
// either side of the tools — a fence and a sheep in the meadows, a snowman in
// Frost Valley, a stretch of castle wall on Castle Hill.
//
// The far ridge says where a region is, but on the board screen the board stands
// in front of it; the bottom corners of the screen are the stretch of landscape
// the player's eye actually passes on the way to the tools. Everything here is
// close and side-on, in full colour where the ridge is in the haze.
//
// It is all still. The sky already carries the motion (`SkyLife`, the weather);
// the corners are furniture. And nothing stands in the middle third, where the
// buttons are.

import React from "react";
import { StyleSheet, View } from "react-native";

import { PROP_ART } from "../../art";
import type { RegionId } from "../../game/levels";
import { Picture } from "../ui/Picture";

/**
 * A prop: what it is, how tall it stands, and how far in from its edge of the
 * screen — negative runs it off the side, which is what makes a corner read as
 * part of something bigger. In units of about a twentieth of the screen's width.
 * Those listed later stand in front.
 */
type Prop = readonly [name: keyof typeof PROP_ART, tall: number, inset: number];

const SCENES: Record<RegionId, { left: readonly Prop[]; right: readonly Prop[] }> = {
  meadow: { left: [["sunflowers", 3.6, 0.3], ["fence", 2.1, -0.9]], right: [["sheep", 2.7, -0.4]] },
  village: { left: [["picket", 2.5, -0.7]], right: [["postbox", 3.6, -0.3]] },
  market: { left: [["crates", 3, -0.6]], right: [["stall", 3.7, -0.7]] },
  riverside: { left: [["railing", 4.8, -0.5]], right: [["reeds", 3.4, -0.4]] },
  metropolis: { left: [["hydrant", 4.8, -0.3]], right: [["bench", 3.2, -0.8]] },
  pass: { left: [["pine", 4.8, -1]], right: [["signpost", 4, -0.8]] },
  summit: { left: [["flags", 3.4, -1]], right: [["cairn", 3.2, -0.2]] },
  harbour: { left: [["bucket", 2.9, -0.7]], right: [["parasol", 4.2, -0.9]] },
  orchard: { left: [["appletree", 4.8, -1.4]], right: [["barrow", 2.9, -0.9]] },
  canyon: { left: [["saguaro", 4.6, -0.5]], right: [["canyonrock", 3.6, -1.1]] },
  isles: { left: [["palm", 5.2, -1.4]], right: [["torches", 4.2, -0.8]] },
  frost: { left: [["snowman", 4.2, -0.4]], right: [["snowpine", 4.6, -1.1]] },
  lantern: { left: [["lanternpost", 4.3, -0.5]], right: [["lanterns", 4, -0.6]] },
  ember: { left: [["lava", 3.3, -1]], right: [["vent", 3.8, -0.6]] },
  blossom: { left: [["cherry", 4.8, -1.4]], right: [["stonelantern", 3.8, -0.6]] },
  castle: { left: [["wall", 3.2, -1], ["bush", 1.7, 1.2]], right: [["tower", 5, -0.4]] },
};

/** How far the ground line is above the foot of the screen, in units. */
const GROUND = 0.35;

/**
 * Over a stretch `w` wide whose foot is `h` down. `scale` shrinks the props for
 * somewhere further off than the bottom of the screen.
 */
export const Foreground = React.memo(function Foreground({
  region,
  w,
  h,
  scale = 1,
}: {
  region: RegionId;
  w: number;
  h: number;
  scale?: number;
}) {
  const unit = Math.max(16, Math.min(34, w * 0.058)) * scale;
  const place = ([name, tall, inset]: Prop, side: "left" | "right") => {
    const { src, aspect } = PROP_ART[name];
    const height = tall * unit;
    return (
      <Picture
        key={`${side}:${name}`}
        src={src}
        width={height * aspect}
        height={height}
        style={{ position: "absolute", top: h - height - GROUND * unit, [side]: inset * unit }}
      />
    );
  };
  const { left, right } = SCENES[region];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {left.map((p) => place(p, "left"))}
      {right.map((p) => place(p, "right"))}
    </View>
  );
});
