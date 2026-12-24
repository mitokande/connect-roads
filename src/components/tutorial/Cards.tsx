// How a course ends: the basics on the whole rulebook at a glance, a trick on its
// own name and rule.

import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { Technique } from "../../game/tutorial";
import { font, theme } from "../../theme";
import { ClaimGlyph, CrossGlyph } from "../board/Cell";
import { Button, pressed } from "../ui/Button";
import { SignCard } from "../ui/Card";
import { Icon, type IconName } from "../ui/Icon";
import { RichText, Text } from "../ui/Text";

/** The whole rulebook, one glance: three gestures and what a slip costs. */
export function Recap({ go = "Let's play!", onPlay, onAgain }: { go?: string; onPlay: () => void; onAgain: () => void }) {
  const T = 44;
  return (
    <Card icon="flag" title="You're ready!">
      <RecapRow art={<ClaimGlyph size={T} />} strong="Double tap" rest=" — road goes here" />
      <RecapRow art={<CrossGlyph size={T} />} strong="Tap / swipe" rest=" — no road (free)" />
      <RecapRow
        art={<Icon name="heart" size={34} />}
        strong="Wrong road"
        rest=" — costs a heart"
        plain
      />
      <RecapRow
        art={<Icon name="car" size={36} />}
        strong="Drag"
        rest=" — start to flag"
        plain
      />
      <Button label={go} size="lg" onPress={onPlay} style={{ marginTop: 6 }} />
      <Again onPress={onAgain} />
    </Card>
  );
}

/**
 * The end of a technique's course: what the trick is called and the rule in one
 * line, so the name the player carries away is attached to the move they just
 * made — then on to the board that needs it.
 */
export function TechniqueCard({
  technique,
  go,
  onPlay,
  onAgain,
}: {
  technique: Technique;
  /** What the button goes on to; without it, it only closes. */
  go?: string;
  onPlay: () => void;
  onAgain: () => void;
}) {
  return (
    <Card icon="wand" title={technique.name}>
      <Text style={styles.trickKicker}>That's a new trick</Text>
      <RichText style={styles.trickRule}>{technique.rule}</RichText>
      <Button
        label={go ?? "Got it"}
        size="lg"
        onPress={onPlay}
        style={{ marginTop: 16 }}
        icon={go ? <Icon name="car" size={34} style={{ marginVertical: -4 }} /> : undefined}
      />
      <Again onPress={onAgain} />
    </Card>
  );
}

function Card({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.slot}>
      <SignCard icon={icon} title={title}>
        <View style={styles.inside}>{children}</View>
      </SignCard>
    </View>
  );
}

function Again({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={8} onPress={pressed(onPress)} style={{ marginTop: 12 }}>
      <Text style={styles.again}>Watch again</Text>
    </Pressable>
  );
}

function RecapRow({
  art,
  strong,
  rest,
  plain,
}: {
  art: React.ReactNode;
  strong: string;
  rest: string;
  /** An icon rather than a board square — no lawn behind it. */
  plain?: boolean;
}) {
  return (
    <View style={styles.recapRow}>
      <View style={[styles.tile, plain && styles.tilePlain]}>{art}</View>
      <Text style={styles.recapText}>
        <Text style={styles.strong}>{strong}</Text>
        {rest}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  strong: { fontFamily: font.bold, color: theme.accentDark },
  slot: { width: "100%", maxWidth: 380 },
  inside: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 18 },
  trickKicker: {
    fontSize: 15,
    fontFamily: font.semi,
    color: theme.textDim,
    textAlign: "center",
    marginBottom: 4,
  },
  trickRule: {
    fontSize: 17,
    lineHeight: 24,
    fontFamily: font.medium,
    color: theme.text,
    textAlign: "center",
  },
  recapRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 12 },
  tile: {
    width: 44,
    height: 44,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: theme.lawnA,
    alignItems: "center",
    justifyContent: "center",
  },
  tilePlain: { backgroundColor: theme.panelWell },
  recapText: { flex: 1, fontSize: 17, fontFamily: font.medium, color: theme.text },
  again: { textAlign: "center", fontFamily: font.semi, fontSize: 15, color: theme.textDim },
});
