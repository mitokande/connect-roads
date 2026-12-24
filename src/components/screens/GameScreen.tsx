// The board screen: header, the hearts, the one instruction that matters right
// now, the board itself, and the tools under it.
//
// Its slots don't move. The win's title takes the banner's place and its buttons
// the tools' (see `WinCelebration`), so the board stays exactly where the player
// finished it, and every height here is fixed so that one of them changing never
// re-centres the stage and jogs the board under a finger.

import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import { Animated, StyleSheet, useWindowDimensions, View } from "react-native";

import { foundTotal, roadTotal } from "../../game/board";
import { dayOf, isDaily, WEEKDAYS, weekday } from "../../game/daily";
import { fleetById } from "../../game/garage";
import { bandFor, regionForSize, type Band } from "../../game/levels";
import { useRoom } from "../../hooks/useRoom";
import { between, fadeIn, useArrival } from "../../motion";
import { touchFeel, useBoardFeel } from "../../state/useBoardFeel";
import type { Game } from "../../state/useGame";
import { font, REGIONS, theme } from "../../theme";
import { Board } from "../board/Board";
import { ClaimGlyph } from "../board/Cell";
import { TRAY_EDGES } from "../board/Tray";
import { Banner, bannerBox } from "../game/Banner";
import { Hearts } from "../game/Hearts";
import { RegionWelcome } from "../game/RegionWelcome";
import { WinActions, WinConfetti, WinTitle } from "../game/WinCelebration";
import { FailOverlay } from "../overlays/FailOverlay";
import { HintOffer } from "../overlays/HintOffer";
import { RestartConfirm } from "../overlays/RestartConfirm";
import { Scenery } from "../scenery/Scenery";
import { HelpGlyph, IconButton } from "../ui/Button";
import { Chip } from "../ui/Chip";
import { Icon } from "../ui/Icon";
import { Meter } from "../ui/Meter";
import { Sign, signInk } from "../ui/Sign";
import { Text } from "../ui/Text";

/**
 * The sky that shows on the board screen: under the header, round the banner.
 * Fixed, so `Scenery`'s memo holds across the re-render every step of road makes.
 */
const SKY_BAND = [0.085, 0.2] as const;
/**
 * How much height has to be going spare for it. Any less — a short phone, a tablet on
 * its side — and the banner closes over it: a balloon was a sliver between two chips.
 */
const SKY_AIR = 50;
/** How much of that is kept above the board rather than shared out, for it to fly in. */
const SKY_ROOM = 36;

/** How long a region's welcome stays up if the player doesn't move first. */
const WELCOME_MS = 3600;

/**
 * Heights of everything that isn't the board. A short phone gets tighter ones:
 * the board is what the screen is for, and 40px of air round it is worth two
 * millimetres a square. `CHROME` is their sum, plus the header and the tray's
 * edges, so the board is given exactly what is left.
 */
const ROOMY = { hud: 42, hudGap: 8, gap: 14, tools: 76, bulb: 66, below: 30 };
const SNUG = { hud: 38, hudGap: 5, gap: 8, tools: 64, bulb: 56, below: 6 };
const HEADER = 58;
const chrome = (l: typeof ROOMY, banner: number) =>
  HEADER + l.hudGap + l.hud + banner + l.gap * 2 + l.tools + l.below + TRAY_EDGES;
/** Below this much height, the tight layout. */
const SHORT = 660;

/**
 * The widest a board is drawn. A tablet gets a bigger one: capped at a phone's,
 * an 8×8 sat in the middle of an iPad like a postage stamp, with squares no
 * bigger than on the phone in the other hand.
 */
const BOARD_MAX = 470;
const BOARD_MAX_TABLET = 640;

/** The header plate: what board this is, in its region's colour. */
function plateOf(level: number, size: number) {
  // A daily wears the accent rather than a region's colour: it is not a stop on
  // the road trip, and the plate says which kind of board this is at a glance.
  if (isDaily(level)) {
    return {
      color: theme.accent,
      dark: theme.accentDark,
      title: "Daily road",
      sub: `${WEEKDAYS[weekday(dayOf(level))]} · ${size}×${size}`,
    };
  }
  const { color, dark, name } = REGIONS[bandFor(level).region];
  return { color, dark, title: `Level ${level}`, sub: `${name} · ${size}×${size}` };
}

