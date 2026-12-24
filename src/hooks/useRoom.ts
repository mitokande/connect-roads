// How much screen there is to lay out on.

import { useSafeAreaFrame, useSafeAreaInsets } from "react-native-safe-area-context";

/** Narrower than this and the app's roomy side paddings start costing words. */
const NARROW = 360;

/**
 * The space a screen really has: the app's own frame less the notch, the status
 * bar and the home indicator. The window's height is not that — it counts the
 * insets on one platform and not on another — and a board sized to it ran under
 * its own hearts on a short phone.
 */
export function useRoom(): { width: number; height: number; tablet: boolean; narrow: boolean } {
  const frame = useSafeAreaFrame();
  const insets = useSafeAreaInsets();
  const width = frame.width - insets.left - insets.right;
  const height = frame.height - insets.top - insets.bottom;
  return { width, height, tablet: Math.min(frame.width, frame.height) >= 600, narrow: width < NARROW };
}
