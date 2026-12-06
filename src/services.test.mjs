import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

// Exercise the actual scheduling code with the native adapter mocked. Native
// notification delivery itself still needs a physical-device acceptance check.
const source = ts.transpileModule(
  readFileSync(new URL("./services.ts", import.meta.url), "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;

function fixture(platform = "ios", expoGo = false) {
  const appState = { currentState: "active" };
  const requests = new Map([
    [
      "unrelated",
      { identifier: "unrelated", content: { title: "Another feature" } },
    ],
  ]);
  const calls = { cancelled: [], channels: [], permissions: 0, handler: null };
  let granted = true;
  let onSchedule = async () => undefined;
  const mock = {
    AndroidImportance: { DEFAULT: 3 },
    IosAuthorizationStatus: { PROVISIONAL: 3, EPHEMERAL: 4 },
    SchedulableTriggerInputTypes: { DATE: "date" },
    setNotificationHandler(handler) {
      calls.handler = handler;
    },
    setNotificationChannelAsync: async (id, config) => {
      calls.channels.push({ id, config });
    },
    getPermissionsAsync: async () => {
      calls.permissions += 1;
      return { granted, canAskAgain: false };
    },
    cancelScheduledNotificationAsync: async (id) => {
      calls.cancelled.push(id);
      requests.delete(id);
    },
    getAllScheduledNotificationsAsync: async () => [...requests.values()],
    scheduleNotificationAsync: async (request) => {
      await onSchedule(request);
      requests.set(request.identifier, request);
      return request.identifier;
    },
  };
  const exports = {};
  vm.runInNewContext(source, {
    exports,
    require: (name) =>
      name === "./nativeAlarm" ? { nativeAlarm: null } : name === "react-native" ? { Platform: { OS: platform }, AppState: appState }
        : name === "expo-constants" ? { __esModule: true, default: { executionEnvironment: expoGo ? "storeClient" : "standalone" } } : mock,
    Date,
    Set,
    Promise,
    Math,
    Number,
    Error,
  });
  return {
    appState,
    service: exports,
    requests,
    calls,
    setGranted(value) {
      granted = value;
    },
    setOnSchedule(value) {
      onSchedule = value;
    },
  };
}

test("background session notification is visible and audible", async () => {
  const f = fixture();
  f.service.initializeNotifications();
  f.appState.currentState = "background";
  const behavior = await f.calls.handler.handleNotification({
    request: { identifier: "still.v2.session", content: { data: { chime: true } } },
  });
  assert.equal(behavior.shouldPlaySound, true);
  assert.equal(behavior.shouldShowBanner, true);
});

test("Expo Go falls back to a bundled system notification sound", async () => {
  const f = fixture("ios", true);
  await f.service.syncSessionAlert({ mode: "focus", endAt: Date.now() + 60000 }, true, true);
  assert.equal(f.requests.get("still.v2.session").content.sound, "default");
});

test("all timer modes schedule an OS completion alert and the test does not replace it", async () => {
  const f = fixture();
  for (const mode of ["focus", "short", "long"]) {
    await f.service.syncSessionAlert({ mode, endAt: Date.now() + 60000 }, true, true);
    assert.equal(f.requests.get("still.v2.session").content.sound, "completion-marimba.wav");
  }
  await f.service.testCompletionAlert();
  assert.ok(f.requests.has("still.v2.session"));
  assert.ok(f.requests.has("still.v2.test"));
});

const routine = {
  enabled: true,
  days: [1, 3, 5],
  hour: 9,
  minute: 30,
  snoozedUntil: null,
};

test("routine dates honor chosen local weekdays and time within the 56 reminder cap", () => {
  const { service } = fixture();
  const now = new Date(2026, 10, 3, 10).getTime();
  const dates = service.getRoutineDates(routine, now);
  assert.equal(dates.length, 56);
  assert.ok(
    dates.every(
      (date) =>
        routine.days.includes(date.getDay()) &&
        date.getHours() === 9 &&
        date.getMinutes() === 30,
    ),
  );
  assert.ok(dates.every((date) => date.getTime() > now));
  assert.ok(
    dates.every(
      (date, index) => !index || date.getTime() > dates[index - 1].getTime(),
    ),
  );
});

test("snoozing skips every occurrence until the saved deadline", () => {
  const { service } = fixture();
  const now = new Date(2026, 10, 3, 10).getTime();
  const until = new Date(2026, 10, 10, 12).getTime();
  assert.ok(
    service
      .getRoutineDates({ ...routine, snoozedUntil: until }, now)
      .every((date) => date.getTime() > until),
  );
  assert.equal(
    service.getRoutineDates({ ...routine, days: [] }, now).length,
    0,
  );
  assert.equal(
    service.getRoutineDates({ ...routine, enabled: false }, now).length,
    0,
  );
  assert.throws(
    () => service.getRoutineDates({ ...routine, hour: 24 }, now),
    /valid reminder time/,
  );
});

test("routine replacement and disabling preserve session and unrelated notifications", async () => {
  const { service, requests } = fixture();
  requests.set("still.v2.session", {
    identifier: "still.v2.session",
    content: {},
  });
  await service.syncRoutineReminders(routine, false);
  assert.equal(requests.size, 58);
  await service.syncRoutineReminders({ ...routine, enabled: false }, false);
  assert.deepEqual([...requests.keys()], ["unrelated", "still.v2.session"]);
});

test("a pause arriving during native schedule cancels the completed stale request", async () => {
  const { service, requests, setOnSchedule } = fixture();
  let release;
  let started;
  const barrier = new Promise((resolve) => {
    release = resolve;
  });
  const scheduled = new Promise((resolve) => {
    started = resolve;
  });
  setOnSchedule(async () => {
    started();
    await barrier;
  });
  const start = service.syncSessionAlert(
    { endAt: Date.now() + 60000, mode: "focus" },
    true,
    true,
  );
  await scheduled;
  const pause = service.syncSessionAlert(
    { endAt: null, mode: "focus" },
    true,
    true,
  );
  release();
  await Promise.all([start, pause]);
  assert.ok(!requests.has("still.v2.session"));
  assert.ok(requests.has("unrelated"));
});

test("latest queued session wins and rejected permission does not poison the queue", async () => {
  const { service, requests, setGranted } = fixture();
  setGranted(false);
  await assert.rejects(
    service.syncSessionAlert(
      { endAt: Date.now() + 60000, mode: "focus" },
      true,
      true,
    ),
    /device settings/,
  );
  setGranted(true);
  const deadline = Date.now() + 120000;
  await Promise.all([
    service.syncSessionAlert(
      { endAt: Date.now() + 60000, mode: "focus" },
      true,
      true,
    ),
    service.syncSessionAlert({ endAt: deadline, mode: "short" }, true, false),
  ]);
  const request = requests.get("still.v2.session");
  assert.equal(request.trigger.date.getTime(), deadline);
  assert.equal(request.content.sound, false);
  assert.equal(request.trigger.channelId, "still-v2-quiet");
});

test("legacy cleanup matches exact old titles and excludes every v2 identifier", async () => {
  const { service, requests, calls } = fixture();
  requests.set("old-focus-random", {
    identifier: "old-focus-random",
    content: { title: "Time to take a breath 🌿" },
  });
  requests.set("old-break-random", {
    identifier: "old-break-random",
    content: { title: "Ready for a fresh focus?" },
  });
  requests.set("nearly-matching", {
    identifier: "nearly-matching",
    content: { title: "Ready for a fresh focus? Extra" },
  });
  requests.set("still.v2.session", {
    identifier: "still.v2.session",
    content: { title: "Time to take a breath 🌿" },
  });
  await service.cleanupLegacySessionAlerts();
  assert.deepEqual(calls.cancelled, ["old-focus-random", "old-break-random"]);
  assert.ok(requests.has("unrelated"));
  assert.ok(requests.has("nearly-matching"));
  assert.ok(requests.has("still.v2.session"));
});

test("foreground session alert cannot double the hook chime; routine sound remains optional", async () => {
  const { service, calls } = fixture();
  service.initializeNotifications();
  const session = await calls.handler.handleNotification({
    request: {
      identifier: "still.v2.session",
      content: { data: { chime: true } },
    },
  });
  assert.equal(session.shouldPlaySound, false);
  const quietRoutine = await calls.handler.handleNotification({
    request: {
      identifier: "still.v2.routine.123",
      content: { data: { chime: false } },
    },
  });
  assert.equal(quietRoutine.shouldPlaySound, false);
  const soundRoutine = await calls.handler.handleNotification({
    request: {
      identifier: "still.v2.routine.123",
      content: { data: { chime: true } },
    },
  });
  assert.equal(soundRoutine.shouldPlaySound, true);
});

test("Android uses separate quiet/chime channels and web never calls native APIs", async () => {
  const native = fixture("android");
  assert.equal(await native.service.requestAlertPermission(), true);
  assert.equal(native.calls.channels.length, 2);
  assert.equal(
    native.calls.channels.find((channel) => channel.id === "still-v2-quiet")
      .config.sound,
    null,
  );
  const web = fixture("web");
  assert.equal(await web.service.requestAlertPermission(), false);
  await web.service.syncSessionAlert(
    { endAt: Date.now() + 60000, mode: "focus" },
    true,
    true,
  );
  await web.service.syncRoutineReminders(routine, true);
  await web.service.cleanupLegacySessionAlerts();
  assert.equal(web.calls.permissions, 0);
  assert.equal(web.requests.size, 1);
});
