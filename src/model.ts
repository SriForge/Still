/** Still's persistent domain model. All dates are timestamps; day boundaries use local time. */
export type Mode = "focus" | "short" | "long";
export type Reflection = "clear" | "okay" | "scattered";
export type Reminders = {
  enabled: boolean;
  days: number[];
  hour: number;
  minute: number;
  snoozedUntil: number | null;
};
export type Settings = {
  focus: number;
  short: number;
  long: number;
  goal: number;
  theme: "system" | "light" | "dark";
  haptics: boolean;
  chime: boolean;
  reducedMotion: boolean;
  breakPrompts: boolean;
  sessionAlerts: boolean;
  alertSetupDone: boolean;
  lockScreenTimer: boolean;
  reminders: Reminders;
};
export type Subtask = { id: string; title: string; done: boolean };
export type Task = {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  completedAt: number | null;
  estimate: number;
  steps: Subtask[];
};
export type Session = {
  id: string;
  endedAt: number;
  startedAt: number;
  minutes: number;
  taskId: string | null;
  task: string;
  reflection?: Reflection;
  note?: string;
};
export type VoiceNote = {
  id: string;
  uri: string;
  title: string;
  createdAt: number;
  seconds: number;
  taskId?: string;
  sessionId?: string;
  done: boolean;
};
export type Distraction = {
  title?: string;
  taskId?: string;
  sessionId?: string;
  id: string;
  text: string;
  createdAt: number;
  done: boolean;
};
export type DailyPlan = { goal: number; taskIds: string[] };
export type Timer = {
  mode: Mode;
  duration: number;
  remaining: number;
  endAt: number | null;
  startedAt: number | null;
  taskId: string | null;
  taskTitle: string;
  id: string | null;
};
export type State = {
  version: 2;
  noteDraft: string;
  voiceNotes: VoiceNote[];
  settings: Settings;
  timer: Timer;
  tasks: Task[];
  sessions: Session[];
  distractions: Distraction[];
  plans: Record<string, DailyPlan>;
  activeTaskId: string | null;
  cycle: number;
  onboarded: boolean;
  lastOpenedAt: number;
  completionId: string | null;
};
export type WeekDay = {
  key: string;
  date: number;
  label: string;
  minutes: number;
  sessions: number;
  completedTasks: number;
  goal: number | null;
  planned: number | null;
};
export type Action =
  | { type: "saveVoice"; note: VoiceNote }
  | { type: "editVoice"; id: string; title: string; done: boolean }
  | { type: "deleteVoice"; id: string }
  | { type: "editDistraction"; id: string; title: string; text: string }
  | { type: "noteDraft"; text: string }
  | { type: "tick"; now: number }
  | { type: "toggleTimer"; now: number }
  | { type: "startTimer" | "pauseTimer"; now: number }
  | { type: "stopTimer" }
  | { type: "resetTimer" }
  | { type: "mode"; mode: Mode }
  | { type: "preset"; minutes: number }
  | { type: "settings"; patch: Partial<Settings> }
  | { type: "resetSettings" }
  | { type: "onboard"; goal: number; minutes: number }
  | { type: "skipOnboard" }
  | { type: "addTask"; title: string; estimate?: number; now: number }
  | { type: "renameTask"; id: string; title: string }
  | { type: "toggleTask"; id: string; now: number }
  | { type: "deleteTask"; id: string }
  | { type: "estimate"; id: string; estimate: number }
  | { type: "addStep"; taskId: string; title: string }
  | { type: "toggleStep"; taskId: string; id: string }
  | { type: "selectTask"; id: string | null }
  | { type: "priority"; id: string; now: number }
  | { type: "goal"; goal: number; now: number }
  | { type: "addDistraction"; text: string; now: number }
  | { type: "toggleDistraction"; id: string }
  | { type: "deleteDistraction"; id: string }
  | { type: "reflect"; id: string; reflection?: Reflection; note?: string }
  | { type: "dismissCompletion" }
  | { type: "opened"; now: number };

