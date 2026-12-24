// "Out of hints" — the bulb pressed with none left in stock, offering a short
// video for one.
//
// Asked rather than played on the press: a rewarded video is something the
// player opts into knowing what it pays, and the bulb is pressed on reflex.
// Offered only when the board has a hint to give (`hintToGive`), and the hint
// lands the moment the video is done — the player wanted it now, not in stock.

import { useRewardedVideo } from "../../hooks/useRewardedVideo";
import { Button } from "../ui/Button";
import { NoVideo, Sheet, SheetRow } from "../ui/Card";
import { Icon } from "../ui/Icon";

export function HintOffer({ onReward, onClose }: { onReward: () => void; onClose: () => void }) {
  const video = useRewardedVideo("hint");
  return (
    <Sheet
      icon="bulb"
      title="Out of hints"
      body="Watch a short video and get a hint for this board."
      onClose={onClose}
      busy={video.busy}
    >
      <SheetRow>
        <Button
          label={video.busy ? "Loading video…" : "Watch video"}
          disabled={video.busy}
          onPress={() =>
            video.watch(() => {
              onReward();
              onClose();
            })
          }
          style={{ flex: 1 }}
          icon={<Icon name="clapper" size={28} style={{ marginVertical: -3 }} />}
        />
        <Button label="Not now" tone="soft" disabled={video.busy} onPress={onClose} />
      </SheetRow>
      {video.missed ? <NoVideo /> : null}
    </Sheet>
  );
}
