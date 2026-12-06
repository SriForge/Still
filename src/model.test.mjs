import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialState,
  reduce,
  migrate,
  dayKey,
  secondsLeft,
  getWeek,
} from "./model.ts";
const now = new Date(2026, 10, 3, 9, 0).getTime();
const run = (state, ...actions) => actions.reduce(reduce, state);

test("reset settings restores defaults while keeping customisation and saved data", () => {
  const original = initialState(now);
  const changed = reduce(original, {
    type: "settings",
    patch: {
      focus: 50, short: 10, long: 30, goal: 8,
      theme: "dark", reducedMotion: true,
      chime: false, haptics: false, breakPrompts: false, sessionAlerts: true,
      reminders: { enabled: true, days: [0], hour: 18, minute: 45, snoozedUntil: now + 1000 },
    },
  });
  const reset = reduce(changed, { type: "resetSettings" });
  assert.deepEqual(reset.settings, {
    ...original.settings, theme: "dark", reducedMotion: true,
  });
  assert.equal(reset.timer.duration, 25 * 60);
  for (const key of ["tasks", "sessions", "voiceNotes", "distractions", "plans"]) {
    assert.equal(reset[key], changed[key]);
  }
  const running = reduce(changed, { type: "startTimer", now });
  assert.equal(reduce(running, { type: "resetSettings" }).timer, running.timer);
  const paused = reduce(running, { type: "pauseTimer", now: now + 1000 });
  assert.equal(reduce(paused, { type: "resetSettings" }).timer, paused.timer);
});

test("background completion is recorded exactly once, with a manual break next", () => {
  let s = reduce(initialState(now), { type: "toggleTimer", now });
  const deadline = s.timer.endAt,
    id = s.timer.id;
  s = reduce(s, { type: "tick", now: deadline + 10000000 });
  assert.equal(s.sessions.length, 1);
  assert.equal(s.sessions[0].id, id);
  assert.equal(s.sessions[0].endedAt, deadline);
  assert.equal(s.timer.mode, "short");
  assert.equal(s.timer.endAt, null);
  assert.equal(s.cycle, 1);
  assert.equal(
    reduce(s, { type: "tick", now: deadline + 10000001 }).sessions.length,
    1,
  );
});
test("pause/resume excludes paused time and locks original task attribution", () => {
  let s = reduce(initialState(now), {
    type: "addTask",
    title: "First task",
    now,
  });
  const taskId = s.tasks[0].id;
  s = reduce(s, { type: "toggleTimer", now });
  s = reduce(s, { type: "toggleTimer", now: now + 60000 });
  assert.equal(s.timer.remaining, 1440);
  const id = s.timer.id;
  s = reduce(s, { type: "addTask", title: "Next task", now });
  s = reduce(s, { type: "selectTask", id: s.tasks[1].id });
  s = reduce(s, { type: "deleteTask", id: taskId });
  s = reduce(s, { type: "toggleTimer", now: now + 3600000 });
  assert.equal(s.timer.id, id);
  s = reduce(s, { type: "tick", now: s.timer.endAt });
  assert.equal(s.sessions[0].taskId, taskId);
  assert.equal(s.sessions[0].task, "First task");
  assert.equal(s.sessions[0].minutes, 25);
});
test("resuming between display ticks never adds a second to the paused display", () => {
  for (const mode of ["focus", "short", "long"]) {
    let s = reduce(initialState(now), {
      type: "settings", patch: { focus: 1, short: 1, long: 1 },
    });
    s = reduce(s, { type: "mode", mode });
    s = reduce(s, { type: "startTimer", now });
    s = reduce(s, { type: "pauseTimer", now: now + 4250 });
    assert.equal(secondsLeft(s.timer, now + 4250), 56);

    const resumedAt = now + 10750;
    s = reduce(s, { type: "startTimer", now: resumedAt });
    // The first render can still have the clock from the preceding interval.
    assert.equal(secondsLeft(s.timer, resumedAt - 750), 56);
    assert.equal(secondsLeft(s.timer, resumedAt), 56);
    assert.equal(secondsLeft(s.timer, resumedAt + 1000), 55);
    assert.equal(secondsLeft(s.timer, s.timer.endAt), 0);
  }
});

