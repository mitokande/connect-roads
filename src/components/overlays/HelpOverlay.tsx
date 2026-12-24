// The rules on one card: a board part-way through, what your finger does to it, and
// what the signs round it say — each drawn with the very glyph the board uses, so
// the help can't describe a board the player never sees.
//
// It is looked things up in, not read. Every entry is a name and a line or two; it
// used to be nine paragraphs, and the one a stuck player needed was in there
// somewhere. Whoever wants telling properly has the tutorial, which is the button.

import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { freshBoard, reduce, type GameState } from "../../game/play";
import type { Technique } from "../../game/tutorial";
import { HORZ } from "../../game/types";
import { font, radius, theme } from "../../theme";
import { Board } from "../board/Board";
import { ClaimGlyph, CrossGlyph } from "../board/Cell";
import { ClueSign } from "../board/ClueSign";
import { RoadPiece } from "../board/RoadPiece";
import { Button, pressed } from "../ui/Button";
import { ModalCard } from "../ui/Card";
import { Icon, type IconName } from "../ui/Icon";
import { RichText, Text } from "../ui/Text";

/** The side of the picture beside each entry. */
const T = 48;

/** The board in the picture, and how much of its road has been laid and then found. */
const SAMPLE_LEVEL = 5;
const SAMPLE_LAID = 5;
const SAMPLE_FOUND = 2;
const SAMPLE_W = 176;

/** A board part-way through — played, not posed, so it can't show what a board wouldn't. */
function sampleBoard(): GameState {
  const fresh = freshBoard(SAMPLE_LEVEL);
  const { path } = fresh.puzzle;
  let board = reduce(fresh, { type: "GRAB", cell: path[0] });
  for (const target of path.slice(1, SAMPLE_LAID)) board = reduce(board, { type: "DRAG", target });
  board = reduce(board, { type: "RELEASE" });
  for (const cell of path.slice(SAMPLE_LAID + 1).slice(0, SAMPLE_FOUND)) board = reduce(board, { type: "CLAIM", cell });
  return board;
}

export function HelpOverlay({
  techniques,
  onTechnique,
  onTutorial,
  onClose,
}: {
  /**
   * The tricks this player has been shown, each replayable. Only those: the help
   * is a reference, not a preview of what the ladder will ask for later.
   */
  techniques: Technique[];
  onTechnique: (technique: Technique) => void;
  /** The guided tutorial, from the top. */
  onTutorial: () => void;
  onClose: () => void;
}) {
  const sample = useMemo(sampleBoard, []);
  return (
    <ModalCard
      icon="flag"
      title="How to play"
      onClose={onClose}
      footer={
        <Button
          label="Play the tutorial"
          icon={<Icon name="hand" size={28} style={{ marginVertical: -4 }} />}
          onPress={onTutorial}
        />
      }
    >
      <View style={styles.goal}>
        {/* A picture of a board: nothing on it to press, and the line below says it all. */}
        <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Board
            puzzle={sample.puzzle}
            marks={sample.marks}
            route={sample.route}
            phase={sample.phase}
            width={SAMPLE_W}
            onTap={NOTHING}
            onClaim={NOTHING}
            onPaint={NOTHING}
            onGrab={NOTHING}
            onDrag={NOTHING}
            onRelease={NOTHING}
          />
        </View>
        <RichText style={styles.goalText}>
          Lay *one road* from the start line to the flag. Each number counts the road squares in its row or column.
        </RichText>
      </View>

      <Section title="Your moves">
        <Entry art={<Square><ClaimGlyph size={T} /></Square>} title="Double tap">
          Road goes here. A wrong guess costs a heart, so be sure.
        </Entry>
        <Entry art={<Square><CrossGlyph size={T} /></Square>} title="Tap, or swipe">
          No road here. These are your own notes: free, and never checked.
        </Entry>
        <Entry art={<Square><RoadPiece size={T} piece={HORZ} /></Square>} title="Drag the road">
          From the start line, whenever you like. Drag back along it to rub it out.
        </Entry>
        <Entry art={<Square><ClaimGlyph size={T} ways={STRETCHED} /></Square>} title="Drag into a new square">
          Push the road, or a square you've found, into a blank one. It's the same guess as a double tap.
        </Entry>
      </Section>

      <Section title="What the numbers say">
        <Entry art={<Clue done />} title="Green">
          All the road in this line is found. The rest is crossed out for you.
        </Entry>
        <Entry art={<Clue warn />} title="Red triangle">
          You've crossed out too much. This line has no room left for its road.
        </Entry>
      </Section>

      <Section title="Along the way">
        <Entry art={<Thing name="heart" />} title="Hearts become stars">
          Three to a board. The ones left at the end are its stars, and stars open paint jobs in the garage.
        </Entry>
        <Entry art={<Thing name="bulb" />} title="Hints">
          The next thing you can work out, and why. Each new level you clear earns one.
        </Entry>
        <Entry art={<Thing name="calendar" />} title="Daily road">
          A new board every day, the same for everyone. Build it several days running and your streak grows.
        </Entry>
      </Section>

      {techniques.length ? (
        <Section title="Tricks you've learned">
          {techniques.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`${t.name}. ${t.rule.replaceAll("*", "")}`}
              accessibilityHint="Plays this trick's lesson again"
              onPress={pressed(() => onTechnique(t))}
              style={({ pressed: down }) => down && styles.down}
            >
              <Entry
                art={<Thing name="wand" />}
                title={t.name}
                go={<Ionicons name="play-circle" size={28} color={theme.accent} />}
              >
                {t.rule}
              </Entry>
            </Pressable>
          ))}
        </Section>
      ) : null}
    </ModalCard>
  );
}

