import { requireOptionalNativeModule } from "expo";
import type { Action, Timer } from "./model";

export const supportsLockScreenTimer = !!requireOptionalNativeModule("ExpoWidgets");
let queue = Promise.resolve();
let revision = 0;

/** Serialize changes so a pause or reset cannot leave an older activity running. */
export function syncLockScreenTimer(timer: Timer, enabled: boolean): Promise<void> {
  if (!supportsLockScreenTimer) return Promise.resolve();
  const request = ++revision;
  const snapshot = { ...timer };
  const operation = queue.catch(() => undefined).then(async () => {
    if (request !== revision) return;
    const { default: activity } = await import("./widgets/TimerActivity");
    if (request !== revision) return;
    const instances = activity.getInstances();
    if (!enabled || !snapshot.id || (snapshot.endAt !== null && snapshot.endAt <= Date.now())) {
      for (const instance of instances) await instance.end("immediate");
      return;
    }
    const props = {
      label: snapshot.mode === "focus" ? "Focus" : snapshot.mode === "short" ? "Short break" : "Long break",
      // Keep the ring relative to the full session after a pause/resume.
      startAt: (snapshot.endAt ?? Date.now()) - snapshot.duration * 1000,
      endAt: snapshot.endAt ?? Date.now(),
      paused: snapshot.endAt === null,
      remaining: snapshot.remaining,
      duration: snapshot.duration,
      sessionId: snapshot.id,
    };
    // Recover an activity after app relaunch rather than creating duplicates.
    const [current, ...duplicates] = instances;
    for (const duplicate of duplicates) await duplicate.end("immediate");
    if (request !== revision) return;
    const staleDate = props.paused ? undefined : new Date(props.endAt);
    if (current) await current.update(props, staleDate);
    else activity.start(props, "still:///", staleDate);
  });
  queue = operation;
  return operation;
}

/** Live Activity intents wake the app in the background and deliver an explicit action. */
export function subscribeLockScreenTimer(
  onAction: (action: Action, sessionId: string) => void,
): () => void {
  let disposed = false;
  let remove: (() => void) | undefined;
  if (supportsLockScreenTimer) {
    void Promise.all([import("expo-widgets"), import("./widgets/TimerActivity")]).then(
      ([widgets, { default: activity }]) => {
        if (disposed) return;
        const subscription = widgets.addUserInteractionListener((event) => {
          if (!activity.getInstances().some((instance) => instance.getId() === event.source)) return;
          const match = /^(pause|resume):(.+)$/.exec(event.target);
          if (!match || !Number.isFinite(event.timestamp)) return;
          onAction({ type: match[1] === "pause" ? "pauseTimer" : "startTimer", now: event.timestamp }, match[2]);
        });
        remove = () => subscription.remove();
      },
    ).catch(() => {});
  }
  return () => { disposed = true; remove?.(); };
}