test("pause exactly at deadline completes the session without starting a break", () => {
  let s = reduce(initialState(now), { type: "toggleTimer", now });
  s = reduce(s, { type: "toggleTimer", now: s.timer.endAt });
  assert.equal(s.sessions.length, 1);
  assert.equal(s.timer.mode, "short");
  assert.equal(s.timer.endAt, null);
});
test("four completed focus sessions earn a long break and breaks never count as work", () => {
  let s = initialState(now),
    time = now;
  for (let i = 0; i < 4; i++) {
    s = reduce(s, { type: "toggleTimer", now: time });
    time = s.timer.endAt;
    s = reduce(s, { type: "tick", now: time });
    if (i < 3) {
      assert.equal(s.timer.mode, "short");
      s = reduce(s, { type: "toggleTimer", now: time });
      time = s.timer.endAt;
      s = reduce(s, { type: "tick", now: time });
    }
  }
  assert.equal(s.sessions.length, 4);
  assert.equal(s.timer.mode, "long");
  assert.equal(s.cycle, 4);
});
test("reset and preset do not invent completed work", () => {
  let s = run(
    initialState(now),
    { type: "toggleTimer", now },
    { type: "resetTimer" },
    { type: "preset", minutes: 10 },
  );
  assert.equal(s.sessions.length, 0);
  assert.equal(s.timer.remaining, 600);
  assert.equal(s.timer.id, null);
  s = reduce(s, { type: "toggleTimer", now });
  assert.equal(reduce(s, { type: "preset", minutes: 50 }), s);
  assert.equal(reduce(s, { type: "mode", mode: "long" }), s);
});
test("duration changes leave a paused session intact", () => {
  let s = run(
    initialState(now),
    { type: "toggleTimer", now },
    { type: "toggleTimer", now: now + 10000 },
  );
  s = reduce(s, { type: "settings", patch: { focus: 50 } });
  assert.equal(s.timer.duration, 1500);
  assert.equal(s.timer.remaining, 1490);
  assert.equal(s.settings.focus, 50);
});
test("daily planning caps priorities at three, carries unfinished work, and preserves past goals", () => {
  let s = initialState(now);
  for (let i = 0; i < 4; i++) {
    s = reduce(s, { type: "addTask", title: `Task ${i}`, now });
    s = reduce(s, { type: "priority", id: s.tasks[i].id, now });
  }
  assert.equal(s.plans[dayKey(now)].taskIds.length, 3);
  s = reduce(s, { type: "toggleTask", id: s.tasks[0].id, now });
  const tomorrow = new Date(2026, 10, 4, 9).getTime();
  s = reduce(s, { type: "opened", now: tomorrow });
  assert.equal(s.plans[dayKey(tomorrow)].taskIds.length, 2);
  s = reduce(s, { type: "goal", goal: 2, now: tomorrow });
  assert.equal(s.plans[dayKey(now)].goal, 4);
  assert.equal(s.plans[dayKey(tomorrow)].goal, 2);
  assert.equal(getWeek(s, tomorrow).filter((d) => d.goal !== null).length, 2);
});
test("legacy v1 data migrates including running timer without losing attribution", () => {
  const old = {
    settings: { focus: 25, short: 5, long: 15, goal: 4 },
    timer: {
      mode: "focus",
      duration: 1500,
      remaining: 1500,
      endAt: now + 1500000,
    },
    tasks: [{ id: "task", title: "Keep me", done: false }],
    active: "task",
    sessions: [],
    cycle: 0,
    alerts: true,
  };
  const s = migrate(JSON.stringify(old), now + 60000);
  assert.equal(s.version, 2);
  assert.equal(s.tasks[0].estimate, 1);
  assert.equal(s.activeTaskId, "task");
  assert.equal(s.timer.taskTitle, "Keep me");
  assert.equal(secondsLeft(s.timer, now + 60000), 1440);
  assert.equal(s.settings.sessionAlerts, true);
  assert.equal(s.onboarded, true);
  const restored = migrate(s, now + 1500000);
  assert.equal(restored.sessions.length, 1);
  assert.equal(restored.sessions[0].task, "Keep me");
  assert.deepEqual(migrate(restored, now + 1500000), restored);
});
test("invalid saved values are safely normalized", () => {
  const s = migrate(
    {
      version: 2,
      settings: {
        focus: -2,
        goal: 999,
        reminders: { enabled: true, days: [9], hour: 40 },
      },
      tasks: [
        null,
        { id: "a", title: "One", steps: [null] },
        { id: "a", title: "Duplicate" },
      ],
      sessions: [{ id: "bad", endedAt: now, minutes: -1 }],
      timer: { duration: NaN, endAt: "bad", mode: "other" },
    },
    now,
  );
  assert.equal(s.settings.focus, 1);
  assert.equal(s.settings.goal, 12);
  assert.equal(s.settings.reminders.enabled, false);
  assert.equal(s.settings.reminders.hour, 23);
  assert.equal(s.tasks.length, 1);
  assert.equal(s.sessions.length, 0);
  assert.equal(s.timer.endAt, null);
  assert.equal(s.timer.mode, "focus");
  assert.equal(migrate("{broken", now).version, 2);
});
test("subtasks, distractions, and reflections persist through migration", () => {
  let s = reduce(initialState(now), {
    type: "addTask",
    title: "Read",
    estimate: 3,
    now,
  });
  const id = s.tasks[0].id;
  s = reduce(s, { type: "addStep", taskId: id, title: "Chapter one" });
  s = reduce(s, { type: "toggleStep", taskId: id, id: s.tasks[0].steps[0].id });
  s = reduce(s, {
    type: "addDistraction",
    text: "Remember the groceries",
    now,
  });
  s = reduce(s, { type: "toggleTimer", now });
  s = reduce(s, { type: "tick", now: s.timer.endAt });
  s = reduce(s, {
    type: "reflect",
    id: s.sessions[0].id,
    reflection: "clear",
    note: "A good start.",
  });
  const restored = migrate(JSON.stringify(s), now + 1500000);
  assert.equal(restored.tasks[0].steps[0].done, true);
  assert.equal(restored.distractions[0].text, "Remember the groceries");
  assert.equal(restored.sessions[0].reflection, "clear");
  assert.equal(restored.sessions[0].note, "A good start.");
});
test("deleting a priority releases its slot without changing completed-session attribution", () => {
  let s = initialState(now);
  for (let i = 0; i < 4; i++) {
    s = reduce(s, { type: "addTask", title: `Priority ${i}`, now });
    if (i < 3) s = reduce(s, { type: "priority", id: s.tasks[i].id, now });
  }
  const removed = s.tasks[0].id,
    replacement = s.tasks[3].id;
  s = reduce(s, { type: "toggleTimer", now });
  s = reduce(s, { type: "deleteTask", id: removed });
  assert.equal(s.plans[dayKey(now)].taskIds.length, 2);
  s = reduce(s, { type: "priority", id: replacement, now });
  assert.equal(s.plans[dayKey(now)].taskIds.length, 3);
  assert.equal(s.plans[dayKey(now)].taskIds.includes(replacement), true);
  s = reduce(s, { type: "tick", now: s.timer.endAt });
  assert.equal(s.sessions[0].task, "Priority 0");
  assert.equal(s.sessions[0].taskId, removed);
});

