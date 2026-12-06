import type { Action, Timer } from "./model";

export const supportsLockScreenTimer = false;
export async function syncLockScreenTimer(_timer: Timer, _enabled: boolean): Promise<void> {}

export function subscribeLockScreenTimer(_onAction: (action: Action, sessionId: string) => void): () => void {
  return () => {};
}
