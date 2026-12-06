import { dayKey, type Session } from "./model";

export function summarizeSessions(
  sessions: Session[],
  now: number,
  days: 7 | 30,
) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days + 1);
  const previousStart = new Date(start);
  previousStart.setDate(previousStart.getDate() - days);
  const daily = Array.from({ length: days }, (_, index) => {
    const date = new Date(start);
    date.setDate(date.getDate() + index);
    return {
      key: dayKey(date.getTime()),
      date: date.getTime(),
      minutes: 0,
      count: 0,
    };
  });
  const byDay = new Map(daily.map((day) => [day.key, day]));
  const tasks = new Map<
    string,
    { title: string; minutes: number; count: number }
  >();
  const reflections = { clear: 0, okay: 0, scattered: 0 };
  let minutes = 0;
  let count = 0;
  let previousMinutes = 0;
  for (const session of sessions) {
    if (session.endedAt > now) continue;
    if (session.endedAt < start.getTime()) {
      if (session.endedAt >= previousStart.getTime())
        previousMinutes += session.minutes;
      continue;
    }
    const day = byDay.get(dayKey(session.endedAt));
    if (!day) continue;
    day.minutes += session.minutes;
    day.count += 1;
    minutes += session.minutes;
    count += 1;
    const key = session.taskId ?? session.task;
    const task = tasks.get(key) ?? {
      title: session.task,
      minutes: 0,
      count: 0,
    };
    task.minutes += session.minutes;
    task.count += 1;
    tasks.set(key, task);
    if (session.reflection) reflections[session.reflection] += 1;
  }
  return {
    daily,
    minutes,
    count,
    previousMinutes,
    reflections,
    activeDays: daily.filter((day) => day.count > 0).length,
    average: count ? minutes / count : 0,
    tasks: [...tasks.values()].sort((a, b) => b.minutes - a.minutes),
    reflected: Object.values(reflections).reduce(
      (sum, value) => sum + value,
      0,
    ),
  };
}
