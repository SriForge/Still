import React from "react";
import { Modal, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "../store";
import { Button, Icon, IconButton, Row, Txt } from "./ui";

export default function Completion() {
  const {
    state,
    dispatch,
    breakCompletion,
    dismissBreakCompletion,
    c,
    soundActive,
    stopSound,
  } = useApp();
  const session = state.sessions.find((s) => s.id === state.completionId);
  if (!breakCompletion && !session) return null;

  const isBreak = breakCompletion !== null;
  const title = isBreak
    ? `${breakCompletion === "short" ? "Short" : "Long"} break complete.`
    : "Focus session complete.";
  const close = () => {
    if (isBreak) {
      dismissBreakCompletion();
    } else {
      stopSound();
      dispatch({ type: "dismissCompletion" });
    }
  };

  return (
    <Modal transparent animationType="none" visible onRequestClose={close}>
      <View
        style={{
          flex: 1,
          backgroundColor: "#00000066",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <SafeAreaView
          style={{
            width: "100%",
            maxWidth: 440,
            maxHeight: "92%",
            alignSelf: "center",
            backgroundColor: c.bg,
            borderRadius: 28,
          }}
        >
          <ScrollView contentContainerStyle={{ padding: 24 }}>
            <Row style={{ justifyContent: "space-between" }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.wash, alignItems: "center", justifyContent: "center" }}>
                <Icon name="check" size={24} color={c.primary} />
              </View>
              <IconButton
                name="x"
                label={isBreak ? "Close break completion" : "Close focus completion"}
                onPress={close}
              />
            </Row>
            <Txt variant="title" style={{ marginTop: 20 }}>
              {title}
            </Txt>
            <Txt style={{ marginTop: 12, color: c.muted }}>
              {isBreak
                ? "Start your next focus session whenever you’re ready."
                : "Take a breath. Your break is ready whenever you are."}
            </Txt>
            {soundActive && (
              <Button
                title="Stop sound"
                icon="volume-x"
                secondary
                onPress={stopSound}
                style={{ marginTop: 20 }}
              />
            )}
            <Button title="Done" onPress={close} style={{ marginTop: 12 }} />
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
