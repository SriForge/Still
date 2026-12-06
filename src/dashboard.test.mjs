import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { dayKey } from "./model.ts";
const exports = {};
vm.runInNewContext(ts.transpileModule(readFileSync(new URL("./dashboard.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports, require: () => ({ dayKey }), Date, Map });
const { summarizeSessions } = exports;
const now = new Date(2026, 10, 28, 12).getTime();
const session = (daysAgo, minutes, extra = {}) => {
  const date = new Date(now);
  date.setDate(date.getDate() - daysAgo);
  return { id: String(daysAgo), endedAt: date.getTime(), startedAt: date.getTime() - minutes * 60000, minutes, task: "Read", taskId: "read", ...extra };
};
test("dashboard separates current and previous local calendar periods", () => {
  const report = summarizeSessions([session(0, 25), session(6, 10), session(7, 50), session(13, 15), session(14, 99), session(-1, 99)], now, 7);
  assert.equal(report.minutes, 35);
  assert.equal(report.previousMinutes, 65);
  assert.equal(report.count, 2);
  assert.equal(report.activeDays, 2);
  assert.equal(report.daily.length, 7);
});
test("dashboard groups tasks by identity and reflections only when recorded", () => {
  const report = summarizeSessions([session(0, 25, { reflection: "clear" }), session(1, 15, { task: "Renamed reading" }), session(2, 10, { taskId: "other", reflection: "okay" })], now, 30);
  assert.equal(report.tasks.length, 2);
  assert.equal(report.tasks[0].minutes, 40);
  assert.equal(report.reflected, 2);
  assert.equal(report.reflections.scattered, 0);
  assert.equal(report.average, 50 / 3);
});
test("empty dashboard has zero totals and a complete calendar", () => {
  const report = summarizeSessions([], now, 30);
  assert.equal(report.average, 0);
  assert.equal(report.count, 0);
  assert.equal(report.daily.length, 30);
  assert.equal(report.daily.at(-1).key, dayKey(now));
});
test("calendar grouping stays correct across daylight saving boundaries", () => {
  const previous = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    const end = new Date(2026, 2, 10, 12).getTime();
    const report = summarizeSessions([], end, 7);
    assert.equal(new Set(report.daily.map((day) => day.key)).size, 7);
    assert.equal(report.daily[0].key, dayKey(new Date(2026, 2, 4).getTime()));
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
