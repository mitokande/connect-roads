// The app: which screen is up, what is laid over it, and the road between them.
//
// It decides where a press goes and nothing about the game. The one thing worth
// knowing here is `open`: every way into a board comes through it — the map,
// Continue, the win's next-level button, the daily — because a board may need a
// trick the player hasn't been shown, and then the trick comes first.

import {
  Fredoka_400Regular,
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
  useFonts,
} from "@expo-google-fonts/fredoka";
import * as NativeSplash from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { initAds } from "./src/ads";
import { GarageOverlay } from "./src/components/overlays/GarageOverlay";
import { HelpOverlay } from "./src/components/overlays/HelpOverlay";
import { SettingsOverlay } from "./src/components/overlays/SettingsOverlay";
import { GameScreen } from "./src/components/screens/GameScreen";
import { HomeScreen } from "./src/components/screens/HomeScreen";
import { LevelsScreen } from "./src/components/screens/LevelsScreen";
import { SplashScreen } from "./src/components/screens/SplashScreen";
import { TutorialScreen } from "./src/components/screens/TutorialScreen";
import { ErrorBoundary } from "./src/components/ui/ErrorBoundary";
import { dailyId, dailyPuzzle, dayOf, isDaily, tierNeeded, today } from "./src/game/daily";
import { LEVEL_COUNT } from "./src/game/levels";
import { learn } from "./src/game/progress";
import { TECHNIQUES, techniqueDue, techniqueFor, type Technique } from "./src/game/tutorial";
import { useBackHandler } from "./src/hooks/useBackHandler";
import { useGame } from "./src/state/useGame";
import { useSwitches } from "./src/state/useSwitches";
import { theme } from "./src/theme";

// The native splash holds until there is something true to show behind it: the
// game's own type rather than a system fallback, and the player's own progress
// rather than a new player's.
NativeSplash.preventAutoHideAsync().catch(() => {});

type Screen = "home" | "levels" | "game" | "tutorial";
type Card = "settings" | "help" | "garage";

/**
 * What the tutorial screen is showing — the basics, or a technique's course — and
 * where it goes when it is done: a level it is on the way to, the board it was
 * opened from (still there, exactly as it was left), or home.
 */
type Course = { technique?: Technique; then: number | "board" | "home" };

/** The button that ends a course says where it leads — the basics' own words are "Let's play!". */
function onwards({ technique, then }: Course): string | undefined {
  if (then === "board") return "Back to the board";
  if (then === "home" || !technique) return undefined;
  return isDaily(then) ? "Play today's road" : `Play level ${then}`;
}

