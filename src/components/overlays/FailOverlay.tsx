// Out of hearts. Sits low on the screen on purpose: the board behind it still
// holds every mark the player made, and covering that up to say "you lost" would
// throw away the only useful thing left in a loss. What it must *not* do is show
// the answer — see the note on losing in `src/game/play.ts`: a board that hands
// over its solution on a loss makes losing the fastest way to win.
//
// Once per board it also offers a video for a heart back (`REVIVE`). That is
// the one way on from here that keeps the board, so it leads — but it gives back
// one heart, not three, and nothing about the answer.
//
// One row of buttons, whatever is on offer: a second row was as tall as the board's
// last line of squares and covered it. The way to the map is the arrow in the
// header, which the sheet leaves in reach.

import Ionicons from "@expo/vector-icons/Ionicons";

import { isDaily } from "../../game/daily";
import { useRewardedVideo } from "../../hooks/useRewardedVideo";
import type { Game } from "../../state/useGame";
import { theme } from "../../theme";
import { Button } from "../ui/Button";
import { NoVideo, Sheet, SheetRow } from "../ui/Card";
import { Icon } from "../ui/Icon";

/** Long enough for the shake and the last heart bursting to be seen first. */
const AFTER_THE_SHAKE = 350;

export function FailOverlay({ game, onExit }: { game: Game; onExit: () => void }) {
  const video = useRewardedVideo("revive");
  const { canRevive, level, revive } = game;
  return (
    <Sheet
      icon="heartBroken"
      title="Out of hearts"
      body={
        canRevive
          ? "A short video gets you one heart back, and you carry on from here."
          : "See if you can spot the one that went wrong, then try again."
      }
      delay={AFTER_THE_SHAKE}
    >
      <SheetRow>
        {canRevive ? (
          <Button
            label={video.busy ? "Loading…" : "Watch video"}
            disabled={video.busy}
            // The level the video is for, so a reward landing late can't
            // revive some other board.
            onPress={() => video.watch(() => revive(level))}
            style={{ flex: 1 }}
            icon={<Icon name="clapper" size={28} style={{ marginVertical: -3 }} />}
          />
        ) : null}
        <Button
          label="Try again"
          tone={canRevive ? "soft" : "primary"}
          disabled={video.busy}
          onPress={game.retry}
          style={canRevive ? undefined : { flex: 1 }}
          // Beside the video it goes without: on a small phone the glyph cost the
          // other button its words.
          icon={canRevive ? undefined : <Ionicons name="refresh" size={20} color={theme.onAccent} />}
        />
        {canRevive ? null : <Button label={isDaily(level) ? "Home" : "Map"} tone="soft" onPress={onExit} />}
      </SheetRow>
      {video.missed ? <NoVideo /> : null}
    </Sheet>
  );
}