const NOTHING = () => {};
/** A claim reaching out to both sides, as one half-way through being stretched does. */
const STRETCHED = HORZ;

/** Entries under one heading, in a hollow of the card. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <Text accessibilityRole="header" style={styles.section}>
        {title}
      </Text>
      <View style={styles.group}>{children}</View>
    </>
  );
}

function Entry({
  art,
  title,
  go,
  children,
}: {
  art: React.ReactNode;
  title: string;
  /** At the end of an entry that can be pressed: where it goes. */
  go?: React.ReactNode;
  children: string;
}) {
  return (
    <View style={styles.entry}>
      {art}
      <View style={styles.words}>
        <Text style={styles.title}>{title}</Text>
        <RichText style={styles.body} strong={styles.strong}>
          {children}
        </RichText>
      </View>
      {go}
    </View>
  );
}

/** A square of lawn off the board, with what the player puts on it. */
function Square({ children }: { children: React.ReactNode }) {
  return <View style={[styles.art, styles.lawn]}>{children}</View>;
}

/** One of the board's own signs, in either of the ways it can turn. */
function Clue({ done = false, warn = false }: { done?: boolean; warn?: boolean }) {
  return (
    <View style={styles.art}>
      <ClueSign value={3} index={0} column size={T} badge={34} done={done} warn={warn} dim={false} pointed={false} fogged={false} />
    </View>
  );
}

function Thing({ name }: { name: IconName }) {
  return (
    <View style={styles.art}>
      <Icon name={name} size={40} />
    </View>
  );
}

const styles = StyleSheet.create({
  goal: { alignItems: "center", gap: 10 },
  goalText: { fontSize: 16, lineHeight: 22, color: theme.text, fontFamily: font.medium, textAlign: "center" },
  section: { fontSize: 17, fontFamily: font.bold, color: theme.text, marginTop: 18, marginBottom: 7, marginLeft: 4 },
  group: {
    backgroundColor: theme.panelWell,
    borderRadius: radius.md + 4,
    borderWidth: 1.5,
    borderColor: theme.panelLine,
    overflow: "hidden",
    paddingVertical: 4,
  },
  entry: { flexDirection: "row", gap: 12, paddingVertical: 8, paddingHorizontal: 10, alignItems: "center" },
  down: { backgroundColor: theme.panelLine },
  art: { width: T, height: T, alignItems: "center", justifyContent: "center" },
  lawn: { borderRadius: 11, overflow: "hidden", backgroundColor: theme.lawnA },
  words: { flex: 1 },
  title: { fontSize: 16.5, lineHeight: 21, fontFamily: font.bold, color: theme.text },
  body: { fontSize: 14.5, lineHeight: 19, color: theme.textDim, fontFamily: font.medium },
  strong: { fontFamily: font.semi, color: theme.text },
});
