import React, { useState } from "react";
import { Linking, Modal, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "../store";
import { requestSessionAlertPermission } from "../services";
import { nativeAlarm } from "../nativeAlarm";
import { supportsLockScreenTimer } from "../lockScreenTimer";
import { Button, Icon, Row, Toggle, Txt } from "./ui";

export default function AlertSetup({ onDone }: { onDone: () => void }) {
  const { c, dispatch, state } = useApp();
  const [lockScreen, setLockScreen] = useState(state.settings.lockScreenTimer);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function finish(enabled: boolean) {
    dispatch({
      type: "settings",
      patch: {
        alertSetupDone: true,
        sessionAlerts: enabled,
        lockScreenTimer: supportsLockScreenTimer && lockScreen,
        ...(enabled ? { chime: true } : {}),
      },
    });
    onDone();
  }
  async function enable() {
    if (busy) return;
    setBusy(true);
    try {
      if (await requestSessionAlertPermission()) finish(true);
      else setError("Alerts are not allowed. Enable Alarms or notification Sounds for Still in device settings, or continue without alerts.");
    } catch {
      setError("We couldn’t enable alerts. Try again or continue without alerts.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal transparent visible animationType="none" onRequestClose={() => { if (!busy) finish(false); }}>
      <View style={{ flex: 1, justifyContent: "center", padding: 20, backgroundColor: "#00000066" }}>
        <SafeAreaView style={{ backgroundColor: c.bg, borderRadius: 28, width: "100%", maxWidth: 440, maxHeight: "92%", alignSelf: "center" }}>
          <ScrollView contentContainerStyle={{ padding: 24 }}>
            <Row><Icon name="bell" color={c.primary} /><Txt variant="heading">Stay in the moment.</Txt></Row>
            <Txt variant="title" style={{ marginTop: 20 }}>Know when it’s time.</Txt>
            <Txt style={{ marginTop: 12 }}>
              Allow completion notifications and sound for focus sessions and breaks, even with your screen locked.
            </Txt>
            {supportsLockScreenTimer ? (
              <Toggle title="Show timer on lock screen" body="Countdown with Pause and Resume on the Lock Screen and expanded Dynamic Island." value={lockScreen} onChange={() => { if (!busy) setLockScreen(!lockScreen); }} />
            ) : (
              <Txt variant="small" style={{ marginTop: 16 }}>
                {Platform.OS === "ios"
                  ? "A live lock-screen countdown is available in the updated Still app build."
                  : "Completion alerts can appear on your lock screen when allowed in device settings."}
              </Txt>
            )}
            <Txt variant="small" style={{ marginTop: 12 }}>{nativeAlarm ? "Completion alarms can sound through silent mode and Focus. Stop them directly on the lock screen." : Platform.OS === "ios" ? "This build uses ordinary notifications. Ringing alarms with a Stop button require the latest Still build and iOS 26.1 or later; they are unavailable in Expo Go." : "Allow notification sounds to hear completion alerts while Still is in the background."}</Txt>
            {!!error && <Txt accessibilityLiveRegion="polite" style={{ marginTop: 16, color: c.danger }}>{error}</Txt>}
            <Button title={busy ? "Enabling…" : "Enable completion alerts"} icon="bell" disabled={busy} onPress={() => { void enable(); }} style={{ marginTop: 24 }} />
            {!!error && <Button title="Open device settings" secondary disabled={busy} onPress={() => { void Linking.openSettings().catch(() => setError("Open your device Settings and select Still → Notifications.")); }} style={{ marginTop: 10 }} />}
            <Button title="Continue without alerts" secondary disabled={busy} onPress={() => finish(false)} style={{ marginTop: 10 }} />
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
