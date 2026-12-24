// Three slots. In play they are hearts, and a lost one bursts as it goes; on a
// win the hearts still standing turn into stars, one after another, each with
// its own note a step higher than the last. The score is never a new number to
// read — it is the thing the player was already watching all game, paid out.

import { useEffect, useRef } from "react";
import { Animated, StyleSheet } from "react-native";

import { MAX_HEARTS } from "../../game/play";
import { haptics } from "../../haptics";
import { sound } from "../../sound";
import { Chip } from "../ui/Chip";
import { Icon } from "../ui/Icon";

/** When the first star lands after the win, and how long until the next. */
const FIRST_STAR = 650;
const NEXT_STAR = 330;

export function Hearts({ hearts, stars, height }: { hearts: number; stars: boolean; height: number }) {
  return (
    <Chip
      height={height}
      style={styles.row}
      label={stars ? `${hearts} of ${MAX_HEARTS} stars` : `${hearts} of ${MAX_HEARTS} hearts left`}
    >
      {Array.from({ length: MAX_HEARTS }, (_, i) => (
        <Slot key={i} full={i < hearts} star={stars && i < hearts} stars={stars} index={i} />
      ))}
    </Chip>
  );
}

function Slot({
  full,
  star,
  stars,
  index,
}: {
  full: boolean;
  star: boolean;
  /** The slots are the score now, so a spent one is a star not earned. */
  stars: boolean;
  index: number;
}) {
  const pop = useRef(new Animated.Value(1)).current;
  const was = useRef({ full, star });

  useEffect(() => {
    const prev = was.current;
    was.current = { full, star };
    const settle = (tension: number) =>
      Animated.spring(pop, { toValue: 1, friction: 4, tension, useNativeDriver: true }).start();
    if (!prev.star && star) {
      pop.setValue(0);
      const t = setTimeout(() => {
        sound.star(index + 1);
        haptics.tap();
        settle(140);
      }, FIRST_STAR + index * NEXT_STAR);
      return () => clearTimeout(t);
    }
    if (prev.full && !full) {
      // A heart lost: it swells and snaps away.
      pop.setValue(1.7);
      settle(160);
    } else if (prev.star && !star) pop.setValue(1);
  }, [full, star, index, pop]);

  const name = star ? "star" : full ? "heart" : stars ? "starOff" : "heartOff";
  const turn = pop.interpolate({ inputRange: [0, 1, 1.7], outputRange: ["-90deg", "0deg", "12deg"] });
  return (
    <Animated.View style={[styles.slot, { transform: [{ scale: pop }, { rotate: turn }] }]}>
      <Icon name={name} size={star || stars ? 32 : 29} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 4, paddingHorizontal: 10 },
  slot: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
});