/**
 * The region being arrived in, while its name is up. The first board of a region
 * opens on it, until the first move or a few seconds, whichever is sooner — and
 * only a fresh board: one being picked up again has been arrived at already.
 */
function useWelcome({ level, phase, failed, inProgress }: Game): Band | null {
  const band = isDaily(level) ? null : bandFor(level);
  const arriving = band?.first === level && !inProgress && !failed && phase === "deduce";
  /** The level whose welcome is over: it had its time, or the player moved. */
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    if (!arriving) {
      setOver(level);
      return;
    }
    const t = setTimeout(() => setOver(level), WELCOME_MS);
    return () => clearTimeout(t);
  }, [level, arriving]);
  return arriving && over !== level ? band : null;
}

type Asking = "restart" | "hint" | null;

export function GameScreen({
  game,
  onExit,
  onNext,
  onHelp,
  onSettings,
}: {
  game: Game;
  onExit: () => void;
  /** The win's big button: the next level, by way of any trick it needs first. */
  onNext: () => void;
  onHelp: () => void;
  onSettings: () => void;
}) {
  const { level, puzzle, phase, progress } = game;
  const [asking, setAsking] = useState<Asking>(null);
  // A question about one board never outlives it.
  useEffect(() => setAsking(null), [level, game.failed, phase]);

  const room = useRoom();
  const fit = room.height < SHORT ? SNUG : ROOMY;
  const banner = bannerBox(useWindowDimensions().fontScale);
  const tallest = room.height - chrome(fit, banner);
  const boardWidth = Math.min(room.width - 20, room.tablet ? BOARD_MAX_TABLET : BOARD_MAX, tallest);
  const flying = tallest - boardWidth >= SKY_AIR;
  const bannerWidth = Math.min(room.width - 20, 440);

  const shake = useBoardFeel(game);
  const enter = useArrival(level);
  const welcome = useWelcome(game);

  const daily = isDaily(level);
  const plate = plateOf(level, puzzle.size);
  // A daily isn't on the road trip: it is drawn in the world its size would be.
  const region = daily ? regionForSize(puzzle.size) : bandFor(level).region;
  const found = foundTotal(game.marks);
  const total = roadTotal(puzzle);

  return (
    <View style={styles.page}>
      <Scenery horizon={0.8} sun={false} region={region} life={flying ? SKY_BAND : undefined} foreground />

      <View style={styles.header}>
        <IconButton label="Back" onPress={onExit}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </IconButton>
        <Sign
          color={plate.color}
          dark={plate.dark}
          label={`${plate.title}. ${plate.sub}`}
          style={[styles.plate, room.narrow && styles.plateNarrow]}
          faceStyle={[styles.plateFace, room.narrow && styles.plateFaceNarrow]}
        >
          <Text numberOfLines={1} style={[styles.plateTitle, signInk(plate.dark)]}>
            {plate.title}
          </Text>
          <Text numberOfLines={1} style={styles.plateSub}>
            {plate.sub}
          </Text>
        </Sign>
        <View style={styles.headerRight}>
          <IconButton label="How to play" onPress={onHelp}>
            <HelpGlyph />
          </IconButton>
          <IconButton label="Settings" onPress={onSettings}>
            <Ionicons name="settings-sharp" size={21} color={theme.text} />
          </IconButton>
        </View>
      </View>

      <View style={[styles.hud, { marginTop: fit.hudGap, maxWidth: Math.max(480, boardWidth + 10) }]}>
        <Hearts hearts={game.hearts} stars={game.celebrate} height={fit.hud} />
        {/* The one place that says how far along the board is: the banner is left to
            its words. Green once every square is found, as the clues are. */}
        <Chip height={fit.hud} label={`${found} of ${total} road squares found`} style={styles.found}>
          <ClaimGlyph size={24} ways={0} />
          <Meter share={found / total} color={found === total ? theme.good : theme.accent} style={{ flex: 1 }} />
          {`${found}/${total}`}
        </Chip>
      </View>

      {/* Banner, board and tools are one block, centred in whatever height is left
          under the header: the block's own height swings between a 4×4 and an 8×8,
          and centring absorbs that. The slack is left under it, where the thumb is. */}
      <View style={[styles.stage, { gap: fit.gap, paddingTop: flying ? SKY_ROOM : 0, paddingBottom: fit.below }]}>
        <View style={[styles.banner, { minHeight: banner, width: bannerWidth }]}>
          {game.celebrate ? (
            <WinTitle game={game} />
          ) : welcome ? (
            <RegionWelcome band={welcome} />
          ) : (
            <Banner game={game} width={bannerWidth} />
          )}
        </View>

        <Animated.View
          style={{
            alignItems: "center",
            opacity: fadeIn(enter),
            transform: [
              { translateX: shake },
              { translateY: between(enter, 40, 0) },
              { scale: between(enter, 0.92, 1) },
            ],
          }}
        >
          <Board
            puzzle={puzzle}
            marks={game.marks}
            route={game.route}
            phase={phase}
            width={boardWidth}
            locked={game.failed}
            region={region}
            paints={fleetById(progress.fleet).paints}
            pointAt={game.tip?.point}
            pointLine={game.tip?.line}
            wrong={game.wrong}
            riding={game.riding}
            onRideDone={game.rideDone}
            onTap={(cell) => {
              touchFeel.mark();
              game.tap(cell);
            }}
            onClaim={(cell) => {
              touchFeel.claim();
              game.claim(cell);
            }}
            onPaint={game.paint}
            onGrab={game.grab}
            onDrag={game.drag}
            onRelease={game.release}
          />
        </Animated.View>

        <View style={[styles.tools, { minHeight: fit.tools }]}>
          {game.celebrate ? (
            <WinActions game={game} onExit={onExit} onNext={onNext} />
          ) : (
            <>
              <IconButton
                size={52}
                label="Start this board again"
                disabled={phase === "won"}
                // Asks first whenever there is work to lose; a blank board just
                // deals again.
                onPress={() => (game.inProgress ? setAsking("restart") : game.retry())}
              >
                <Ionicons name="refresh" size={25} color={theme.text} />
              </IconButton>
              <IconButton
                size={fit.bulb}
                tone="gold"
                label={progress.hints > 0 ? `Hint. ${progress.hints} left` : "Hint, for a short video"}
                // Out of stock, the count gives way to a video mark: the bulb
                // still works, it just asks for a short ad first.
                badge={progress.hints > 0 ? progress.hints : <Ionicons name="play" size={11} color="#FFFFFF" />}
                disabled={game.failed || phase === "won"}
                onPress={() => {
                  if (progress.hints > 0) game.useHint();
                  else if (game.hintToGive()) setAsking("hint");
                }}
              >
                <Icon name="bulb" size={fit.bulb * 0.68} />
              </IconButton>
              <IconButton size={52} label={daily ? "Home" : "Map"} onPress={onExit}>
                <Icon name={daily ? "cottage" : "map"} size={34} />
              </IconButton>
            </>
          )}
        </View>
      </View>

      {game.celebrate ? <WinConfetti /> : null}
      {game.failed ? <FailOverlay game={game} onExit={onExit} /> : null}
      {asking === "restart" ? (
        <RestartConfirm
          onRestart={() => {
            setAsking(null);
            game.retry();
          }}
          onCancel={() => setAsking(null)}
        />
      ) : null}
      {asking === "hint" ? <HintOffer onReward={game.rewardHint} onClose={() => setAsking(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: "center", paddingTop: 6 },
  header: {
    width: "100%",
    height: HEADER - 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  headerRight: { flexDirection: "row", gap: 8 },
  plate: { flexShrink: 1, marginHorizontal: 6 },
  plateNarrow: { marginHorizontal: 4 },
  plateFace: { alignItems: "center", paddingHorizontal: 18, paddingTop: 5, paddingBottom: 6 },
  plateFaceNarrow: { paddingHorizontal: 9 },
  plateTitle: { fontSize: 21, fontFamily: font.bold, lineHeight: 24 },
  plateSub: { fontSize: 12, fontFamily: font.semi, color: "rgba(255,255,255,0.92)" },
  hud: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 14,
  },
  found: { flex: 1, maxWidth: 230 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
  banner: { justifyContent: "center" },
  tools: { flexDirection: "row", gap: 22, alignItems: "center", justifyContent: "center" },
});
