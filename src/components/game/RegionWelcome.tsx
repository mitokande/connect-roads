// Arriving somewhere. The first board of a region opens with the region's name
// in the banner's place — "Welcome to Harbour Bay", and what it asks — for a
// few seconds, or until the first touch, whichever comes first.
//
// The road trip only existed on the map: crossing into a new region in play
// changed the sky and the tray and said nothing, so the moment a player had
// been driving towards for fifty levels went by unremarked. It takes the
// banner's slot the way the win's title does — absolutely, so it can't move the
// board — and the instruction it covers is one the player has read on every
// board before it.

import type { Band } from "../../game/levels";
import { REGIONS } from "../../theme";
import { TitleCard } from "./TitleCard";

export function RegionWelcome({ band }: { band: Band }) {
  const region = REGIONS[band.region];
  return (
    <TitleCard over="Welcome to" color="#FFFFFF" outline={region.dark} size={40} under={`${band.size}×${band.size} · ${region.tag}`}>
      {region.name}
    </TitleCard>
  );
}
