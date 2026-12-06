import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { AndroidImportance, IosAuthorizationStatus } from "expo-notifications";

import { nativeAlarm } from "./nativeAlarm";

export async function requestSessionAlertPermission(): Promise<boolean> {
  if (nativeAlarm) return nativeAlarm.requestPermission();
  return requestAlertPermission();
}

const SESSION_ID = "still.v2.session";
const ROUTINE_PREFIX = "still.v2.routine.";
const isExpoGo = Constants.executionEnvironment === "storeClient";
const alertSound = isExpoGo ? "default" : "completion-marimba.wav";
const SOUND_CHANNEL = isExpoGo ? "still-preview-default" : "still-v4-completion-marimba";
const SILENT_CHANNEL = "still-v2-quiet";
const MAX_ROUTINE_REMINDERS = 56;

export type ReminderSettings = {
  enabled: boolean;
  /** JavaScript weekdays: Sunday is 0, Saturday is 6. */
  days: number[];
  hour: number;
  minute: number;
  snoozedUntil: number | null;
};

let initialized = false;
let sessionRevision = 0;
let routineRevision = 0;
let sessionQueue = Promise.resolve();
let routineQueue = Promise.resolve();
let channelSetup: Promise<void> | undefined;

/** Install once. Foreground session feedback is owned by useFeedback. */
export function initializeNotifications(): void {
  if (Platform.OS === "web" || initialized) return;
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const isSession = notification.request.identifier === SESSION_ID && AppState.currentState === "active";
      return {
        shouldShowBanner: !isSession,
        shouldShowList: !isSession,
        shouldPlaySound:
          !isSession && notification.request.content.data?.chime === true,
        shouldSetBadge: false,
      };
    },
  });
  initialized = true;
}

async function ensureChannels(): Promise<void> {
  if (Platform.OS !== "android") return;
  // Android channel sounds are immutable; distinct channels make the sound toggle work.
  channelSetup ??= Promise.all([
    Notifications.setNotificationChannelAsync(SOUND_CHANNEL, {
      name: "Gentle focus reminders",
      importance: AndroidImportance.DEFAULT,
      sound: alertSound,
      enableVibrate: false,
    }),
    Notifications.setNotificationChannelAsync(SILENT_CHANNEL, {
      name: "Quiet focus reminders",
      importance: AndroidImportance.DEFAULT,
      sound: null,
      enableVibrate: false,
    }),
  ])
    .then(() => undefined)
    .catch((error) => {
      channelSetup = undefined;
      throw error;
    });
  return channelSetup;
}

function isAllowed(
  permissions: Notifications.NotificationPermissionsStatus,
): boolean {
  return (
    permissions.granted ||
    permissions.ios?.status === IosAuthorizationStatus.PROVISIONAL ||
    permissions.ios?.status === IosAuthorizationStatus.EPHEMERAL
  );
}

/** Request only after the person chooses to enable alerts. */
export async function requestAlertPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  initializeNotifications();
  await ensureChannels();
  const current = await Notifications.getPermissionsAsync();
  if (isAllowed(current)) return true;
  if (!current.canAskAgain) return false;
  return isAllowed(
    await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    }),
  );
}

export async function getAlertStatus(): Promise<string> {
  if (nativeAlarm) return await nativeAlarm.authorized()
    ? "System alarms are allowed, with a lock-screen Stop button."
    : "Allow Alarms for Still in device Settings.";
  const permission = await Notifications.getPermissionsAsync();
  if (!isAllowed(permission)) return "Notifications are off in device settings.";
  if (permission.ios?.status === IosAuthorizationStatus.PROVISIONAL)
    return "Notifications are delivered quietly. Enable alerts and Sounds in device settings.";
  if (permission.ios?.allowsSound === false)
    return "Notifications are allowed, but Sounds is off in device settings.";
  if (permission.ios?.allowsDisplayOnLockScreen === false)
    return "Notifications are allowed, but Lock Screen display is off in device settings.";
  return "Notifications are allowed. Silent mode and Focus may still silence sounds.";
}

export async function testCompletionAlert(): Promise<void> {
  if (nativeAlarm) {
    if (!(await nativeAlarm.requestPermission())) throw new Error("Allow Alarms for Still in device Settings.");
    return nativeAlarm.test();
  }
  initializeNotifications();
  await assertPermission();
  await Notifications.cancelScheduledNotificationAsync("still.v2.test");
  await Notifications.scheduleNotificationAsync({
    identifier: "still.v2.test",
    content: {
      title: "Still alert test",
      body: "Your completion alerts are ready.",
      sound: alertSound,
      data: { kind: "test", chime: true },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(Date.now() + 10000),
      channelId: SOUND_CHANNEL,
    },
  });
}

async function assertPermission(): Promise<void> {
  if (!isAllowed(await Notifications.getPermissionsAsync())) {
    throw new Error(
      "Notifications are turned off in your device settings. Your timer still works.",
    );
  }
  await ensureChannels();
}

/**
 * v1 did not namespace its randomly generated IDs. Run only during v1 migration:
 * its two exact titles identify the old timer alerts without touching other alerts.
 */
