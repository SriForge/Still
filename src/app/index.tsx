import React, { useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
  Pressable,
  useWindowDimensions,
  View,
} from "react-native";
import { router } from "expo-router";
import Svg, { Circle } from "react-native-svg";
import { dayKey, Mode, secondsLeft } from "../model";
import { useApp } from "../store";
import {
  Button,
  Card,
  Chip,
  Icon,
  IconButton,
  Input,
  Row,
  Screen,
  Txt,
} from "../components/ui";
import { SafeAreaView } from "react-native-safe-area-context";
import VoiceNotes, { useVoiceCapture } from "../components/VoiceNotes";
import AlertSetup from "../components/AlertSetup";
const labels: Record<Mode, string> = {
  focus: "Focus",
  short: "Short break",
  long: "Long break",
};
const breakIdeas = [
  {
    icon: "activity" as const,
    title: "Unfold a little.",
    body: "Relax your shoulders. Stand up and stretch in a way that feels comfortable.",
  },
  {
    icon: "droplet" as const,
    title: "A small sip. A fresh start.",
    body: "Get some water and enjoy a few quiet moments away from your screen.",
  },
  {
    icon: "eye" as const,
    title: "Give your eyes a moment.",
    body: "Look away from the screen. Let your gaze settle on something in the distance.",
  },
];
export default function Focus() {
  const {
    state,
    dispatch,
    now,
    c,
    immersive,
    setImmersive,
    welcomeBack,
    stopSound,
    soundActive,
    notify,
  } = useApp();
  const [capture, setCapture] = useState(true);
  const [captureOpen, setCaptureOpen] = useState(false);
  const voiceCapture = useVoiceCapture();
  async function closeCapture() {
    await voiceCapture.stop();
    setCaptureOpen(false);
  }
  const [confirmStop, setConfirmStop] = useState(false);
  const [showAlertSetup, setShowAlertSetup] = useState(false);
  const thought = state.noteDraft;
  const setThought = (text: string) => dispatch({ type: "noteDraft", text });
  const { width, height, fontScale } = useWindowDimensions();
  const compact = height < 780;
  const timer = state.timer;
  const remaining = secondsLeft(timer, now);
  const running = timer.endAt !== null;
  const isFocus = timer.mode === "focus";
  const today = state.sessions.filter((s) => dayKey(s.endedAt) === dayKey(now));
  const minutes = today.reduce((n, s) => n + s.minutes, 0);
  const goal = state.plans[dayKey(now)]?.goal || state.settings.goal;
  const activeTask = state.tasks.find(
    (t) => t.id === state.activeTaskId && !t.done,
  );
  const taskTitle = timer.id
    ? timer.taskId ? timer.taskTitle : undefined
    : activeTask?.title;
  const size = Math.min(
      immersive ? 282 : 256,
      width - 96,
      immersive ? 282 : Math.max(200, height - 459),
    ),
    radius = size / 2 - 13,
    circumference = 2 * Math.PI * radius;
  const breakIdea = breakIdeas[state.cycle % breakIdeas.length];
  function toggle() {
    if (!running && !state.settings.alertSetupDone && !state.settings.sessionAlerts && Platform.OS !== "web") {
      setShowAlertSetup(true);
      return;
    }
    dispatch({ type: running ? "pauseTimer" : "startTimer", now: Date.now() });
    if (!running) setImmersive(true);
  }
  function selectMode(mode: Mode) {
    if (running) {
      notify("Pause this session before changing the timer.");
      return;
    }
    if (timer.id) {
      notify("Stop this session first to change its mode.");
      return;
    }
    dispatch({ type: "mode", mode });
  }
  function saveThought() {
    if (!thought.trim()) return;
    dispatch({ type: "addDistraction", text: thought, now: Date.now() });
    setThought("");
    setCapture(false);
    if (!voiceCapture.busy) setCaptureOpen(false);
    notify("Thought saved to your inbox. Back to this moment.");
  }
  return (
    <Screen>
      {showAlertSetup && <AlertSetup onDone={() => {
        setShowAlertSetup(false);
        dispatch({ type: "startTimer", now: Date.now() });
        setImmersive(true);
      }} />}
      <Row
        style={{
          justifyContent: "space-between",
          marginBottom: compact ? 0 : 12,
        }}
      >
        <Txt variant="eyebrow">
          {immersive
            ? "YOUR QUIET SPACE"
            : welcomeBack
              ? "WELCOME BACK, AT YOUR PACE"
              : "MAKE ROOM FOR WHAT MATTERS"}
        </Txt>
        <IconButton
          name={immersive ? "minimize-2" : "maximize-2"}
          label={immersive ? "Exit immersive focus" : "Enter immersive focus"}
          onPress={() => setImmersive(!immersive)}
        />
      </Row>
      {!immersive && (
        <>
          <Txt variant="title">One thing at a time.</Txt>
          {!compact && (
            <Txt style={{ color: c.muted, marginTop: 7 }}>
              A clear intention. A little space to begin.
            </Txt>
          )}
          <View
            style={{
              marginTop: compact ? 12 : 20,
              marginBottom: compact ? 14 : 22,
              backgroundColor: c.wash,
              paddingHorizontal: 16,
              paddingVertical: 12,
              borderRadius: 18,
            }}
          >
            <Row>
              <Icon name={today.length >= goal ? "check-circle" : "sun"} size={17} color={c.primary} />
              <Txt variant="small" style={{ flex: 1, color: c.primary, fontWeight: "600" }}>
                {minutes} min of focus today
              </Txt>
              <Txt variant="small" style={{ color: c.primary }}>
                {today.length} / {goal}
              </Txt>
            </Row>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel="Daily focus sessions"
              accessibilityValue={{ min: 0, max: goal, now: Math.min(today.length, goal), text: `${today.length} of ${goal} sessions completed` }}
              style={{ height: 3, backgroundColor: c.border, borderRadius: 2, marginTop: 10, overflow: "hidden" }}
            >
              <View style={{ height: 3, width: `${Math.min(100, today.length / goal * 100)}%`, backgroundColor: c.primary }} />
            </View>
          </View>
        </>
      )}
      {!immersive && (
        <Row
          style={{
            backgroundColor: c.soft,
            padding: 4,
            borderRadius: 17,
            gap: 3,
          }}
        >
          {(Object.keys(labels) as Mode[]).map((mode) => (
            <Pressable
              accessibilityRole="tab"
              accessibilityLabel={labels[mode]}
              accessibilityState={{ selected: timer.mode === mode }}
              key={mode}
              onPress={() => selectMode(mode)}
              style={{
                flex: 1,
                minHeight: 44,
                paddingVertical: 10,
                paddingHorizontal: 3,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 13,
                backgroundColor:
                  timer.mode === mode ? c.surface : "transparent",
              }}
            >
              <Txt
                style={{
                  fontSize: 11,
                  fontWeight: "600",
                  textAlign: "center",
                  color: timer.mode === mode ? c.primary : c.muted,
                }}
              >
                {labels[mode]}
              </Txt>
            </Pressable>
          ))}
        </Row>
      )}
      {immersive && (
        <View style={{ alignItems: "center", marginTop: 12 }}>
          <Txt variant="heading" style={{ textAlign: "center" }}>
            {isFocus
              ? taskTitle || (timer.id ? "Focus session" : "Make room for what matters.")
              : labels[timer.mode]}
          </Txt>
          <Txt variant="small" style={{ marginTop: 8 }}>
            {running
              ? "Nothing else needs you right now."
              : "Take your time. Start when you’re ready."}
          </Txt>
        </View>
      )}
      <View
        style={{
          width: size,
          height: size,
          alignSelf: "center",
          marginTop: compact ? 16 : 24,
          marginBottom: compact ? 12 : 20,
        }}
      >
        <Svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          accessible={false}
        >
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={c.border}
            strokeWidth={5}
            fill={c.surface}
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={c.primary}
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - remaining / timer.duration)}
            rotation={-90}
            origin={`${size / 2},${size / 2}`}
          />
        </Svg>
        <View
          style={{
            position: "absolute",
            inset: 0,
            alignItems: "center",
            justifyContent: "center",
            padding: 22,
          }}
        >
          <Txt variant="eyebrow" style={{ fontSize: 9, letterSpacing: 1.8 }}>
            {running ? (isFocus ? "IN FOCUS" : "RECHARGING") : timer.id ? "PAUSED" : isFocus ? "TIME TO FOCUS" : "TIME TO RECHARGE"}
          </Txt>
          <Txt
            accessibilityRole="timer"
            accessibilityLabel={`${Math.floor(remaining / 60)} minutes ${remaining % 60} seconds remaining`}
            style={{
              fontSize: fontScale > 1.3 ? 42 : 64,
              lineHeight: fontScale > 1.3 ? 57 : 78,
              fontWeight: "400",
              fontVariant: ["tabular-nums"],
              letterSpacing: -3,
              marginVertical: 7,
            }}
          >
            {String(Math.floor(remaining / 60)).padStart(2, "0")}
            <Txt
              style={{
                fontSize: fontScale > 1.3 ? 42 : 64,
                color: c.faint,
                lineHeight: 78,
              }}
            >
              :
            </Txt>
            {String(remaining % 60).padStart(2, "0")}
          </Txt>
          <Row style={{ gap: 6, marginBottom: 8 }}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: i < state.cycle % 4 ? c.primary : c.border,
                }}
              />
            ))}
          </Row>
          <Txt variant="small">
            {isFocus
              ? `Session ${(state.cycle % 4) + 1} of 4`
              : "Rest is part of the work."}
          </Txt>
        </View>
      </View>
      <Row>
        <Button
          style={{ flex: 1 }}
          title={running ? "Pause" : timer.id ? "Resume" : isFocus ? "Start focus" : "Start break"}
          icon={running ? "pause" : "play"}
          onPress={toggle}
        />
        <Button
          title={confirmStop ? "Confirm stop" : "Stop"}
          icon="square"
          secondary
          onPress={() => {
            if (timer.id && !confirmStop) {
              setConfirmStop(true);
              return;
            }
            setConfirmStop(false);
            dispatch({ type: "stopTimer" });
            setImmersive(false);
          }}
        />
      </Row>
      <Row style={{ marginTop: 12 }}>
        <Button
          secondary
          title="Capture a note"
          icon="mic"
          style={{ flex: 1 }}
          onPress={() => {
            setCapture(true);
            setCaptureOpen(true);
          }}
        />
      </Row>
      <Modal
        visible={captureOpen}
        transparent
        animationType="none"
        onRequestClose={() => {
          void closeCapture();
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#00000066",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <SafeAreaView
            style={{
              maxHeight: "95%",
              width: "100%",
              maxWidth: 480,
              alignSelf: "center",
              backgroundColor: c.bg,
              borderRadius: 24,
            }}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: 8 }}
            >
              <Card style={{ borderColor: c.primary, borderWidth: 2 }}>
                <Button
                  secondary
                  title="Back to timer"
                  icon="x"
                  onPress={() => {
                    void closeCapture();
                  }}
                />
                <Row>
                  <Icon name="edit-3" size={24} color={c.primary} />
                  <Txt variant="heading">Your notes</Txt>
                </Row>
                <Txt style={{ marginTop: 8, color: c.ink }}>
                  Capture a thought without stopping your timer.
                </Txt>
                <Button
                  secondary
                  title={capture ? "Hide text editor" : "Write a note"}
                  icon="edit-3"
                  style={{ marginTop: 14 }}
                  onPress={() => setCapture(!capture)}
                />
                {capture && (
                  <>
                    <Input
                      accessibilityLabel="Focus note"
                      placeholder="What’s on your mind?"
                      value={thought}
                      onChangeText={setThought}
                      multiline
                      maxLength={500}
                      textAlignVertical="top"
                      style={{
                        marginTop: 14,
                        minHeight: 150,
                        fontSize: 18,
                        lineHeight: 27,
                        borderColor: c.primary,
                        color: c.ink,
                      }}
                    />
                    <Txt variant="small" style={{ marginTop: 6 }}>
                      {thought.length}/500 · draft saved on this device. Saved
                      notes appear in Plan → Notes inbox
                    </Txt>
                    <Button
                      title="Save note"
                      icon="check"
                      disabled={!thought.trim()}
                      style={{ marginTop: 12 }}
                      onPress={saveThought}
                    />
                  </>
                )}
                <VoiceNotes />
              </Card>
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
      {soundActive && (
              <Button title="Stop sound" icon="volume-x" secondary onPress={stopSound} style={{ marginTop: 12 }} />
            )}
            
      {confirmStop && (
        <Button
          secondary
          title="Keep this session"
          onPress={() => setConfirmStop(false)}
          style={{ marginTop: 10 }}
        />
      )}
      {running && (
        <Txt style={{ textAlign: "center", marginTop: 12 }}>
          Ends around{" "}
          {new Date(timer.endAt!).toLocaleTimeString(undefined, {
            hour: "numeric",
            minute: "2-digit",
          })}
        </Txt>
      )}
      {!immersive && isFocus && !timer.id && (
        <Row style={{ justifyContent: "center", marginTop: 14 }}>
          {[10, 25, 50].map((n) => (
            <Chip
              key={n}
              title={`${n} min`}
              selected={timer.duration === n * 60}
              onPress={() => dispatch({ type: "preset", minutes: n })}
            />
          ))}
        </Row>
      )}
      {!isFocus && state.settings.breakPrompts && (
        <Card
          style={{
            marginTop: 22,
            backgroundColor: c.wash,
            borderColor: c.wash,
          }}
        >
          <Row>
            <Icon name={breakIdea.icon} color={c.primary} />
            <Txt variant="heading">{breakIdea.title}</Txt>
          </Row>
          <Txt variant="small" style={{ marginTop: 9 }}>
            {breakIdea.body}
          </Txt>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              dispatch({ type: "settings", patch: { breakPrompts: false } })
            }
            style={{ paddingTop: 10, minHeight: 44, justifyContent: "center" }}
          >
            <Txt variant="small">Hide break prompts</Txt>
          </Pressable>
        </Card>
      )}
      {!immersive && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose your focus task"
            onPress={() => router.navigate("/tasks")}
            style={{ marginTop: 21 }}
          >
            <Card
              style={{
                backgroundColor: c.soft,
                borderColor: c.soft,
                padding: 17,
              }}
            >
              <Row>
                <View
                  style={{
                    padding: 10,
                    borderRadius: 13,
                    backgroundColor: c.wash,
                  }}
                >
                  <Icon name="feather" color={c.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="eyebrow" style={{ fontSize: 9 }}>
                    YOUR INTENTION
                  </Txt>
                  <Txt style={{ fontWeight: "500", marginTop: 3 }}>
                    {taskTitle || "What will you make space for?"}
                  </Txt>
                </View>
                <Icon name="arrow-up-right" size={18} color={c.muted} />
              </Row>
            </Card>
          </Pressable>
          <Row style={{ justifyContent: "space-between", marginTop: 24 }}>
            <Txt variant="small">Small steps. Meaningful progress.</Txt>
            <Icon name="sunrise" size={18} color={c.accent} />
          </Row>
        </>
      )}
    </Screen>
  );
}
