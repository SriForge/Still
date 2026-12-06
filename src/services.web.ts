// The browser preview keeps device permission APIs out of its bundle.
export const getAlertStatus = async (): Promise<string> => "Completion notifications require the iOS or Android app.";
export const testCompletionAlert = async (): Promise<void> => {};
export const initializeNotifications = (): void => {};
export const cleanupLegacySessionAlerts = async (): Promise<void> => {};
export const requestAlertPermission = async (): Promise<boolean> => false;
export const syncSessionAlert = async (
  _timer: { endAt: number | null; mode: string },
  _enabled: boolean,
  _chime: boolean,
): Promise<void> => {};
export const syncRoutineReminders = async (
  _settings: {
    enabled: boolean;
    days: number[];
    hour: number;
    minute: number;
    snoozedUntil: number | null;
  },
  _chime: boolean,
): Promise<void> => {};

export const requestSessionAlertPermission = requestAlertPermission;