export default function App() {
  return (
    <SafeAreaProvider style={styles.root}>
      <ErrorBoundary>
        <Game />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

function Game() {
  const game = useGame();
  const { progress, start } = game;
  const [fonts, fontError] = useFonts({
    Fredoka_400Regular,
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    Fredoka_700Bold,
  });
  const ready = (fonts || !!fontError) && game.loaded;

  const [screen, setScreen] = useState<Screen>("home");
  const [course, setCourse] = useState<Course>({ then: "home" });
  const [card, setCard] = useState<Card | null>(null);
  // The title scene owns the screen until it bows out; nothing behind it needs
  // to know, so it is laid over the screens rather than being one of them.
  const [splash, setSplash] = useState(true);

  useEffect(() => {
    if (ready) NativeSplash.hideAsync().catch(() => {});
  }, [ready]);

  // Ads wake once the title scene has bowed out, so a consent form — where the
  // law asks for one — never lands on top of it (see `src/ads.ts`).
  useEffect(() => {
    if (!splash) initAds();
  }, [splash]);

  const firstTouch = useSwitches(progress, game.loaded);

  const teach = (next: Course) => {
    setCard(null);
    setCourse(next);
    setScreen("tutorial");
  };

  /**
   * Open a board — a ladder level, or a daily — unless it needs a trick the
   * player hasn't been shown, in which case the trick comes first and the board
   * after it. The ladder knows its tricks by level; a daily is asked what its own
   * board needs. `learned` can be passed in because straight after a course the
   * progress that records it hasn't rendered yet.
   */
  const open = (level: number, learned: readonly string[] = progress.learned) => {
    const due = isDaily(level)
      ? techniqueFor(tierNeeded(dailyPuzzle(dayOf(level))), learned)
      : techniqueDue(level, learned);
    if (due) {
      teach({ technique: due, then: level });
      return;
    }
    start(level);
    setScreen("game");
  };

  /** A course over — finished or skipped, which counts as shown: it was offered. */
  const taught = () => {
    const { technique, then } = course;
    let { learned } = progress;
    if (technique) {
      learned = learn(progress, technique.id).learned;
      game.update((p) => learn(p, technique.id));
    } else {
      game.patch({ tutorialSeen: true });
    }
    if (then === "home") setScreen("home");
    else if (then === "board") setScreen("game");
    else open(then, learned);
  };

  /** Off the board: a daily belongs to the home screen, where it was opened from. */
  const leaveBoard = () => setScreen(isDaily(game.level) ? "home" : "levels");

  // Whatever is on top of the screens — a card, a question, the title — answers
  // the back button itself. This is the screens' own way back.
  useBackHandler(() => {
    if (screen === "home") return false;
    if (screen === "game") leaveBoard();
    else if (screen === "tutorial" && course.then === "board") setScreen("game");
    else setScreen("home");
    return true;
  });

  if (!ready) return <View style={styles.root} />;

  // Where a lesson opened from a card goes when it is done: back to the board it
  // was opened over. From anywhere else the basics end in playing, as they do the
  // first time, and a trick — a page of the help — goes back home.
  const onBoard = screen === "game";
  const basics = () => teach({ then: onBoard ? "board" : progress.unlockedLevel });

  return (
    <View style={styles.root} onTouchStart={firstTouch}>
      <StatusBar style="dark" />
      {/* Every platform draws edge to edge now, so the insets come from one
          place on both — the status bar and notch above, the home indicator or
          Android's navigation bar below. The scenery reaches back out over them. */}
      <SafeAreaView style={styles.safe} edges={["top", "bottom", "left", "right"]}>
        {screen === "home" ? (
          <HomeScreen
            progress={progress}
            // A first-time player is walked through the rules before the first
            // board; anyone past level 1 already knows them.
            onPlay={() =>
              progress.tutorialSeen || progress.unlockedLevel > 1
                ? open(progress.unlockedLevel)
                : teach({ then: 1 })
            }
            onLevels={() => setScreen("levels")}
            onDaily={() => open(dailyId(today()))}
            onGarage={() => setCard("garage")}
            onSettings={() => setCard("settings")}
            onHelp={() => setCard("help")}
          />
        ) : screen === "levels" ? (
          <LevelsScreen progress={progress} onPick={open} onBack={() => setScreen("home")} />
        ) : screen === "tutorial" ? (
          <TutorialScreen
            // A fresh screen per course, so one course running straight into
            // the next (a player owed two) starts from its own first step.
            key={course.technique?.id ?? "basics"}
            technique={course.technique}
            go={onwards(course)}
            onDone={taught}
          />
        ) : (
          <GameScreen
            game={game}
            onExit={leaveBoard}
            // After a daily, "next" is back on the road trip, where the player left it.
            onNext={() => open(isDaily(game.level) ? progress.unlockedLevel : Math.min(LEVEL_COUNT, game.level + 1))}
            onHelp={() => setCard("help")}
            onSettings={() => setCard("settings")}
          />
        )}
      </SafeAreaView>

      {card === "settings" ? (
        <SettingsOverlay
          progress={progress}
          onPatch={game.patch}
          onReset={() => {
            game.reset();
            setScreen("home");
          }}
          onTutorial={basics}
          onClose={() => setCard(null)}
        />
      ) : card === "help" ? (
        <HelpOverlay
          techniques={TECHNIQUES.filter((t) => progress.learned.includes(t.id))}
          onTechnique={(technique) => teach({ technique, then: onBoard ? "board" : "home" })}
          onTutorial={basics}
          onClose={() => setCard(null)}
        />
      ) : card === "garage" ? (
        <GarageOverlay progress={progress} onPick={(fleet) => game.patch({ fleet })} onClose={() => setCard(null)} />
      ) : null}
      {splash ? <SplashScreen onDone={() => setSplash(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.skyTop },
  safe: { flex: 1 },
});
