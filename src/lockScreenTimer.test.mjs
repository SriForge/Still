import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(
  readFileSync(new URL("./lockScreenTimer.ios.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;

function fixture(supported = true) {
  const calls = [];
  let instances = [];
  let listener;
  let removed = false;
  const factory = {
    getInstances: () => instances,
    start(props) {
      calls.push(["start", props]);
      const instance = {
        getId: () => "activity-1",
        update: async (props) => calls.push(["update", props]),
        end: async () => { calls.push(["end"]); instances = []; },
      };
      instances = [instance];
      return instance;
    },
  };
  const exports = {};
  vm.runInNewContext(source, {
    exports, Date, Promise,
    require: (name) => name === "expo"
      ? { requireOptionalNativeModule: () => supported ? {} : null }
      : name === "expo-widgets"
        ? { addUserInteractionListener: (callback) => { listener = callback; return { remove: () => { removed = true; } }; } }
        : { __esModule: true, default: factory },
  });
  return { service: exports, calls, emit: (event) => listener?.(event), removed: () => removed };
}
const timer = (mode = "focus") => ({ id: "session-1", mode, endAt: Date.now() + 60000, remaining: 60, duration: 60 });

test("Live Activity follows all three modes and reuses the existing activity", async () => {
  const f = fixture();
  for (const mode of ["focus", "short", "long"]) {
    await f.service.syncLockScreenTimer(timer(mode), true);
  }
  assert.deepEqual(f.calls.map(([action]) => action), ["start", "update", "update"]);
  assert.deepEqual(f.calls.map(([, props]) => props.label), ["Focus", "Short break", "Long break"]);
});

test("resumed activity keeps progress relative to the full session", async () => {
  const f = fixture();
  const resumed = { ...timer(), remaining: 20, endAt: Date.now() + 20000 };
  await f.service.syncLockScreenTimer(resumed, true);
  const props = f.calls[0][1];
  assert.equal(props.endAt - props.startAt, 60000);
  assert.equal(props.endAt, resumed.endAt);
});

test("reset, expiry and disabling remove the lock-screen timer", async () => {
  for (const [snapshot, enabled] of [
    [{ ...timer(), id: null, endAt: null }, true],
    [{ ...timer(), endAt: Date.now() - 1000 }, true],
    [timer(), false],
  ]) {
    const f = fixture();
    await f.service.syncLockScreenTimer(timer(), true);
    await f.service.syncLockScreenTimer(snapshot, enabled);
    assert.equal(f.calls.at(-1)[0], "end");
  }
});

test("latest queued action wins and Expo Go does not load native widgets", async () => {
  const f = fixture();
  await Promise.all([
    f.service.syncLockScreenTimer(timer(), true),
    f.service.syncLockScreenTimer({ ...timer(), id: null, endAt: null }, true),
  ]);
  assert.deepEqual(f.calls, []);
  const unsupported = fixture(false);
  await unsupported.service.syncLockScreenTimer(timer(), true);
  assert.deepEqual(unsupported.calls, []);
});

test("pause preserves the activity and resume restores its countdown", async () => {
  const f = fixture();
  await f.service.syncLockScreenTimer(timer(), true);
  await f.service.syncLockScreenTimer({ ...timer(), endAt: null, remaining: 23 }, true);
  assert.equal(f.calls.at(-1)[0], "update");
  assert.equal(f.calls.at(-1)[1].paused, true);
  assert.equal(f.calls.at(-1)[1].remaining, 23);
  await f.service.syncLockScreenTimer({ ...timer(), remaining: 23, endAt: Date.now() + 23000 }, true);
  assert.equal(f.calls.at(-1)[0], "update");
  assert.equal(f.calls.at(-1)[1].paused, false);
});

test("controls route only this activity's explicit pause/resume and unsubscribe", async () => {
  const f = fixture();
  await f.service.syncLockScreenTimer(timer(), true);
  const actions = [];
  const unsubscribe = f.service.subscribeLockScreenTimer((action, id) => actions.push([action.type, action.now, id]));
  await new Promise((resolve) => setImmediate(resolve));
  f.emit({ source: "other-activity", target: "pause:session-1", timestamp: 123 });
  f.emit({ source: "activity-1", target: "unknown:session-1", timestamp: 123 });
  f.emit({ source: "activity-1", target: "pause:session-1", timestamp: 123 });
  f.emit({ source: "activity-1", target: "resume:session-1", timestamp: 456 });
  assert.deepEqual(actions, [["pauseTimer", 123, "session-1"], ["startTimer", 456, "session-1"]]);
  unsubscribe();
  assert.equal(f.removed(), true);
});
