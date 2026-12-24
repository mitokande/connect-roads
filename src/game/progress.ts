// What outlives a board: how far the ladder has been climbed, the stars, the
// hints in stock, the daily streak, and the player's switches.
//
// Pure, like the rest of `src/game` — the storage lives in
// `src/state/useProgress.ts` — because this is the one thing in the game a
// player can't get back. Everything that decides what a win pays, what a reset
// keeps, or what a file from an older build is allowed to say is here, where
// `npm test` can reach it.

import { dayOf, isDaily, NO_DAILY, recordDaily, type DailyRecord } from "./daily";
import { fleetById, FLEETS, newlyUnlocked, totalStars, type Fleet } from "./garage";
import { LEVEL_COUNT } from "./levels";

export const STARTING_HINTS = 5;
/** The most hints a player can hold: enough to lean on, never enough to coast. */
export const HINT_CAP = 9;

export type Progress = {
  /** Highest level the player may open. */
  unlockedLevel: number;
  hints: number;
  haptics: boolean;
  sound: boolean;
  music: boolean;
  tutorialSeen: boolean;
  /** Technique courses already shown (`TECHNIQUES` ids), so each comes once. */
  learned: string[];
  /** The daily road: the streak, and each day's best (`daily.ts`). */
  daily: DailyRecord;
  /** The convoy's paint job (`FLEETS` id). Cosmetic: nothing in play reads it. */
  fleet: string;
  /**
   * Best result per cleared level: the hearts left standing when it was won.
   * A record, not a rule — nothing reads it back into play.
   */
  stars: Record<number, number>;
  /** Debug only: every level on the map can be opened (`src/debug.ts`). */
  openAll?: boolean;
};

export const NEW_PLAYER: Progress = {
  unlockedLevel: 1,
  hints: STARTING_HINTS,
  haptics: true,
  sound: true,
  music: true,
  tutorialSeen: false,
  learned: [],
  daily: NO_DAILY,
  fleet: FLEETS[0].id,
  stars: {},
};

/** Has the last board of the ladder been won? Nothing is unlocked after it, so its stars say so. */
export const ladderDone = (p: Progress): boolean =>
  p.unlockedLevel >= LEVEL_COUNT && (p.stars[LEVEL_COUNT] ?? 0) > 0;

/** Is this level behind the player? */
export const isCleared = (p: Progress, level: number): boolean =>
  level < p.unlockedLevel || (level === LEVEL_COUNT && ladderDone(p));

/** How many of the ladder's boards have been cleared. */
export const clearedCount = (p: Progress): number => p.unlockedLevel - 1 + (ladderDone(p) ? 1 : 0);

/** One more hint in stock, up to the cap. */
export const stockHint = (hints: number): number => Math.min(HINT_CAP, hints + 1);

/**
 * What winning a board pays: the progress after it, and the paint job it opened
 * in the garage, if it crossed a threshold.
 *
 * A star record is kept on every clear, replays included — it only ever
 * improves, and it pays nothing but the garage. The unlock and the hint are paid
 * once: only the newest level advances the ladder, and only a day's first build
 * pays for the daily.
 */
export function awardClear(
  p: Progress,
  level: number,
  hearts: number,
): { progress: Progress; fleet: Fleet | null } {
  if (isDaily(level)) {
    const day = dayOf(level);
    const first = p.daily.stars[day] === undefined;
    const progress = {
      ...p,
      daily: recordDaily(p.daily, day, hearts),
      hints: first ? stockHint(p.hints) : p.hints,
    };
    return { progress, fleet: null };
  }

  const stars = { ...p.stars, [level]: Math.max(p.stars[level] ?? 0, hearts) };
  const fleet = newlyUnlocked(totalStars(p.stars), totalStars(stars));
  const climbs = level === p.unlockedLevel && level < LEVEL_COUNT;
  return {
    progress: climbs
      ? { ...p, stars, unlockedLevel: level + 1, hints: stockHint(p.hints) }
      : { ...p, stars },
    fleet,
  };
}

/** The record that `id`'s course has been shown. Skipped counts: it was offered. */
export const learn = (p: Progress, id: string): Progress =>
  p.learned.includes(id) ? p : { ...p, learned: [...p.learned, id] };

/**
 * Everything erased but the player's switches. "Start again from level 1" is a
 * statement about the ladder; a phone somebody has silenced must not start
 * playing music because of it.
 */
export const startOver = (p: Progress): Progress => ({
  ...NEW_PLAYER,
  haptics: p.haptics,
  sound: p.sound,
  music: p.music,
});

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const whole = (v: unknown, min: number, max: number, or: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : or;

const flag = (v: unknown, or: boolean): boolean => (typeof v === "boolean" ? v : or);

/** A star record: 1–3 against a whole number, whatever it is keyed by. */
function starsFrom(v: unknown, holds: (id: number) => boolean): Record<number, number> {
  const out: Record<number, number> = {};
  if (!isRecord(v)) return out;
  for (const [key, best] of Object.entries(v)) {
    const id = Number(key);
    if (Number.isInteger(id) && holds(id) && typeof best === "number" && best >= 1) {
      out[id] = whole(best, 1, 3, 1);
    }
  }
  return out;
}

/**
 * Stored progress, checked field by field.
 *
 * It comes from a file an older build wrote — or a newer one, or half of one —
 * so nothing in it is taken on trust. A field that is missing or makes no sense
 * falls back to a new player's, and *only* that field: the rest of what somebody
 * has built up is never thrown away over it.
 */
export function readProgress(raw: unknown): Progress {
  if (!isRecord(raw)) return NEW_PLAYER;
  const daily = isRecord(raw.daily) ? raw.daily : {};
  const streak = whole(daily.streak, 0, Number.MAX_SAFE_INTEGER, 0);
  const stars = starsFrom(raw.stars, (level) => level >= 1 && level <= LEVEL_COUNT);
  // The last level of a shorter ladder unlocked nothing when it was won. If the
  // road has been extended since, the player who finished it goes straight on.
  let unlockedLevel = whole(raw.unlockedLevel, 1, LEVEL_COUNT, NEW_PLAYER.unlockedLevel);
  while (unlockedLevel < LEVEL_COUNT && stars[unlockedLevel]) unlockedLevel++;
  return {
    unlockedLevel,
    hints: whole(raw.hints, 0, HINT_CAP, NEW_PLAYER.hints),
    haptics: flag(raw.haptics, NEW_PLAYER.haptics),
    sound: flag(raw.sound, NEW_PLAYER.sound),
    music: flag(raw.music, NEW_PLAYER.music),
    tutorialSeen: flag(raw.tutorialSeen, NEW_PLAYER.tutorialSeen),
    learned: Array.isArray(raw.learned)
      ? raw.learned.filter((id): id is string => typeof id === "string")
      : [],
    daily: {
      last: whole(daily.last, -1, Number.MAX_SAFE_INTEGER, NO_DAILY.last),
      streak,
      best: Math.max(streak, whole(daily.best, 0, Number.MAX_SAFE_INTEGER, 0)),
      stars: starsFrom(daily.stars, (day) => day >= 0),
    },
    fleet: fleetById(typeof raw.fleet === "string" ? raw.fleet : undefined).id,
    stars,
    ...(raw.openAll === true ? { openAll: true } : {}),
  };
}
