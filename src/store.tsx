import React, {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AccessibilityInfo, AppState, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Action, initialState, migrate, reduce, State } from "./model";
import { dark, light, Palette } from "./theme";
import {
  cleanupLegacySessionAlerts,
  initializeNotifications,
  syncRoutineReminders,
  syncSessionAlert,
} from "./services";
import { useFeedback } from "./useFeedback";
import { subscribeLockScreenTimer, syncLockScreenTimer } from "./lockScreenTimer";
import { nativeAlarm } from "./nativeAlarm";
const KEY = "still.pomodoro.v2";
const Context = createContext<{
  state: State;
  dispatch: (action: Action) => void;
  now: number;
  ready: boolean;
  c: Palette;
  reducedMotion: boolean;
  notice: string;
  notify: (message: string) => void;
  tap: () => void;
  previewSound: () => void;
  stopSound: () => void;
  soundActive: boolean;
  breakCompletion: "short" | "long" | null;
  dismissBreakCompletion: () => void;
  immersive: boolean;
  setImmersive: (value: boolean) => void;
  welcomeBack: boolean;
  persistAction: (action: Action) => Promise<void>;
  restoreData: (build: (current: State) => State) => Promise<void>;
} | null>(null);
export function AppProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState(() => initialState());
  const stateRef = useRef(state);
  const [alarmRinging, setAlarmRinging] = useState(false);
  const [ready, setReady] = useState(false);
  const [canSave, setCanSave] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [notice, notify] = useState("");
  const [immersive, setImmersive] = useState(false);
  const [breakCompletion, setBreakCompletion] = useState<"short" | "long" | null>(null);
  const [welcomeBack, setWelcomeBack] = useState(false);
  const [systemReduced, setSystemReduced] = useState(false);
  const scheme = useColorScheme();
  const restoring = useRef(false);
  const writeQueue = useRef(Promise.resolve());
  const feedback = useFeedback(state.settings, notify);
  const feedbackRef = useRef(feedback);
  useEffect(() => {
    feedbackRef.current = feedback;
  }, [feedback]);
  const dispatch = useCallback((action: Action) => {
    if (restoring.current) return;
    const next = reduce(stateRef.current, action);
    if (next !== stateRef.current) {
      if (
        next.completionId &&
        next.completionId !== stateRef.current.completionId
      )
        setImmersive(false);
      stateRef.current = next;
      setState(next);
    }
  }, []);
  useEffect(() => {
    let alive = true;
    initializeNotifications();
    (async () => {
      try {
        const current = await AsyncStorage.getItem(KEY);
        const raw =
          current || (await AsyncStorage.getItem("still.pomodoro.v1"));
        if (!current && raw)
          await cleanupLegacySessionAlerts().catch(() =>
            notify("An old session alert could not be cleared."),
          );
        const data = raw ? JSON.parse(raw) : null;
        if (data && data.voiceNotes === undefined)
          data.voiceNotes = JSON.parse(
            (await AsyncStorage.getItem("still.voice-notes.v1")) || "[]",
          );
        const loaded = migrate(data, Date.now());
        if (!alive) return;
        setWelcomeBack(
          loaded.sessions.length > 0 &&
            Date.now() - loaded.lastOpenedAt > 36 * 3600000,
        );
        const next = reduce(loaded, { type: "opened", now: Date.now() });
        stateRef.current = next;
        setState(next);
        setCanSave(true);
      } catch {
        notify(
          "Saved data could not be loaded. Close and reopen the app to try again.",
        );
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setSystemReduced)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setSystemReduced,
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!ready || !canSave) return;
    const value = JSON.stringify(state);
    writeQueue.current = writeQueue.current
      .then(() => AsyncStorage.setItem(KEY, value))
      .catch(() => {
        notify(
          "Your changes could not be saved. Please check available device storage.",
        );
      });
  }, [state, ready, canSave]);
  useEffect(() => {
    if (!ready) return;
    const update = () => {
      // Let the OS deliver the scheduled alert while JavaScript is backgrounded.
      if (AppState.currentState !== "active") return;
      const time = Date.now();
      setNow(time);
      if (nativeAlarm) void nativeAlarm.isRinging().then(setAlarmRinging).catch(() => {});
      const before = stateRef.current;
      dispatch({ type: "tick", now: time });
      const after = stateRef.current;
      if (
        before.timer.endAt &&
        after.timer.endAt === null &&
        AppState.currentState === "active"
      ) {
        if (before.timer.mode !== "focus") {
          setBreakCompletion(before.timer.mode);
          setImmersive(false);
        }
        feedbackRef.current.complete(!(nativeAlarm && before.settings.sessionAlerts && before.settings.chime));
      }
    };
    update();
    const id = setInterval(update, 1000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        update();
        dispatch({ type: "opened", now: Date.now() });
        if (canSave && stateRef.current.timer.endAt !== null) {
          void syncSessionAlert(stateRef.current.timer, stateRef.current.settings.sessionAlerts, stateRef.current.settings.chime)
            .catch(() => notify("Completion alert could not be updated. Check notification settings."));
        }
        if (canSave)
          syncRoutineReminders(
            stateRef.current.settings.reminders,
            stateRef.current.settings.chime,
          ).catch(() =>
            notify(
              "Routine reminders could not be updated. Check notification permissions.",
            ),
          );
      }
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [ready, dispatch, canSave]);
  useEffect(() => {
    if (!ready || !canSave) return;
    syncSessionAlert(
      { endAt: state.timer.endAt, mode: state.timer.mode },
      state.settings.sessionAlerts,
      state.settings.chime,
    ).catch((error: unknown) =>
      notify(error instanceof Error ? error.message : "Session alert could not be scheduled. Check notification settings."),
    );
  }, [
    ready,
    canSave,
    state.timer.endAt,
    state.timer.mode,
    state.settings.sessionAlerts,
    state.settings.chime,
  ]);
  useEffect(() => {
    if (!ready || !canSave) return;
    syncRoutineReminders(state.settings.reminders, state.settings.chime).catch(
      () =>
        notify(
          "Routine reminders could not be scheduled. Check notification permissions.",
        ),
    );
  }, [ready, canSave, state.settings.reminders, state.settings.chime]);
  useEffect(() => {
    if (!ready || !canSave) return;
    void syncLockScreenTimer(state.timer, state.settings.lockScreenTimer).catch((error: unknown) =>
      notify(error instanceof Error
        ? `Lock-screen timer: ${error.message}`
        : "Lock-screen timer could not start. Check Live Activities in device settings."),
    );
  }, [ready, canSave, state.timer, state.settings.lockScreenTimer]);

  useEffect(() => {
    if (!ready || !canSave) return;
    return subscribeLockScreenTimer((action, sessionId) => {
      const current = stateRef.current;
      if (!current.settings.lockScreenTimer || current.timer.id !== sessionId || restoring.current) return;
      dispatch(action);
      const next = stateRef.current;
      if (next === current) return;
      // Do the background work directly: React effects may wait until foregrounding.
      const value = JSON.stringify(next);
      writeQueue.current = writeQueue.current
        .then(() => AsyncStorage.setItem(KEY, value))
        .catch(() => notify("Your timer change could not be saved."));
      void Promise.all([
        syncSessionAlert(next.timer, next.settings.sessionAlerts, next.settings.chime),
        syncLockScreenTimer(next.timer, next.settings.lockScreenTimer),
      ]).catch(() => notify("The lock-screen timer could not be updated."));
      setNow(Date.now());
    });
  }, [ready, canSave, dispatch]);

  async function restoreData(build: (current: State) => State) {
    if (!canSave || restoring.current)
      throw new Error("Storage is not ready. Please try again.");
    restoring.current = true;
    try {
      await writeQueue.current;
      const next = build(stateRef.current);
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
      stateRef.current = next;
      setState(next);
    } finally {
      restoring.current = false;
    }
  }
  async function persistAction(action: Action) {
    await restoreData((current) => reduce(current, action));
  }
  function stopSound() {
    feedback.stop();
    if (nativeAlarm) void nativeAlarm.stop().then(() => setAlarmRinging(false)).catch(() => notify("The alarm could not stop. Use Stop on the lock screen."));
  }
  const c =
    state.settings.theme === "dark" ||
    (state.settings.theme === "system" && scheme === "dark")
      ? dark
      : light;
  return (
    <Context.Provider
      value={{
        state,
        dispatch,
        persistAction,
        restoreData,
        now,
        ready,
        c,
        reducedMotion: systemReduced || state.settings.reducedMotion,
        notice,
        notify,
        tap: feedback.tap,
        previewSound: feedback.preview,
        stopSound,
        soundActive: feedback.soundActive || alarmRinging,
        breakCompletion,
        dismissBreakCompletion: () => {
          stopSound();
          setBreakCompletion(null);
        },
        immersive,
        setImmersive,
        welcomeBack,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useApp() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("AppProvider is missing");
  return ctx;
}