export const defaults: Settings = {
  focus: 25,
  short: 5,
  long: 15,
  goal: 4,
  theme: "system",
  haptics: true,
  chime: true,
  reducedMotion: false,
  breakPrompts: true,
  sessionAlerts: false,
  alertSetupDone: false,
  lockScreenTimer: true,
  reminders: {
    enabled: false,
    days: [1, 2, 3, 4, 5],
    hour: 9,
    minute: 0,
    snoozedUntil: null,
  },
};
let idSequence = 0;
export const makeId = () =>
  `${Date.now().toString(36)}-${(++idSequence).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export const dayKey = (time: number) => {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const freshTimer = (mode: Mode, settings: Settings): Timer => ({
  mode,
  duration: settings[mode] * 60,
  remaining: settings[mode] * 60,
  endAt: null,
  startedAt: null,
  taskId: null,
  taskTitle: "Open focus",
  id: null,
});
export const secondsLeft = (timer: Timer, now = Date.now()) =>
  timer.endAt === null
    ? timer.remaining
    : Math.min(
        timer.duration,
        // Resume may render before the display clock's next tick.
        timer.remaining,
        Math.max(0, Math.ceil((timer.endAt - now) / 1000)),
      );
export const initialState = (now = Date.now()): State => ({
  version: 2,
  noteDraft: "",
  voiceNotes: [],
  settings: {
    ...defaults,
    reminders: { ...defaults.reminders, days: [...defaults.reminders.days] },
  },
  timer: freshTimer("focus", defaults),
  tasks: [],
  sessions: [],
  distractions: [],
  plans: { [dayKey(now)]: { goal: defaults.goal, taskIds: [] } },
  activeTaskId: null,
  cycle: 0,
  onboarded: false,
  lastOpenedAt: now,
  completionId: null,
});
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const int = (value: unknown, fallback: number, min: number, max: number) =>
  finite(value) ? clamp(Math.round(value), min, max) : fallback;
const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const text = (value: unknown, fallback = "", max = 240) =>
  typeof value === "string" ? value.trim().slice(0, max) : fallback;
const bool = (value: unknown, fallback: boolean) =>
  typeof value === "boolean" ? value : fallback;
const nullableTime = (value: unknown) =>
  finite(value) && value >= 0 ? value : null;
const validMode = (value: unknown): Mode =>
  value === "short" || value === "long" ? value : "focus";
const validReflection = (value: unknown): Reflection | undefined =>
  value === "clear" || value === "okay" || value === "scattered"
    ? value
    : undefined;
function cleanSettings(value: unknown): Settings {
  const s = record(value),
    r = record(s.reminders);
  const days = Array.isArray(r.days)
    ? [
        ...new Set(
          r.days.filter(
            (d): d is number =>
              finite(d) && Number.isInteger(d) && d >= 0 && d <= 6,
          ),
        ),
      ]
    : [...defaults.reminders.days];
  return {
    focus: int(s.focus, 25, 1, 120),
    short: int(s.short, 5, 1, 60),
    long: int(s.long, 15, 1, 90),
    goal: int(s.goal, 4, 1, 12),
    theme: s.theme === "light" || s.theme === "dark" ? s.theme : "system",
    haptics: bool(s.haptics, true),
    chime: bool(s.chime, true),
    reducedMotion: bool(s.reducedMotion, false),
    breakPrompts: bool(s.breakPrompts, true),
    sessionAlerts: bool(s.sessionAlerts, false),
    alertSetupDone: bool(s.alertSetupDone, false),
    lockScreenTimer: bool(s.lockScreenTimer, defaults.lockScreenTimer),
    reminders: {
      enabled: bool(r.enabled, false) && days.length > 0,
      days,
      hour: int(r.hour, 9, 0, 23),
      minute: int(r.minute, 0, 0, 59),
      snoozedUntil: nullableTime(r.snoozedUntil),
    },
  };
}
function ensurePlan(state: State, now: number): State {
  const key = dayKey(now);
  if (state.plans[key]) return state;
  const previousKey = Object.keys(state.plans)
    .filter((k) => k < key)
    .sort()
    .pop();
  const unfinished = new Set(
    state.tasks.filter((t) => !t.done).map((t) => t.id),
  );
  const carry = previousKey
    ? state.plans[previousKey].taskIds
        .filter((id) => unfinished.has(id))
        .slice(0, 3)
    : [];
  return {
    ...state,
    plans: {
      ...state.plans,
      [key]: { goal: state.settings.goal, taskIds: carry },
    },
  };
}
function finish(state: State, now: number): State {
  const t = state.timer;
  if (t.endAt === null || secondsLeft(t, now) > 0) return state;
  const isFocus = t.mode === "focus";
  const id = t.id || `recovered-${t.endAt}`;
  const alreadySaved = state.sessions.some((s) => s.id === id);
  const cycle = state.cycle + (isFocus && !alreadySaved ? 1 : 0);
  const session: Session = {
    id,
    endedAt: t.endAt,
    startedAt: t.startedAt ?? t.endAt - t.duration * 1000,
    minutes: t.duration / 60,
    taskId: t.taskId,
    task: t.taskTitle,
  };
  const mode: Mode = isFocus ? (cycle % 4 === 0 ? "long" : "short") : "focus";
  return {
    ...state,
    cycle,
    sessions:
      isFocus && !alreadySaved ? [...state.sessions, session] : state.sessions,
    timer: freshTimer(mode, state.settings),
    completionId: isFocus && !alreadySaved ? id : state.completionId,
  };
}

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case "tick":
      return ensurePlan(finish(state, action.now), action.now);
    case "opened":
      return {
        ...ensurePlan(finish(state, action.now), action.now),
        lastOpenedAt: action.now,
      };
    case "startTimer":
    case "pauseTimer":
    case "toggleTimer": {
      if (action.type === "startTimer" && state.timer.endAt !== null)
        return state;
      if (action.type === "pauseTimer" && state.timer.endAt === null)
        return state;
      const next = ensurePlan(finish(state, action.now), action.now);
      // A press at the deadline completes the old session; it must not start the break accidentally.
      if (next.timer !== state.timer) return next;
      const t = next.timer;
      if (t.endAt !== null)
        return {
          ...next,
          timer: { ...t, remaining: secondsLeft(t, action.now), endAt: null },
        };
      const task = next.tasks.find(
        (task) => task.id === next.activeTaskId && !task.done,
      );
      return {
        ...next,
        completionId: null,
        timer: {
          ...t,
          remaining: t.remaining || t.duration,
          endAt: action.now + (t.remaining || t.duration) * 1000,
          startedAt: t.startedAt ?? action.now,
          id: t.id ?? makeId(),
          taskId: t.id ? t.taskId : (task?.id ?? null),
          taskTitle: t.id ? t.taskTitle : (task?.title ?? "Open focus"),
        },
      };
    }
    case "stopTimer":
    case "resetTimer":
      return { ...state, timer: freshTimer(state.timer.mode, state.settings) };
    case "mode":
      return state.timer.endAt !== null
        ? state
        : { ...state, timer: freshTimer(action.mode, state.settings) };
    case "preset": {
      if (state.timer.endAt !== null || state.timer.mode !== "focus")
        return state;
      const settings = {
        ...state.settings,
        focus: int(action.minutes, state.settings.focus, 1, 120),
      };
      return { ...state, settings, timer: freshTimer("focus", settings) };
    }
    case "resetSettings":
      return reduce(state, {
        type: "settings",
        patch: {
          ...defaults,
          theme: state.settings.theme,
          reducedMotion: state.settings.reducedMotion,
          reminders: { ...defaults.reminders, days: [...defaults.reminders.days] },
        },
      });
    case "settings": {
      const settings = cleanSettings({ ...state.settings, ...action.patch });
      const pristine = state.timer.id === null && state.timer.endAt === null;
      return {
        ...state,
        settings,
        timer: pristine ? freshTimer(state.timer.mode, settings) : state.timer,
      };
    }
    case "onboard": {
      const settings = {
        ...state.settings,
        focus: int(action.minutes, 25, 1, 120),
        goal: int(action.goal, 4, 1, 12),
      };
      const key = dayKey(state.lastOpenedAt);
      return {
        ...state,
        settings,
        onboarded: true,
        timer: state.timer.id ? state.timer : freshTimer("focus", settings),
        plans: {
          ...state.plans,
          [key]: {
            goal: settings.goal,
            taskIds: state.plans[key]?.taskIds ?? [],
          },
        },
      };
    }
    case "skipOnboard":
      return { ...state, onboarded: true };
    case "saveVoice":
      return {
        ...state,
        voiceNotes: [
          action.note,
          ...state.voiceNotes.filter((n) => n.id !== action.note.id),
        ],
      };
    case "editVoice":
      return {
        ...state,
        voiceNotes: state.voiceNotes.map((n) =>
          n.id === action.id
            ? {
                ...n,
                title: action.title.trim().slice(0, 120) || "Voice note",
                done: action.done,
              }
            : n,
        ),
      };
    case "deleteVoice":
      return {
        ...state,
        voiceNotes: state.voiceNotes.filter((n) => n.id !== action.id),
      };
    case "editDistraction":
      return action.text.trim()
        ? {
            ...state,
            distractions: state.distractions.map((n) =>
              n.id === action.id
                ? {
                    ...n,
                    title: action.title.trim().slice(0, 120),
                    text: action.text.trim().slice(0, 500),
                  }
                : n,
            ),
          }
        : state;
    case "noteDraft":
      return { ...state, noteDraft: action.text.slice(0, 500) };
    case "addTask": {
      const title = text(action.title, "", 160);
      if (!title) return state;
      const task: Task = {
        id: makeId(),
        title,
        done: false,
        createdAt: action.now,
        completedAt: null,
        estimate: int(action.estimate, 1, 1, 20),
        steps: [],
      };
      const next = ensurePlan(state, action.now);
      return {
        ...next,
        tasks: [...next.tasks, task],
        activeTaskId: next.tasks.some(
          (t) => t.id === next.activeTaskId && !t.done,
        )
          ? next.activeTaskId
          : task.id,
      };
    }
    case "renameTask": {
      const title = text(action.title, "", 160);
      return title
        ? {
            ...state,
            tasks: state.tasks.map((t) =>
              t.id === action.id ? { ...t, title } : t,
            ),
          }
        : state;
    }
    case "toggleTask":
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.id
            ? { ...t, done: !t.done, completedAt: t.done ? null : action.now }
            : t,
        ),
      };
    case "deleteTask":
      return {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== action.id),
        activeTaskId:
          state.activeTaskId === action.id ? null : state.activeTaskId,
        plans: Object.fromEntries(
          Object.entries(state.plans).map(([key, plan]) => [
            key,
            { ...plan, taskIds: plan.taskIds.filter((id) => id !== action.id) },
          ]),
        ),
      };
    case "estimate":
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.id
            ? { ...t, estimate: int(action.estimate, t.estimate, 1, 20) }
            : t,
        ),
      };
    case "addStep": {
      const title = text(action.title, "", 160);
      if (!title) return state;
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.taskId
            ? {
                ...t,
                steps: [...t.steps, { id: makeId(), title, done: false }],
              }
            : t,
        ),
      };
    }
    case "toggleStep":
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === action.taskId
            ? {
                ...t,
                steps: t.steps.map((s) =>
                  s.id === action.id ? { ...s, done: !s.done } : s,
                ),
              }
            : t,
        ),
      };
    case "selectTask":
      return action.id === null ||
        state.tasks.some((t) => t.id === action.id && !t.done)
        ? { ...state, activeTaskId: action.id }
        : state;
    case "priority": {
      const next = ensurePlan(state, action.now),
        key = dayKey(action.now);
      const plan = {
        ...next.plans[key],
        taskIds: next.plans[key].taskIds.filter((id) =>
          next.tasks.some((t) => t.id === id),
        ),
      };
      const selected = plan.taskIds.includes(action.id);
      if (
        !selected &&
        (plan.taskIds.length >= 3 ||
          !state.tasks.some((t) => t.id === action.id && !t.done))
      )
        return next;
      return {
        ...next,
        plans: {
          ...next.plans,
          [key]: {
            ...plan,
            taskIds: selected
              ? plan.taskIds.filter((id) => id !== action.id)
              : [...plan.taskIds, action.id],
          },
        },
      };
    }
    case "goal": {
      const next = ensurePlan(state, action.now),
        key = dayKey(action.now),
        goal = int(action.goal, state.settings.goal, 1, 12);
      return {
        ...next,
        settings: { ...next.settings, goal },
        plans: { ...next.plans, [key]: { ...next.plans[key], goal } },
      };
    }
    case "addDistraction": {
      const value = text(action.text, "", 500);
      return value
        ? {
            ...state,
            distractions: [
              ...state.distractions,
              {
                id: makeId(),
                text: value,
                createdAt: action.now,
                done: false,
                taskId: state.timer.taskId || state.activeTaskId || undefined,
                sessionId: state.timer.id || undefined,
              },
            ],
          }
        : state;
    }
    case "toggleDistraction":
      return {
        ...state,
        distractions: state.distractions.map((d) =>
          d.id === action.id ? { ...d, done: !d.done } : d,
        ),
      };
    case "deleteDistraction":
      return {
        ...state,
        distractions: state.distractions.filter((d) => d.id !== action.id),
      };
    case "reflect":
      return {
        ...state,
        sessions: state.sessions.map((s) =>
          s.id === action.id
            ? {
                ...s,
                ...(action.reflection ? { reflection: action.reflection } : {}),
                ...(action.note !== undefined
                  ? { note: text(action.note, "", 500) }
                  : {}),
              }
            : s,
        ),
      };
    case "dismissCompletion":
      return { ...state, completionId: null };
  }
}

/** Validate persisted data rather than allowing one malformed field to break app launch. */
export function migrate(raw: unknown, now = Date.now()): State {
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return initialState(now);
    }
  }
  const data = record(raw);
  if (!Object.keys(data).length) return initialState(now);
  const settings = cleanSettings(data.settings);
  if (data.version !== 2 && typeof data.alerts === "boolean")
    settings.sessionAlerts = data.alerts;
  const tasks: Task[] = [];
  const taskIds = new Set<string>();
  for (const value of Array.isArray(data.tasks) ? data.tasks : []) {
    const t = record(value),
      title = text(t.title, "", 160),
      id = text(t.id);
    if (!title || !id || taskIds.has(id)) continue;
    taskIds.add(id);
    const steps: Subtask[] = [];
    const stepIds = new Set<string>();
    for (const value of Array.isArray(t.steps) ? t.steps : []) {
      const s = record(value),
        title = text(s.title, "", 160),
        id = text(s.id);
      if (title && id && !stepIds.has(id)) {
        steps.push({ id, title, done: bool(s.done, false) });
        stepIds.add(id);
      }
    }
    const done = bool(t.done, false);
    tasks.push({
      id,
      title,
      done,
      createdAt: nullableTime(t.createdAt) ?? now,
      completedAt: done ? nullableTime(t.completedAt) : null,
      estimate: int(t.estimate, 1, 1, 20),
      steps,
    });
  }
  const sessions: Session[] = [];
  const sessionIds = new Set<string>();
  for (const value of Array.isArray(data.sessions) ? data.sessions : []) {
    const s = record(value),
      id = text(s.id),
      endedAt = nullableTime(s.endedAt);
    if (
      !id ||
      endedAt === null ||
      !finite(s.minutes) ||
      s.minutes <= 0 ||
      s.minutes > 120 ||
      sessionIds.has(id)
    )
      continue;
    sessionIds.add(id);
    const reflection = validReflection(s.reflection);
    sessions.push({
      id,
      endedAt,
      startedAt: nullableTime(s.startedAt) ?? endedAt - s.minutes * 60000,
      minutes: s.minutes,
      taskId: typeof s.taskId === "string" ? s.taskId : null,
      task: text(s.task, "Open focus", 160),
      ...(reflection ? { reflection } : {}),
      ...(typeof s.note === "string" ? { note: text(s.note, "", 500) } : {}),
    });
  }
  sessions.sort((a, b) => a.endedAt - b.endedAt);
  const distractions: Distraction[] = [];
  const distractionIds = new Set<string>();
  for (const value of Array.isArray(data.distractions)
    ? data.distractions
    : []) {
    const d = record(value),
      id = text(d.id),
      valueText = text(d.text, "", 500);
    if (id && valueText && !distractionIds.has(id)) {
      distractions.push({
        id,
        text: valueText,
        title: text(d.title, "", 120),
        taskId: typeof d.taskId === "string" ? d.taskId : undefined,
        sessionId: typeof d.sessionId === "string" ? d.sessionId : undefined,
        createdAt: nullableTime(d.createdAt) ?? now,
        done: bool(d.done, false),
      });
      distractionIds.add(id);
    }
  }
  const plans: Record<string, DailyPlan> = {};
  for (const [key, value] of Object.entries(record(data.plans))) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    const p = record(value),
      ids = Array.isArray(p.taskIds)
        ? [
            ...new Set(
              p.taskIds.filter((id): id is string => typeof id === "string"),
            ),
          ].slice(0, 3)
        : [];
    plans[key] = { goal: int(p.goal, settings.goal, 1, 12), taskIds: ids };
  }
  const activeCandidate = data.activeTaskId ?? data.active;
  const activeTaskId =
    typeof activeCandidate === "string" &&
    tasks.some((t) => t.id === activeCandidate && !t.done)
      ? activeCandidate
      : null;
  const saved = record(data.timer),
    mode = validMode(saved.mode),
    base = freshTimer(mode, settings);
  const duration = int(saved.duration, base.duration, 60, 7200),
    remaining = int(saved.remaining, duration, 0, duration),
    endAt = nullableTime(saved.endAt);
  const startedAt = nullableTime(saved.startedAt);
  const legacy = data.version !== 2;
  const hasStarted =
    endAt !== null || startedAt !== null || remaining < duration;
  const task = tasks.find((t) => t.id === activeTaskId);
  const timer: Timer = {
    mode,
    duration,
    remaining,
    endAt,
    startedAt: hasStarted
      ? (startedAt ??
        (endAt !== null
          ? endAt - remaining * 1000
          : now - (duration - remaining) * 1000))
      : null,
    taskId: legacy
      ? (task?.id ?? null)
      : typeof saved.taskId === "string"
        ? saved.taskId
        : null,
    taskTitle: text(
      saved.taskTitle,
      legacy ? (task?.title ?? "Open focus") : "Open focus",
      160,
    ),
    id: hasStarted
      ? text(saved.id) ||
        (legacy && endAt !== null ? String(endAt) : `recovered-${endAt ?? now}`)
      : null,
  };
  const state: State = {
    version: 2,
    voiceNotes: migrateVoiceNotes(data.voiceNotes),
    noteDraft:
      typeof data.noteDraft === "string" ? data.noteDraft.slice(0, 500) : "",
    settings,
    timer,
    tasks,
    sessions,
    distractions,
    plans,
    activeTaskId,
    cycle: int(data.cycle, sessions.length, 0, Number.MAX_SAFE_INTEGER),
    onboarded: bool(
      data.onboarded,
      legacy && (tasks.length > 0 || sessions.length > 0 || hasStarted),
    ),
    lastOpenedAt: nullableTime(data.lastOpenedAt) ?? now,
    completionId:
      typeof data.completionId === "string" && sessionIds.has(data.completionId)
        ? data.completionId
        : null,
  };
  return ensurePlan(finish(state, now), now);
}

export function getWeek(state: State, now = Date.now()): WeekDay[] {
  const days: WeekDay[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const date = new Date(now);
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - offset);
    const time = date.getTime(),
      key = dayKey(time),
      sessions = state.sessions.filter((s) => dayKey(s.endedAt) === key),
      plan = state.plans[key];
    days.push({
      key,
      date: time,
      label: date.toLocaleDateString("en", { weekday: "short" }),
      minutes: sessions.reduce((sum, s) => sum + s.minutes, 0),
      sessions: sessions.length,
      completedTasks: state.tasks.filter(
        (t) => t.completedAt !== null && dayKey(t.completedAt) === key,
      ).length,
      goal: plan?.goal ?? null,
      planned: plan?.goal ?? null,
    });
  }
  return days;
}

export function migrateVoiceNotes(raw: unknown): VoiceNote[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((value) => {
    const n = record(value);
    const uri = text(n.uri, "", 2000);
    const id = text(n.id, uri, 2000);
    if (
      !id ||
      seen.has(id) ||
      !uri.startsWith("file:") ||
      !finite(n.createdAt) ||
      !finite(n.seconds) ||
      n.seconds <= 0
    )
      return [];
    seen.add(id);
    return [
      {
        id,
        uri,
        title: text(n.title, "Voice note", 120),
        createdAt: n.createdAt,
        seconds: n.seconds,
        done: n.done === true,
        taskId: typeof n.taskId === "string" ? n.taskId : undefined,
        sessionId: typeof n.sessionId === "string" ? n.sessionId : undefined,
      },
    ];
  });
}
