// What a win pays, what a reset keeps, and what a stored file may say.

import { dailyId, DAILY_EPOCH } from "../daily";
import { FLEETS } from "../garage";
import { LEVEL_COUNT } from "../levels";
import {
  awardClear,
  clearedCount,
  HINT_CAP,
  isCleared,
  ladderDone,
  learn,
  NEW_PLAYER,
  readProgress,
  startOver,
  type Progress,
} from "../progress";
import { check } from "./harness";

export function testProgress() {
  // --- a win ------------------------------------------------------------------
  const at5: Progress = { ...NEW_PLAYER, unlockedLevel: 5, hints: 3, stars: { 1: 3, 2: 2, 3: 1, 4: 3 } };
  {
    const { progress: p } = awardClear(at5, 5, 2);
    check(p.unlockedLevel === 6, "clearing the newest level opens the next");
    check(p.hints === 4, "and pays a hint");
    check(p.stars[5] === 2, "and records the hearts it was won with");

    const again = awardClear(p, 5, 3).progress;
    check(again.unlockedLevel === 6 && again.hints === 4, "replaying it pays nothing");
    check(again.stars[5] === 3, "but a cleaner win is remembered");
    check(awardClear(again, 5, 1).progress.stars[5] === 3, "and a worse one never replaces it");
    check(awardClear({ ...at5, hints: HINT_CAP }, 5, 3).progress.hints === HINT_CAP, "hints stop at the cap");

    const ahead = awardClear(at5, 40, 3).progress;
    check(ahead.unlockedLevel === 5 && ahead.stars[40] === 3, "a board won out of order opens nothing");
  }
  {
    const last = { ...NEW_PLAYER, unlockedLevel: LEVEL_COUNT };
    check(!ladderDone(last) && clearedCount(last) === LEVEL_COUNT - 1, "the last level counts as unfinished until it is won");
    const won = awardClear(last, LEVEL_COUNT, 1).progress;
    check(won.unlockedLevel === LEVEL_COUNT, "there is nothing past the last level to open");
    check(ladderDone(won) && isCleared(won, LEVEL_COUNT), "but winning it finishes the ladder");
    check(clearedCount(won) === LEVEL_COUNT, "and the count reaches the top");
  }
  {
    const need = FLEETS[1].stars;
    const near: Progress = { ...NEW_PLAYER, unlockedLevel: 30, stars: { 1: need - 2 } };
    check(awardClear(near, 30, 1).fleet === null, "a star short opens no paint job");
    check(awardClear(near, 30, 2).fleet?.id === FLEETS[1].id, "the star that reaches the threshold does");
  }

  // --- a daily ------------------------------------------------------------------
  {
    const monday = dailyId(DAILY_EPOCH);
    const one = awardClear(at5, monday, 2);
    check(one.fleet === null && one.progress.unlockedLevel === 5, "a daily moves nothing on the ladder");
    check(one.progress.hints === 4 && one.progress.daily.streak === 1, "it pays a hint and starts a streak");
    const same = awardClear(one.progress, monday, 3).progress;
    check(same.hints === 4 && same.daily.streak === 1, "building it again pays nothing");
    const two = awardClear(same, monday + 1, 1).progress;
    check(two.hints === 5 && two.daily.streak === 2, "the next day's carries the streak on");
  }

  // --- starting over --------------------------------------------------------------
  {
    const quiet: Progress = { ...at5, sound: false, music: false, haptics: false, tutorialSeen: true, learned: ["exits"] };
    const p = startOver(quiet);
    check(!p.sound && !p.music && !p.haptics, "a reset leaves a silenced phone silent");
    check(
      p.unlockedLevel === 1 && Object.keys(p.stars).length === 0 && !p.tutorialSeen && p.learned.length === 0,
      "and erases everything else",
    );
  }
  check(learn(learn(at5, "exits"), "exits").learned.length === 1, "a trick is learned once");

  // --- a stored file is not trusted --------------------------------------------------
  {
    const round = readProgress(JSON.parse(JSON.stringify({ ...at5, fleet: FLEETS[2].id, learned: ["exits"] })));
    check(round.unlockedLevel === 5 && round.stars[2] === 2 && round.fleet === FLEETS[2].id, "good progress comes back whole");
    check(round.learned[0] === "exits" && round.hints === 3, "down to the tricks and the hints");

    for (const junk of [null, undefined, 7, "x", [], true]) {
      check(readProgress(junk) === NEW_PLAYER, `junk (${JSON.stringify(junk)}) is a new player`);
    }
    const bent = readProgress({
      unlockedLevel: 42,
      hints: "lots",
      sound: "yes",
      learned: { exits: true },
      daily: [1, 2],
      fleet: "spaceship",
      stars: { 3: 2, 4: 99, x: 3, 5: null, 100000: 3 },
    });
    check(bent.unlockedLevel === 42, "one bad field never costs a good one");
    check(bent.hints === NEW_PLAYER.hints && bent.sound === true, "a field that makes no sense is a new player's");
    check(Array.isArray(bent.learned) && bent.learned.length === 0, "a list that isn't one is empty");
    check(bent.daily.streak === 0 && bent.daily.last === -1, "and so is a daily record that isn't one");
    check(bent.fleet === FLEETS[0].id, "a paint job that doesn't exist is the first");
    check(JSON.stringify(bent.stars) === JSON.stringify({ 3: 2, 4: 3 }), "stars are 1 to 3, on levels that exist");
    check(readProgress({ unlockedLevel: 9999 }).unlockedLevel === LEVEL_COUNT, "nobody is past the end of the ladder");
    check(readProgress({ unlockedLevel: -3 }).unlockedLevel === 1, "or before its start");
    check(
      readProgress({ unlockedLevel: 150, stars: { 150: 3 } }).unlockedLevel === 151,
      "a player who finished a shorter ladder goes straight on when it grows",
    );
  }
}
