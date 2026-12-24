// Every level, as a road trip. Each band is a region with its own name, colour,
// lawn and tray, and the levels are stops along one winding road through it —
// the bands are the difficulty curve, so drawing them as a journey shows the
// player exactly what they're climbing and how far they've come.
//
// Six hundred stops are too many to put on screen at once, so the map is a list
// of regions (`Region`) that draws only the ones near the screen, and it opens
// scrolled to wherever the car is. Looking further ahead is a long way from there,
// so once the car is off the screen a button brings the map back to it.
//
// The header floats over the map, which runs on under it to the top of the glass: a
// list cut off along a line in the middle of the sky looked like a page that had
// failed to load.

import Ionicons from "@expo/vector-icons/Ionicons";
import { useMemo, useRef, useState } from "react";
import { FlatList, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { openAll } from "../../debug";
import { fleetById, totalStars } from "../../game/garage";
import { BANDS, bandLevels, type Band } from "../../game/levels";
import type { Progress } from "../../game/progress";
import { useRoom } from "../../hooks/useRoom";
import { font, theme } from "../../theme";
import { Region, regionHeight, rowTop } from "../map/Region";
import { Scenery } from "../scenery/Scenery";
import { IconButton } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { Icon } from "../ui/Icon";
import { Sign, signInk } from "../ui/Sign";
import { Text } from "../ui/Text";

/** The list's padding either side, and above the first region, under the header. */
const PAD = 14;
const HEADER = 62;
const SIDES = 36;
const MAP_MAX = 460;
/** How far down the screen the car's row lands when the map opens. */
const CAR_FROM_TOP = 165;

/**
 * Every region's height and where it starts, worked out rather than measured: the
 * list only draws the regions near the screen, and has to know where the rest are
 * without drawing them.
 */
const PLACES = (() => {
  let offset = 0;
  return BANDS.map((band, index) => {
    const length = regionHeight(bandLevels(band).length);
    const place = { index, length, offset };
    offset += length;
    return place;
  });
})();

export function LevelsScreen({
  progress,
  onPick,
  onBack,
}: {
  progress: Progress;
  onPick: (level: number) => void;
  onBack: () => void;
}) {
  const { width, height } = useRoom();
  const insets = useSafeAreaInsets();
  /** Down to the first region: the notch, and the header floating under it. */
  const top = insets.top + HEADER;
  const mapW = Math.min(width - SIDES, MAP_MAX);
  const list = useRef<FlatList<Band>>(null);
  const stars = useMemo(() => totalStars(progress.stars), [progress.stars]);
  const paint = fleetById(progress.fleet).paints[0];
  const open = openAll(progress);

  // How far the list is scrolled when the car's row of stops is where it should be.
  const carAt = useMemo(() => {
    const at = BANDS.findIndex((band) => bandLevels(band).includes(progress.unlockedLevel));
    const stop = progress.unlockedLevel - BANDS[at].first;
    return Math.max(0, PLACES[at].offset + rowTop(stop) - CAR_FROM_TOP);
  }, [progress.unlockedLevel]);

  const scrolled = useRef(false);
  const openOnCar = () => {
    if (scrolled.current) return;
    scrolled.current = true;
    setTimeout(() => list.current?.scrollToOffset({ offset: carAt, animated: false }), 0);
  };

  /** Which way the car is, once it is off the screen. */
  const [away, setAway] = useState<"up" | "down" | null>(null);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!scrolled.current) return;
    const past = e.nativeEvent.contentOffset.y - carAt;
    setAway(past > CAR_FROM_TOP + HEADER ? "up" : past < CAR_FROM_TOP - height ? "down" : null);
  };

  return (
    <View style={styles.page}>
      <Scenery horizon={0.55} />
      <FlatList
        ref={list}
        data={BANDS}
        keyExtractor={(band) => `${band.first}`}
        getItemLayout={(_, index) => ({ ...PLACES[index], offset: PLACES[index].offset + top })}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={5}
        onLayout={openOnCar}
        onScroll={onScroll}
        scrollEventThrottle={64}
        contentContainerStyle={{
          width: mapW + SIDES,
          paddingHorizontal: PAD,
          paddingTop: top,
          paddingBottom: insets.bottom + 60,
        }}
        style={{ alignSelf: "center", marginTop: -insets.top, marginBottom: -insets.bottom }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <Region band={item} width={mapW} progress={progress} open={open} paint={paint} onPick={onPick} />
        )}
        ListFooterComponent={<Text style={styles.footer}>More roads coming soon!</Text>}
      />

      <View pointerEvents="box-none" style={styles.header}>
        <IconButton label="Back" onPress={onBack}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </IconButton>
        <Sign faceStyle={styles.sign}>
          <Text style={[styles.title, signInk(theme.tealDark)]}>Road Trip</Text>
        </Sign>
        <Chip label={`${stars} stars`}>
          <Icon name="star" size={24} />
          {`${stars}`}
        </Chip>
      </View>

      {away ? (
        <View pointerEvents="box-none" style={styles.back}>
          <IconButton
            size={58}
            label="Back to your car"
            badge={<Ionicons name={away === "up" ? "arrow-up" : "arrow-down"} size={14} color="#FFFFFF" />}
            onPress={() => list.current?.scrollToOffset({ offset: carAt, animated: true })}
          >
            <Icon name="car" size={40} />
          </IconButton>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: {
    position: "absolute",
    top: 6,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  sign: { height: 42, justifyContent: "center", paddingHorizontal: 20 },
  title: { fontSize: 23, lineHeight: 28, fontFamily: font.bold },
  back: { position: "absolute", right: 16, bottom: 18 },
  footer: { textAlign: "center", fontFamily: font.semi, fontSize: 15, color: theme.textDim, marginTop: 4 },
});
