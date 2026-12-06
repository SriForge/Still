export type Mode = "focus" | "short" | "long";
export type Settings = {
  focus: number;
  short: number;
  long: number;
  goal: number;
};
export type Task = { id: string; title: string; done: boolean };
export type Session = {
  id: string;
  endedAt: number;
  minutes: number;
  task: string;
};
export type Timer = {
  mode: Mode;
  remaining: number;
  endAt: number | null;
  duration: number;
};
export const defaults: Settings = { focus: 25, short: 5, long: 15, goal: 4 };
export const freshTimer = (mode: Mode, settings: Settings): Timer => ({
  mode,
  remaining: settings[mode] * 60,
  endAt: null,
  duration: settings[mode] * 60,
});
export const secondsLeft = (timer: Timer, now = Date.now()) =>
  timer.endAt === null
    ? timer.remaining
    : Math.max(0, Math.ceil((timer.endAt - now) / 1000));
export const nextMode = (mode: Mode, completed: number): Mode =>
  mode === "focus" ? (completed % 4 === 0 ? "long" : "short") : "focus";
export const dayKey = (date: number) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