test("explicit Start and Pause are idempotent and resume preserved time", () => {
  let s = reduce(initialState(now), { type: "startTimer", now });
  const deadline = s.timer.endAt;
  const id = s.timer.id;
  s = reduce(s, { type: "startTimer", now: now + 1000 });
  assert.equal(s.timer.endAt, deadline);
  s = reduce(s, { type: "pauseTimer", now: now + 60000 });
  assert.equal(s.timer.remaining, 1440);
  assert.equal(s.timer.endAt, null);
  s = reduce(s, { type: "pauseTimer", now: now + 120000 });
  s = reduce(s, { type: "tick", now: deadline + 1000 });
  assert.equal(s.timer.remaining, 1440);
  assert.equal(s.sessions.length, 0);
  s = reduce(s, { type: "startTimer", now: deadline + 2000 });
  assert.equal(s.timer.endAt, deadline + 2000 + 1440000);
  assert.equal(s.timer.id, id);
});

for (const mode of ["focus", "short", "long"]) {
  for (const paused of [false, true]) {
    test(`Stop resets ${mode}, paused=${paused}, and cancels completion`, () => {
      let s = reduce(initialState(now), { type: "mode", mode });
      s = reduce(s, { type: "startTimer", now });
      const deadline = s.timer.endAt;
      if (paused) s = reduce(s, { type: "pauseTimer", now: now + 10000 });
      s = reduce(s, { type: "settings", patch: { [mode]: 7 } });
      s = reduce(s, { type: "stopTimer" });
      assert.equal(s.timer.mode, mode);
      assert.equal(s.timer.remaining, 420);
      assert.equal(s.timer.endAt, null);
      assert.equal(s.timer.id, null);
      s = reduce(s, { type: "tick", now: deadline + 1000 });
      assert.equal(s.sessions.length, 0);
      assert.equal(s.cycle, 0);
      assert.equal(s.timer.remaining, 420);
      s = reduce(s, { type: "startTimer", now: deadline + 2000 });
      assert.equal(s.timer.endAt, deadline + 2000 + 420000);
    });
  }
}

test("Pause at the deadline completes once without starting the break", () => {
  let s = reduce(initialState(now), { type: "startTimer", now });
  s = reduce(s, { type: "pauseTimer", now: s.timer.endAt });
  assert.equal(s.sessions.length, 1);
  assert.equal(s.timer.mode, "short");
  assert.equal(s.timer.endAt, null);
});

test("renaming a task preserves in-progress and completed session attribution", () => {
  let state = reduce(initialState(now), {
    type: "addTask",
    title: "Original",
    now,
  });
  const id = state.tasks[0].id;
  state = reduce(state, { type: "startTimer", now });
  state = reduce(state, { type: "renameTask", id, title: " Updated " });
  assert.equal(state.tasks[0].title, "Updated");
  assert.equal(state.timer.taskTitle, "Original");
  state = reduce(state, { type: "tick", now: state.timer.endAt });
  assert.equal(state.sessions[0].task, "Original");
  assert.equal(reduce(state, { type: "renameTask", id, title: " " }), state);
});

test("note drafts preserve whitespace, survive reload, and clear explicitly", () => {
  let state = reduce(initialState(now), {
    type: "noteDraft",
    text: " Remember\nthis ",
  });
  state = migrate(JSON.parse(JSON.stringify(state)), now);
  assert.equal(state.noteDraft, " Remember\nthis ");
  state = reduce(state, { type: "noteDraft", text: "x".repeat(600) });
  assert.equal(state.noteDraft.length, 500);
  state = reduce(state, { type: "noteDraft", text: "" });
  assert.equal(state.noteDraft, "");
  assert.equal(migrate({ version: 2 }, now).noteDraft, "");
});
