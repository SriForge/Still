import { test } from "node:test";
import assert from "node:assert/strict";
import { initialState, reduce, migrate } from "./model.ts";
import { parseBackup, combineRestore, MAX_BACKUP_BYTES } from "./backup.ts";
const now = 1795698000000;
const envelope = (state) => ({
  format: "still-backup",
  version: 1,
  createdAt: now,
  state,
  audio: [],
});
test("backup parsing never completes an expired imported timer", () => {
  let state = reduce(initialState(now), { type: "startTimer", now });
  const result = parseBackup(JSON.stringify(envelope(state)));
  assert.equal(result.state.sessions.length, 0);
  assert.equal(result.state.timer.id, null);
  assert.equal(result.state.timer.endAt, null);
});
test("malformed, unsupported, oversized, duplicate and incomplete backups are rejected", () => {
  assert.throws(() => parseBackup("{"));
  assert.throws(() =>
    parseBackup(
      JSON.stringify({ ...envelope(initialState(now)), version: 99 }),
    ),
  );
  assert.throws(() => parseBackup(" ".repeat(MAX_BACKUP_BYTES + 1)));
  const state = reduce(initialState(now), {
    type: "addTask",
    title: "Read",
    now,
  });
  state.tasks.push(state.tasks[0]);
  assert.throws(() => parseBackup(JSON.stringify(envelope(state))));
  const b = envelope(initialState(now));
  b.state.voiceNotes = [
    {
      id: "voice-1",
      uri: "file:///old.m4a",
      title: "Idea",
      createdAt: now,
      seconds: 8,
      done: false,
    },
  ];
  assert.throws(() => parseBackup(JSON.stringify(b)), /missing recording/);
  b.audio = [{ id: "voice-1", data: "not base64!" }];
  assert.throws(() => parseBackup(JSON.stringify(b)), /Invalid recording/);
  b.audio = [{ id: "voice-1", data: "YWJj" }];
  assert.equal(parseBackup(JSON.stringify(b)).state.voiceNotes.length, 1);
});
test("merge is idempotent and preserves local edits, draft and reminder preferences", () => {
  let local = reduce(initialState(now), {
    type: "addTask",
    title: "Current",
    now,
  });
  local.noteDraft = "Unsaved thought";
  local.settings.sessionAlerts = true;
  const incoming = structuredClone(local);
  incoming.tasks[0].title = "Older title";
  incoming.tasks.push({
    ...incoming.tasks[0],
    id: "other",
    title: "Other task",
  });
  const once = combineRestore(local, incoming, "merge");
  const twice = combineRestore(once, incoming, "merge");
  assert.equal(twice.tasks.length, 2);
  assert.equal(twice.tasks[0].title, "Current");
  assert.equal(twice.noteDraft, "Unsaved thought");
  assert.equal(twice.settings.sessionAlerts, true);
});
test("replace disables alerts and resets timers, while restoring content", () => {
  const incoming = reduce(initialState(now), {
    type: "addDistraction",
    text: "Keep this",
    now,
  });
  incoming.settings.sessionAlerts = true;
  incoming.settings.reminders.enabled = true;
  incoming.completionId = "old-session";
  const next = combineRestore(initialState(now), incoming, "replace");
  assert.equal(next.distractions[0].text, "Keep this");
  assert.equal(next.settings.sessionAlerts, false);
  assert.equal(next.settings.reminders.enabled, false);
  assert.equal(next.completionId, null);
  assert.equal(next.timer.id, null);
  assert.equal(incoming.settings.reminders.enabled, true);
});
test("restore cannot overwrite an active or paused session", () => {
  const running = reduce(initialState(now), { type: "startTimer", now });
  assert.throws(
    () => combineRestore(running, initialState(now), "merge"),
    /Stop/,
  );
  const paused = reduce(running, { type: "pauseTimer", now: now + 1000 });
  assert.throws(
    () => combineRestore(paused, initialState(now), "replace"),
    /Stop/,
  );
});
test("legacy voice metadata migrates and new note links and edits survive reload", () => {
  let state = initialState(now);
  state.voiceNotes = [{ uri: "file:///old.m4a", seconds: 12, createdAt: now }];
  state = migrate(state, now);
  assert.equal(state.voiceNotes[0].id, "file:///old.m4a");
  assert.equal(state.voiceNotes[0].title, "Voice note");
  state = reduce(state, { type: "addTask", title: "Read", now });
  state = reduce(state, { type: "startTimer", now });
  state = reduce(state, {
    type: "addDistraction",
    text: "Original thought",
    now,
  });
  const note = state.distractions[0];
  assert.equal(note.taskId, state.activeTaskId);
  assert.equal(note.sessionId, state.timer.id);
  state = reduce(state, {
    type: "editDistraction",
    id: note.id,
    title: "Idea",
    text: "Updated thought",
  });
  const loaded = migrate(state, now);
  assert.equal(loaded.distractions[0].title, "Idea");
  assert.equal(loaded.distractions[0].sessionId, note.sessionId);
  assert.equal(
    reduce(loaded, {
      type: "editDistraction",
      id: note.id,
      title: "",
      text: " ",
    }),
    loaded,
  );
});
