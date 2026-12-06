import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(
  readFileSync(new URL("./useFeedback.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;
const flush = () => new Promise((resolve) => setImmediate(resolve));
function fixture({ platform = "ios", chime = true, prepare = async () => {}, loaded = true } = {}) {
  const effects = [];
  const calls = [];
  const notices = [];
  let loadOptions;
  const player = {
    isLoaded: loaded, currentTime: 0, muted: false, volume: 1,
    play() { calls.push("play"); },
    pause() { calls.push("pause"); },
    seekTo: async () => { calls.push("seek"); player.currentTime = 0; },
    addListener: () => ({ remove() {} }),
  };
  const exports = {};
  vm.runInNewContext(source, {
    exports,
    require(name) {
      if (name === "react") return {
        useState: (value) => [value, () => {}],
        useCallback: (fn) => fn, useMemo: (fn) => fn(),
        useRef: (value) => ({ current: value }), useEffect: (fn) => effects.push(fn),
      };
      if (name === "react-native") return { Platform: { OS: platform } };
      if (name === "expo-audio") return {
        useAudioPlayer: (_, options) => { loadOptions = options; return player; },
        setAudioModeAsync: (mode) => { calls.push("prepare"); return prepare(mode); },
      };
      if (name === "expo-haptics") return {};
      if (name.endsWith("completion-marimba.wav")) return 1;
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  const feedback = exports.useFeedback({ chime, haptics: false }, (message) => notices.push(message));
  const cleanups = effects.map((fn) => fn());
  return { feedback, calls, notices, player, loadOptions, unmount: () => cleanups.forEach((fn) => fn?.()) };
}

test("native chime waits for audio setup before playing the downloaded clip", async () => {
  let finish;
  const f = fixture({ prepare: () => new Promise((resolve) => { finish = resolve; }) });
  assert.equal(f.loadOptions.downloadFirst, true);
  f.feedback.preview();
  assert.deepEqual(f.calls, ["prepare"]);
  finish();
  await flush();
  assert.deepEqual(f.calls, ["prepare", "play"]);
});

test("stop cancels a chime waiting for audio setup", async () => {
  let finish;
  const f = fixture({ prepare: () => new Promise((resolve) => { finish = resolve; }) });
  f.feedback.complete();
  f.feedback.stop();
  finish();
  await flush();
  assert.deepEqual(f.calls, ["prepare", "pause"]);
});

test("stop immediately pauses a playing chime", () => {
  const f = fixture({ platform: "web" });
  f.feedback.complete();
  f.feedback.stop();
  assert.deepEqual(f.calls, ["play", "pause"]);
});

test("audio setup failures are reported rather than silently ignored", async () => {
  const f = fixture({ prepare: async () => { throw new Error("Audio session unavailable"); } });
  f.feedback.complete();
  await flush();
  assert.deepEqual(f.calls, ["prepare"]);
  assert.match(f.notices[0], /could not play/);
});

test("unloaded native audio reports a useful retry message", async () => {
  const f = fixture({ loaded: false });
  f.feedback.preview();
  await flush();
  assert.equal(f.calls.includes("play"), false);
  assert.match(f.notices[0], /still loading/);
});

test("repeated chimes rewind before playback", async () => {
  const f = fixture();
  f.player.currentTime = 2.2;
  f.feedback.complete();
  await flush();
  assert.deepEqual(f.calls, ["prepare", "seek", "play"]);
});

test("web preview retains synchronous playback during the user's gesture", () => {
  const f = fixture({ platform: "web" });
  f.feedback.preview();
  assert.deepEqual(f.calls, ["play"]);
});

test("disabled chimes and unmounted players do not play", async () => {
  const disabled = fixture({ chime: false });
  disabled.feedback.complete();
  assert.deepEqual(disabled.calls, []);
  let finish;
  const f = fixture({ prepare: () => new Promise((resolve) => { finish = resolve; }) });
  f.feedback.preview();
  f.unmount();
  finish();
  await flush();
  assert.equal(f.calls.includes("play"), false);
});
