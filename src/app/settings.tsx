import React, { useEffect, useState } from "react";
import { AppState, Linking, Platform, View } from "react-native";
import { useApp } from "../store";
import { defaults } from "../model";
import { supportsLockScreenTimer } from "../lockScreenTimer";
import { nativeAlarm } from "../nativeAlarm";
import AlertSetup from "../components/AlertSetup";
import { getAlertStatus, requestSessionAlertPermission, requestAlertPermission, testCompletionAlert } from "../services";
import {
  Button,
  Card,
  Chip,
  Icon,
  Input,
  Row,
  Screen,
  Section,
  Stepper,
  Toggle,
  Txt,
} from "../components/ui";
import BackupControls from "../components/BackupControls";
export default function Settings() {
  const { state, dispatch, c, now, notify, previewSound, stopSound, soundActive } = useApp();
  const s = state.settings;
  const r = s.reminders;
  const [busy, setBusy] = useState(false);
  const [showAlertSetup, setShowAlertSetup] = useState(false);
  const [alertStatus, setAlertStatus] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void getAlertStatus()
        .then((message) => { if (active) setAlertStatus(message); })
        .catch(() => { if (active) setAlertStatus("Notification settings could not be read."); });
    };
    refresh();
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") refresh();
    });
    return () => { active = false; subscription.remove(); };
  }, [showAlertSetup, s.sessionAlerts]);
  const [hour, setHour] = useState(String(r.hour).padStart(2, "0"));
  const [minute, setMinute] = useState(String(r.minute).padStart(2, "0"));
  async function toggleAlerts(kind: "session" | "routine") {
    const enabled = kind === "session" ? s.sessionAlerts : r.enabled;
    if (enabled) {
      dispatch({
        type: "settings",
        patch:
          kind === "session"
            ? { sessionAlerts: false }
            : { reminders: { ...r, enabled: false } },
      });
      return;
    }
    if (Platform.OS === "web") {
      notify(
        "Reminders are available in the iOS and Android app. Your browser timer works without them.",
      );
      return;
    }
    setBusy(true);
    try {
      const granted = await (kind === "session" ? requestSessionAlertPermission() : requestAlertPermission());
      if (granted) {
        dispatch({
          type: "settings",
          patch:
            kind === "session"
              ? { sessionAlerts: true, alertSetupDone: true }
              : {
                  reminders: {
                    ...r,
                    enabled: true,
                    days: r.days.length ? r.days : [1, 2, 3, 4, 5],
                  },
                },
        });
      } else
        notify(
          "Notifications are disabled. You can allow them in your device settings.",
        );
    } catch {
      notify("Notifications could not be enabled on this device.");
    } finally {
      setBusy(false);
    }
  }
  const setReminder = (patch: Partial<typeof r>) =>
    dispatch({ type: "settings", patch: { reminders: { ...r, ...patch } } });
  function saveTime() {
    const h = Number(hour),
      m = Number(minute);
    if (
      !/^\d{1,2}$/.test(hour) ||
      !/^\d{1,2}$/.test(minute) ||
      h < 0 ||
      h > 23 ||
      m < 0 ||
      m > 59
    ) {
      notify("Enter a time from 00:00 to 23:59.");
      return;
    }
    setReminder({ hour: h, minute: m });
    setHour(String(h).padStart(2, "0"));
    setMinute(String(m).padStart(2, "0"));
    notify(
      `Routine time saved: ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}.`,
    );
  }
  return (
    <Screen>
      {showAlertSetup && <AlertSetup onDone={() => setShowAlertSetup(false)} />}
      <Txt variant="eyebrow">YOUR OWN KIND OF PRODUCTIVE</Txt>
      <Txt variant="title" style={{ marginTop: 9 }}>
        Your rhythm.
      </Txt>
      <Txt style={{ color: c.muted, marginTop: 7 }}>
        A little more you. A little less noise.
      </Txt>
      <Section title="Set the mood" />
      <Row style={{ flexWrap: "wrap" }}>
        {(["light", "dark", "system"] as const).map((theme) => (
          <Chip
            key={theme}
            title={
              theme === "light"
                ? "Daylight"
                : theme === "dark"
                  ? "After hours"
                  : "System"
            }
            icon={
              theme === "light"
                ? "sun"
                : theme === "dark"
                  ? "moon"
                  : "smartphone"
            }
            selected={s.theme === theme}
            onPress={() => dispatch({ type: "settings", patch: { theme } })}
          />
        ))}
      </Row>
      <Section title="Find your rhythm" />
      <Card style={{ paddingVertical: 5 }}>
        <Stepper
          title="Focus"
          unit="minutes"
          value={s.focus}
          max={120}
          onChange={(focus) => dispatch({ type: "settings", patch: { focus } })}
        />
        <Stepper
          title="Short break"
          unit="minutes"
          value={s.short}
          max={60}
          onChange={(short) => dispatch({ type: "settings", patch: { short } })}
        />
        <Stepper
          title="Long break"
          unit="after four focus sessions"
          value={s.long}
          max={90}
          onChange={(long) => dispatch({ type: "settings", patch: { long } })}
        />
      </Card>
      <Txt variant="small" style={{ marginTop: 12 }}>
        Your current session keeps its duration. Changes apply to the next fresh
        timer.
      </Txt>
      <Section title="The little details" />
      <Toggle
        title="Gentle haptics"
        body="A subtle response to your touch"
        value={s.haptics}
        onChange={() =>
          dispatch({ type: "settings", patch: { haptics: !s.haptics } })
        }
      />
      <Toggle
        title="Completion chime"
        body="Marimba · a clear, 8-second finish to your session"
        value={s.chime}
        onChange={() => {
          if (s.chime) stopSound();
          dispatch({ type: "settings", patch: { chime: !s.chime } });
        }}
      />
      {s.chime && (
        <Button
          title={soundActive ? "Stop sound" : "Listen to the chime"}
          secondary
          icon="volume-2"
          onPress={soundActive ? stopSound : previewSound}
          style={{ marginTop: 12 }}
        />
      )}
      <Toggle
        title="Break suggestions"
        body="Gentle invitations to stretch, sip, and rest"
        value={s.breakPrompts}
        onChange={() =>
          dispatch({
            type: "settings",
            patch: { breakPrompts: !s.breakPrompts },
          })
        }
      />
      <Toggle
        title="Reduce motion"
        body="Keep transitions still. Device preferences are also respected."
        value={s.reducedMotion}
        onChange={() =>
          dispatch({
            type: "settings",
            patch: { reducedMotion: !s.reducedMotion },
          })
        }
      />
      <Section title="Lock screen & notifications" />
      {Platform.OS !== "web" && (
        <Button title="Set up completion alerts" icon="bell" secondary onPress={() => setShowAlertSetup(true)} />
      )}
      {supportsLockScreenTimer && (
        <Toggle
          title="Show timer on lock screen"
          body="Countdown with Pause and Resume on the Lock Screen and expanded Dynamic Island. Stays visible while paused."
          value={s.lockScreenTimer}
          onChange={() => dispatch({ type: "settings", patch: { lockScreenTimer: !s.lockScreenTimer } })}
        />
      )}
      {Platform.OS === "ios" && !supportsLockScreenTimer && (
        <Txt variant="small" style={{ marginTop: 12 }}>
          This installed build does not include Live Activities. Install the latest Still app build to show the timer on the Lock Screen and Dynamic Island. Expo Go cannot show this timer.
        </Txt>
      )}
      {Platform.OS === "ios" && !nativeAlarm && (
        <Txt variant="small" style={{ marginTop: 12 }}>
          Ringing alarms with a Stop button require a Still build with alarm support and iOS 26.1 or later. This build uses a short notification sound instead.
        </Txt>
      )}
      {!!alertStatus && <Txt variant="small" accessibilityLiveRegion="polite" style={{ marginTop: 12 }}>{alertStatus}</Txt>}
      {Platform.OS !== "web" && (
        <Button
          title="Test locked-screen alert"
          secondary
          disabled={busy}
          style={{ marginTop: 12 }}
          onPress={() => {
            setBusy(true);
            void testCompletionAlert()
              .then(() => notify("Lock your screen now. A test alert will arrive in 10 seconds."))
              .catch((error: unknown) => notify(error instanceof Error ? error.message : "The test alert could not be scheduled. Check device settings and try again."))
              .finally(() => setBusy(false));
          }}
        />
      )}
      <Txt variant="small" style={{ marginTop: 12 }}>
        {nativeAlarm
          ? "Allow Alarms in device Settings for ringing completion alerts with Stop. Enable Live Activities for the countdown, then hold the Dynamic Island to reveal Pause and Resume."
          : "Enable notifications, Lock Screen, and Sounds in device settings. Silent mode or Focus may silence notification sounds."}
      </Txt>
      <Toggle
        title="Session alerts"
        body="Know when a session ends, even outside Still"
        value={s.sessionAlerts}
        onChange={() => {
          if (!busy) void toggleAlerts("session");
        }}
      />
      <Toggle
        title="Routine reminders"
        body="Make a little room for focus on chosen days"
        value={r.enabled}
        onChange={() => {
          if (!busy) void toggleAlerts("routine");
        }}
      />
      <Txt style={{ marginTop: 14 }}>
        {r.enabled
          ? `Routine reminders ${r.snoozedUntil && r.snoozedUntil > now ? "snoozed" : "on"} · ${r.days.map((d) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]).join(", ")} at ${String(r.hour).padStart(2, "0")}:${String(r.minute).padStart(2, "0")}`
          : "Routine reminders are off."}
      </Txt>
      <Card style={{ marginTop: 18 }}>
        <Row style={{ gap: 5, flexWrap: "wrap" }}>
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day, i) => (
            <Chip
              key={day}
              title={day}
              selected={r.days.includes(i)}
              onPress={() => {
                if (r.days.length === 1 && r.days.includes(i) && r.enabled) {
                  notify("Choose at least one day, or turn reminders off.");
                  return;
                }
                setReminder({
                  days: r.days.includes(i)
                    ? r.days.filter((d) => d !== i)
                    : [...r.days, i].sort(),
                });
              }}
            />
          ))}
        </Row>
        <Txt variant="small" style={{ marginTop: 16, marginBottom: 8 }}>
          Local time · 24-hour clock
        </Txt>
        <Row>
          <Input
            accessibilityLabel="Reminder hour"
            keyboardType="number-pad"
            maxLength={2}
            value={hour}
            onChangeText={setHour}
            style={{ width: 64, textAlign: "center" }}
          />
          <Txt>:</Txt>
          <Input
            accessibilityLabel="Reminder minute"
            keyboardType="number-pad"
            maxLength={2}
            value={minute}
            onChangeText={setMinute}
            style={{ width: 64, textAlign: "center" }}
          />
          <Button
            title="Save time"
            secondary
            onPress={saveTime}
            style={{ flex: 1, paddingHorizontal: 10 }}
          />
        </Row>
        {r.enabled && (
          <>
            <Button
              title={
                r.snoozedUntil && r.snoozedUntil > now
                  ? "Resume reminders"
                  : "Snooze for today"
              }
              icon={
                r.snoozedUntil && r.snoozedUntil > now ? "bell" : "bell-off"
              }
              secondary
              style={{ marginTop: 16 }}
              onPress={() => {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                tomorrow.setHours(0, 0, 0, 0);
                setReminder({
                  snoozedUntil:
                    r.snoozedUntil && r.snoozedUntil > now
                      ? null
                      : tomorrow.getTime(),
                });
              }}
            />
            {r.snoozedUntil && r.snoozedUntil > now && (
              <Txt variant="small" style={{ marginTop: 10 }}>
                Quiet until tomorrow. Your usual schedule will resume then.
              </Txt>
            )}
          </>
        )}
        <Txt variant="small" style={{ marginTop: 14 }}>
          One reminder on each chosen day. You’re always free to take a day off.
        </Txt>
      </Card>
      {Platform.OS !== "web" && (
        <Button
          title="Device notification settings"
          secondary
          onPress={() => {
            void Linking.openSettings();
          }}
          style={{ marginTop: 12 }}
        />
      )}
      <Card
        style={{ backgroundColor: c.wash, borderColor: c.wash, marginTop: 28 }}
      >
        <Row>
          <Icon name="shield" color={c.primary} />
          <Txt variant="heading">Your space stays yours.</Txt>
        </Row>
        <Txt variant="small" style={{ marginTop: 12 }}>
          Your tasks, thoughts, and reflections are saved on this device. No
          account, ads, or activity tracking. Uninstalling the app removes local
          data.
        </Txt>
      </Card>
      <Section title="Reset settings" />
      <Card>
        <Txt variant="small">
          Restore default timer lengths, daily goal, sound, haptics, break
          suggestions, and reminders. Keep your theme and reduced-motion
          preference, tasks, notes, and history. Any current session keeps its
          duration.
        </Txt>
        <Button
          title="Reset settings to default"
          secondary
          disabled={busy}
          style={{ marginTop: 16 }}
          onPress={() => {
            stopSound();
            dispatch({ type: "resetSettings" });
            setHour(String(defaults.reminders.hour).padStart(2, "0"));
            setMinute(String(defaults.reminders.minute).padStart(2, "0"));
            notify("Settings reset. Your appearance preferences and saved data were kept.");
          }}
        />
      </Card>
      <BackupControls />
      <View style={{ alignItems: "center", marginTop: 25, gap: 7 }}>
        <Icon name="sun" color={c.accent} />
        <Txt variant="small">Made for a calmer kind of productive.</Txt>
        <Txt variant="small">Still · 2.1</Txt>
      </View>
    </Screen>
  );
}
