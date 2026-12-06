import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  freshTimer,
  secondsLeft,
  nextMode,
  dayKey,
} from "./timer.ts";
test("a fresh focus session lasts 25 minutes", () => {
  assert.equal(freshTimer("focus", defaults).remaining, 1500);
});
test("background elapsed time comes from the deadline, not tick counts", () => {
  const t = { ...freshTimer("focus", defaults), endAt: 100000 };
  assert.equal(secondsLeft(t, 40000), 60);
  assert.equal(secondsLeft(t, 120000), 0);
});
test("paused timers preserve remaining time", () => {
  assert.equal(
    secondsLeft({ ...freshTimer("focus", defaults), remaining: 351 }, 9999999),
    351,
  );
});
test("every fourth completed focus earns a long break", () => {
  assert.equal(nextMode("focus", 1), "short");
  assert.equal(nextMode("focus", 4), "long");
  assert.equal(nextMode("long", 4), "focus");
  assert.equal(nextMode("short", 1), "focus");
});
test("daily grouping uses local calendar dates", () => {
  assert.equal(
    dayKey(new Date(2026, 10, 3, 23, 59).getTime()),
    dayKey(new Date(2026, 10, 3, 0, 0).getTime()),
  );
});
