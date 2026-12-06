import { Button, HStack, Image, Overlay, ProgressView, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  accessibilityHidden,
  accessibilityLabel,
  activityBackgroundTint,
  contentTransition,
  buttonStyle,
  font,
  fixedSize,
  hidden,
  foregroundStyle,
  frame,
  labelsHidden,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  progressViewStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity, type LiveActivityEnvironment } from "expo-widgets";

type TimerProps = { label: string; startAt: number; endAt: number; paused: boolean; remaining: number; duration: number; sessionId: string };

const TimerActivity = (props: TimerProps, environment: LiveActivityEnvironment) => {
  "widget";
  // Date-driven progress continues while the app is suspended; no polling or looping animation.
  const interval = { lower: new Date(props.startAt), upper: new Date(props.endAt) };
  const isFocus = props.label === "Focus";
  const accent = isFocus ? "#C5D9B5" : "#DCC09A";
  const ink = "#F1F1E7";
  const muted = "#B4C2B5";
  const complete = !props.paused && environment.isStale;
  const pausedTime = `${Math.floor(props.remaining / 60)}:${String(props.remaining % 60).padStart(2, "0")}`;
  const symbol = props.paused ? "pause.fill" : complete
    ? "checkmark"
    : isFocus ? "leaf.fill" : props.label === "Short break" ? "cup.and.saucer.fill" : "moon.fill";
  const ring = (size: number, iconSize: number) => (
    <ZStack modifiers={[frame({ width: size, height: size }), accessibilityHidden()]}>
      <ProgressView
        timerInterval={props.paused ? undefined : interval}
        value={props.paused ? props.remaining / props.duration : undefined}
        countsDown
        // Hide the built-in time label; the symbol sits in the ring and the time has its own column.
        modifiers={[progressViewStyle("circular"), labelsHidden(), foregroundStyle("clear"), tint(accent), frame({ width: size, height: size })]}
      />
      <Image systemName={symbol} size={iconSize} color={accent} />
    </ZStack>
  );
  // Widget layouts are archived: reserve the widest time before the countdown starts.
  const timerPlaceholder = props.duration >= 3600 ? "0:00:00" : props.duration >= 600 ? "00:00" : "0:00";
  const countdown = (size: number, alignment: "leading" | "trailing" = "leading", color = ink) => (
    <Overlay
      alignment={alignment}
      modifiers={[
        font({ size, weight: "medium", design: "rounded" }),
        monospacedDigit(),
        foregroundStyle(color),
        fixedSize({ horizontal: true, vertical: false }),
      ]}
    >
      <Text modifiers={[hidden(), accessibilityHidden()]}>{timerPlaceholder}</Text>
      <Overlay.Content>
        {props.paused ? (
          <Text modifiers={[multilineTextAlignment(alignment)]}>{pausedTime}</Text>
        ) : (
          <Text
            timerInterval={interval}
            countsDown
            modifiers={[
              multilineTextAlignment(alignment),
              contentTransition("numericText", { countsDown: true }),
              lineLimit(1),
              minimumScaleFactor(0.8),
            ]}
          />
        )}
      </Overlay.Content>
    </Overlay>
  );
  const control = () => complete ? null : (
    <Button
      label={props.paused ? "Resume" : "Pause"}
      systemImage={props.paused ? "play.fill" : "pause.fill"}
      target={`${props.paused ? "resume" : "pause"}:${props.sessionId}`}
      modifiers={[buttonStyle("bordered"), tint(accent), accessibilityLabel(props.paused ? "Resume timer" : "Pause timer"), frame({ minHeight: 44 })]}
    />
  );
  return {
    banner: (
      <VStack alignment="leading" spacing={10} modifiers={[padding({ all: 18 }), activityBackgroundTint("#111E19")]}>
        <HStack spacing={16}>
          {ring(48, 17)}
          <VStack alignment="leading" spacing={5}>
            <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(accent)]}>STILL · {props.label}</Text>
            {countdown(32)}
          </VStack>
          <Spacer minLength={0} />
        </HStack>
        <HStack spacing={8}>
          <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1), minimumScaleFactor(0.8)]}>
            {props.paused ? "Paused. Take your time." : complete ? "Complete. Take a moment." : isFocus ? "One thing at a time." : "A little room to recharge."}
          </Text>
          <Spacer minLength={0} />
          {control()}
        </HStack>
      </VStack>
    ),
    compactLeading: ring(22, 8),
    compactTrailing: countdown(15, "trailing", accent),
    minimal: (
      <ZStack modifiers={[accessibilityLabel(`Still ${props.label} timer`)]}>
        {ring(20, 7)}
      </ZStack>
    ),
    expandedLeading: (
      <HStack spacing={10} modifiers={[padding({ top: 8, leading: 4 })]}>
        {ring(38, 13)}
        <VStack alignment="leading" spacing={3}>
          <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle(accent)]}>STILL</Text>
          <Text modifiers={[font({ size: 14, weight: "medium" }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.8)]}>{props.label}</Text>
        </VStack>
      </HStack>
    ),
    expandedTrailing: (
      <VStack alignment="trailing" spacing={2} modifiers={[padding({ top: 8, trailing: 4 })]}>
        {countdown(30, "trailing")}
        <Text modifiers={[font({ size: 10 }), foregroundStyle(muted)]}>
          {props.paused ? "PAUSED" : complete ? "COMPLETE" : "REMAINING"}
        </Text>
      </VStack>
    ),
    expandedBottom: (
      <HStack modifiers={[padding({ top: 12, bottom: 4, leading: 4, trailing: 4 })]}>
        <Text modifiers={[font({ size: 12 }), foregroundStyle(muted)]}>
          {complete ? "A little progress, made." : isFocus ? "One thing at a time." : "A little room to recharge."}
        </Text>
        <Spacer minLength={8} />
        {control()}
      </HStack>
    ),
  };
};

export default createLiveActivity("StillTimer", TimerActivity);
