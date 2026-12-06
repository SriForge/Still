import React from "react";
import { Slot, router, usePathname } from "expo-router";
import { Pressable, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { AppProvider, useApp } from "../store";
import { secondsLeft } from "../model";
import { Icon, IconName, Row, Txt } from "../components/ui";
import Onboarding from "../components/Onboarding";
import { VoiceNotesProvider } from "../components/VoiceNotes";
import Completion from "../components/Completion";
const tabs: {
  path: "/" | "/tasks" | "/progress" | "/settings";
  title: string;
  icon: IconName;
}[] = [
  { path: "/", title: "Focus", icon: "circle" },
  { path: "/tasks", title: "Plan", icon: "check-square" },
  { path: "/progress", title: "Reflect", icon: "bar-chart-2" },
  { path: "/settings", title: "Settings", icon: "sliders" },
];
function Shell() {
  const { c, now, ready, state, notice, notify, immersive, tap } = useApp();
  const path = usePathname();
  const quiet = path === "/" && immersive;
  const remaining = secondsLeft(state.timer, now);
  const showSession = path !== "/" && state.timer.id !== null;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={c.dark ? "light" : "dark"} />
      <View
        style={{ flex: 1, width: "100%", maxWidth: 480, alignSelf: "center" }}
      >
        <Row
          style={{
            paddingHorizontal: 24,
            paddingTop: 15,
            paddingBottom: 12,
            justifyContent: "space-between",
          }}
        >
          <Row style={{ gap: 8 }}>
            <View
              style={{
                width: 32,
                height: 32,
                borderRadius: 12,
                backgroundColor: c.primary,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <Icon name="sun" size={19} color={c.onPrimary} />
            </View>
            <Txt
              style={{
                fontSize: 28,
                fontWeight: "700",
                letterSpacing: -1.7,
                lineHeight: 34,
              }}
            >
              still<Txt style={{ color: c.accent, fontSize: 28 }}>.</Txt>
            </Txt>
          </Row>
          <Txt variant="small">
            {quiet
              ? "A moment, just for you."
              : new Date(now).toLocaleDateString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
          </Txt>
        </Row>
        {notice !== "" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            onPress={() => notify("")}
            style={{
              marginHorizontal: 24,
              padding: 14,
              backgroundColor: c.wash,
              borderRadius: 14,
              marginBottom: 10,
            }}
          >
            <Row>
              <Txt variant="small" style={{ flex: 1, color: c.primary }}>
                {notice}
              </Txt>
              <Icon name="x" size={16} />
            </Row>
          </Pressable>
        )}
        {!ready ? (
          <View
            style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
          >
            <Txt>A little stillness…</Txt>
          </View>
        ) : !state.onboarded ? (
          <Onboarding />
        ) : (
          <>
            <View style={{ flex: 1 }}>
              <Slot />
            </View>
            {showSession && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Return to your timer"
                onPress={() => router.navigate("/")}
                style={{ marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 18, backgroundColor: c.primary }}
              >
                <Row>
                  <Icon name={state.timer.endAt ? "clock" : "pause"} color={c.onPrimary} size={18} />
                  <Txt style={{ flex: 1, color: c.onPrimary, fontSize: 13, fontWeight: "600" }}>
                    {state.timer.mode === "focus" ? "Focus" : state.timer.mode === "short" ? "Short break" : "Long break"}
                    {state.timer.endAt ? " in progress" : " paused"}
                  </Txt>
                  <Txt style={{ color: c.onPrimary, fontVariant: ["tabular-nums"], fontWeight: "600" }}>
                    {String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}
                  </Txt>
                  <Icon name="arrow-right" color={c.onPrimary} size={16} />
                </Row>
              </Pressable>
            )}
            {!quiet && (
              <View
                style={{
                  flexDirection: "row",
                  borderWidth: 1,
                  borderColor: c.border,
                  backgroundColor: c.surface,
                  borderRadius: 24,
                  marginHorizontal: 16,
                  marginBottom: 8,
                  paddingHorizontal: 4,
                  paddingTop: 5,
                  paddingBottom: 5,
                  boxShadow: c.dark ? "0 6px 24px rgba(0,0,0,0.18)" : "0 6px 24px rgba(32,57,47,0.06)",
                }}
              >
                {tabs.map((tab) => {
                  const selected = path === tab.path;
                  return (
                    <Pressable
                      key={tab.path}
                      accessibilityRole="tab"
                      accessibilityLabel={tab.title}
                      accessibilityState={{ selected }}
                      onPress={() => {
                        tap();
                        router.navigate(tab.path);
                      }}
                      style={{
                        flex: 1,
                        alignItems: "center",
                        paddingVertical: 7,
                        gap: 5,
                        minHeight: 54,
                      }}
                    >
                      <View
                        style={{
                          width: 48,
                          alignItems: "center",
                          paddingVertical: 3,
                          borderRadius: 12,
                          backgroundColor: selected ? c.wash : "transparent",
                        }}
                      >
                        <Icon
                          name={tab.icon}
                          size={20}
                          color={selected ? c.primary : c.muted}
                        />
                      </View>
                      <Txt
                        style={{
                          fontSize: 11,
                          lineHeight: 16,
                          fontWeight: selected ? "700" : "400",
                          color: selected ? c.primary : c.muted,
                        }}
                      >
                        {tab.title}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <Completion />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
export default function Layout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <VoiceNotesProvider>
          <Shell />
        </VoiceNotesProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}
