// The smallest test harness that does the job: count what was checked, print
// what failed, and let `runTests.ts` say how it went at the end.

let failures = 0;
let checks = 0;

export function check(cond: boolean, msg: string) {
  checks++;
  if (!cond) {
    failures++;
    console.error("  FAIL:", msg);
  }
}

export const tally = () => ({ checks, failures });
