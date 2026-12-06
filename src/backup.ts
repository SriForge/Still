import { freshTimer, migrate, type State } from "./model.ts";
export const MAX_BACKUP_BYTES = 40 * 1024 * 1024;
export type Backup = {
  format: "still-backup";
  version: 1;
  createdAt: number;
  state: State;
  audio: { id: string; data: string }[];
};
export function parseBackup(raw: string): Backup {
  if (raw.length > MAX_BACKUP_BYTES)
    throw new Error("Backup exceeds the 40 MB limit.");
  let b: Backup;
  try {
    b = JSON.parse(raw);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  if (
    !b ||
    b.format !== "still-backup" ||
    b.version !== 1 ||
    !Number.isFinite(b.createdAt) ||
    !b.state ||
    b.state.version !== 2 ||
    !b.state.settings ||
    !b.state.plans ||
    !Array.isArray(b.audio)
  )
    throw new Error("This is not a supported Still backup.");
  for (const key of [
    "tasks",
    "sessions",
    "distractions",
    "voiceNotes",
  ] as const) {
    const rows = b.state[key];
    if (
      !Array.isArray(rows) ||
      rows.length > 10000 ||
      rows.some((n) => !n || typeof n.id !== "string" || !n.id) ||
      new Set(rows.map((n) => n.id)).size !== rows.length
    )
      throw new Error(`Invalid ${key} in backup.`);
  }
  const ids = new Set<string>();
  for (const a of b.audio) {
    if (
      !a ||
      typeof a.id !== "string" ||
      ids.has(a.id) ||
      typeof a.data !== "string" ||
      !a.data.length ||
      a.data.length % 4 !== 0 ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(a.data)
    )
      throw new Error("Invalid recording in backup.");
    ids.add(a.id);
  }
  if (
    b.audio.length !== b.state.voiceNotes.length ||
    b.state.voiceNotes.some(
      (n) => !ids.has(n.id) || !Number.isFinite(n.seconds) || n.seconds <= 0,
    )
  )
    throw new Error("Backup is missing recording audio.");
  // Never let migration finish an imported timer and invent a completed session.
  const state = migrate(
    {
      ...b.state,
      timer: freshTimer("focus", b.state.settings),
      completionId: null,
    },
    Date.now(),
  );
  for (const key of [
    "tasks",
    "sessions",
    "distractions",
    "voiceNotes",
  ] as const)
    if (state[key].length !== b.state[key].length)
      throw new Error(`Damaged ${key} in backup.`);
  return {
    format: "still-backup",
    version: 1,
    createdAt: b.createdAt,
    state,
    audio: b.audio,
  };
}
export function combineRestore(
  current: State,
  incoming: State,
  mode: "merge" | "replace",
): State {
  if (current.timer.id)
    throw new Error("Stop the current session before restoring a backup.");
  const unique = <T extends { id: string }>(local: T[], imported: T[]) => {
    const ids = new Set(local.map((n) => n.id));
    return [...local, ...imported.filter((n) => !ids.has(n.id))];
  };
  const next: State =
    mode === "replace"
      ? { ...incoming }
      : {
          ...current,
          tasks: unique(current.tasks, incoming.tasks),
          sessions: unique(current.sessions, incoming.sessions).sort(
            (a, b) => a.endedAt - b.endedAt,
          ),
          distractions: unique(current.distractions, incoming.distractions),
          voiceNotes: unique(current.voiceNotes, incoming.voiceNotes),
          plans: { ...incoming.plans, ...current.plans },
        };
  if (mode === "replace")
    next.settings = {
      ...next.settings,
      sessionAlerts: false,
      lockScreenTimer: false,
      alertSetupDone: false,
      reminders: {
        ...next.settings.reminders,
        enabled: false,
        snoozedUntil: null,
      },
    };
  return {
    ...next,
    timer: freshTimer("focus", next.settings),
    completionId: null,
    onboarded: true,
    lastOpenedAt: Date.now(),
  };
}