export function cleanupLegacySessionAlerts(): Promise<void> {
  if (Platform.OS === "web") return Promise.resolve();
  const operation = sessionQueue
    .catch(() => undefined)
    .then(async () => {
      const pending = await Notifications.getAllScheduledNotificationsAsync();
      for (const request of pending) {
        const title = request.content.title;
        if (
          !request.identifier.startsWith("still.v2.") &&
          (title === "Time to take a breath 🌿" ||
            title === "Ready for a fresh focus?")
        ) {
          await Notifications.cancelScheduledNotificationAsync(
            request.identifier,
          );
        }
      }
    });
  sessionQueue = operation;
  return operation;
}

/** Replaces only Still's timer notification. A pause/reset cancels its previous deadline. */
export function syncSessionAlert(
  timer: { endAt: number | null; mode: string },
  enabled: boolean,
  chime: boolean,
): Promise<void> {
  if (Platform.OS === "web") return Promise.resolve();
  const revision = ++sessionRevision;
  const snapshot = { ...timer };
  const operation = sessionQueue
    .catch(() => undefined)
    .then(async () => {
      if (revision !== sessionRevision) return;
      await Notifications.cancelScheduledNotificationAsync(SESSION_ID);
      if (nativeAlarm) {
        await nativeAlarm.sync(snapshot.endAt, snapshot.mode, enabled && chime);
        if (chime || !enabled) return;
      }
      if (
        !enabled ||
        snapshot.endAt === null ||
        snapshot.endAt <= Date.now() ||
        revision !== sessionRevision
      )
        return;
      await assertPermission();
      if (revision !== sessionRevision || snapshot.endAt <= Date.now()) return;
      await Notifications.scheduleNotificationAsync({
        identifier: SESSION_ID,
        content: {
          title:
            snapshot.mode === "focus"
              ? "A little progress, made."
              : "A fresh moment awaits.",
          body:
            snapshot.mode === "focus"
              ? "Your focus session is complete. Take a breath and enjoy your break."
              : "Your break is complete. Start your next session when you feel ready.",
          sound: chime ? alertSound : false,
          data: { kind: "session", chime },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(snapshot.endAt),
          channelId: chime ? SOUND_CHANNEL : SILENT_CHANNEL,
        },
      });
    });
  sessionQueue = operation;
  return operation;
}

/**
 * Rolling local-calendar occurrences rather than repeating interval alarms:
 * chosen weekdays, daylight-saving changes and snooze-until all stay meaningful.
 * A foreground sync replenishes the next 56 reminders, leaving space for a timer
 * under iOS's 64 pending local notification limit.
 */
export function getRoutineDates(
  settings: ReminderSettings,
  now = Date.now(),
): Date[] {
  if (!settings.enabled) return [];
  const days = new Set(
    settings.days.filter(
      (day) => Number.isInteger(day) && day >= 0 && day <= 6,
    ),
  );
  if (!days.size) return [];
  if (
    !Number.isInteger(settings.hour) ||
    settings.hour < 0 ||
    settings.hour > 23 ||
    !Number.isInteger(settings.minute) ||
    settings.minute < 0 ||
    settings.minute > 59
  ) {
    throw new Error("Choose a valid reminder time.");
  }
  const earliest = Math.max(now, settings.snoozedUntil ?? 0);
  const dates: Date[] = [];
  const day = new Date(earliest);
  // With at least one selected weekday, 400 calendar days cover 56 occurrences.
  for (
    let offset = 0;
    offset < 400 && dates.length < MAX_ROUTINE_REMINDERS;
    offset += 1
  ) {
    const next = new Date(day);
    next.setDate(day.getDate() + offset);
    next.setHours(settings.hour, settings.minute, 0, 0);
    if (days.has(next.getDay()) && next.getTime() > earliest) dates.push(next);
  }
  return dates;
}

/** Call on hydration, foreground resume, and reminder/sound setting changes. */
export function syncRoutineReminders(
  settings: ReminderSettings,
  chime: boolean,
): Promise<void> {
  if (Platform.OS === "web") return Promise.resolve();
  const revision = ++routineRevision;
  const snapshot = { ...settings, days: [...settings.days] };
  const operation = routineQueue
    .catch(() => undefined)
    .then(async () => {
      if (revision !== routineRevision) return;
      const pending = await Notifications.getAllScheduledNotificationsAsync();
      for (const request of pending) {
        if (request.identifier.startsWith(ROUTINE_PREFIX)) {
          await Notifications.cancelScheduledNotificationAsync(
            request.identifier,
          );
        }
      }
      if (!snapshot.enabled || revision !== routineRevision) return;
      const dates = getRoutineDates(snapshot);
      if (!dates.length) return;
      await assertPermission();
      for (const date of dates) {
        if (revision !== routineRevision) return;
        await Notifications.scheduleNotificationAsync({
          identifier: `${ROUTINE_PREFIX}${date.getTime()}`,
          content: {
            title: "Make a little room for yourself.",
            body: "One task. One quiet session. Your next focus is here when you’re ready.",
            sound: chime ? alertSound : false,
            data: { kind: "routine", chime },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date,
            channelId: chime ? SOUND_CHANNEL : SILENT_CHANNEL,
          },
        });
      }
    });
  routineQueue = operation;
  return operation;
}
