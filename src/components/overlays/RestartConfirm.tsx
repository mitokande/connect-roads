// "Start this board again?" — asked only when there is something to lose.
//
// The restart button sits right beside the hint, under the thumb, and it is the
// one button left on the board that destroys work: leaving no longer does (the
// board is kept, see `useSavedBoards`), but starting again still wipes every mark
// to buy back three hearts. One mis-tap there used to cost an 8×8's worth of
// reasoning with no way back, so it asks first — and says plainly what the trade
// is. The safe answer is the big one, and a tap outside means the same.

import { Button } from "../ui/Button";
import { Sheet, SheetRow } from "../ui/Card";
import { Icon } from "../ui/Icon";

export function RestartConfirm({ onRestart, onCancel }: { onRestart: () => void; onCancel: () => void }) {
  return (
    <Sheet
      icon="tools"
      title="Start this board again?"
      body="Every mark and all the road you've laid will be cleared, and your hearts refilled."
      onClose={onCancel}
    >
      <SheetRow>
        <Button
          label="Keep going"
          onPress={onCancel}
          style={{ flex: 1 }}
          icon={<Icon name="car" size={30} style={{ marginVertical: -3 }} />}
        />
        <Button label="Start again" tone="soft" onPress={onRestart} />
      </SheetRow>
    </Sheet>
  );
}
