import React, {
  ComponentProps,
  PropsWithChildren,
  useEffect,
  useState,
} from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  View,
  ViewProps,
  ViewStyle,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useApp } from "../store";
export type IconName = ComponentProps<typeof Feather>["name"];
export function Icon({
  name,
  size = 20,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const { c } = useApp();
  return (
    <Feather
      name={name}
      size={size}
      color={color || c.ink}
      accessible={false}
    />
  );
}
export function Txt({
  variant = "body",
  style,
  ...props
}: TextProps & {
  variant?: "body" | "small" | "eyebrow" | "title" | "heading" | "number";
}) {
  const { c } = useApp();
  return (
    <Text
      {...props}
      style={[
        {
          color: variant === "small" || variant === "eyebrow" ? c.muted : c.ink,
        },
        typo[variant],
        style,
      ]}
    />
  );
}
export function Button({
  title,
  onPress,
  icon,
  secondary = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  secondary?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const { c, tap } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: 52,
          borderRadius: 17,
          paddingVertical: 14,
          paddingHorizontal: 19,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 9,
          backgroundColor: secondary ? c.surface : c.primary,
          borderWidth: 1,
          borderColor: secondary ? c.border : c.primary,
          opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      {icon && (
        <Icon
          name={icon}
          size={18}
          color={secondary ? c.primary : c.onPrimary}
        />
      )}
      <Txt
        style={{
          color: secondary ? c.primary : c.onPrimary,
          fontWeight: "600",
          textAlign: "center",
        }}
      >
        {title}
      </Txt>
    </Pressable>
  );
}
export function IconButton({
  name,
  label,
  onPress,
  selected = false,
  disabled = false,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  const { c, tap } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: selected ? c.wash : "transparent",
        opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}
    >
      <Icon name={name} color={selected ? c.primary : c.muted} />
    </Pressable>
  );
}
export function Chip({
  title,
  selected,
  onPress,
  icon,
}: {
  title: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
}) {
  const { c, tap } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 44,
        borderRadius: 13,
        paddingHorizontal: 15,
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "row",
        gap: 7,
        backgroundColor: selected ? c.primary : c.soft,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {icon && (
        <Icon name={icon} size={15} color={selected ? c.onPrimary : c.muted} />
      )}
      <Txt
        style={{
          fontSize: 12,
          fontWeight: "600",
          color: selected ? c.onPrimary : c.muted,
        }}
      >
        {title}
      </Txt>
    </Pressable>
  );
}
export function Card({ style, ...props }: ViewProps) {
  const { c } = useApp();
  return (
    <View
      {...props}
      style={[
        {
          padding: 20,
          borderRadius: 24,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          boxShadow: c.dark ? "0 4px 16px rgba(0,0,0,0.10)" : "0 4px 16px rgba(32,57,47,0.035)",
        },
        style,
      ]}
    />
  );
}
export function Input(props: TextInputProps) {
  const { c } = useApp();
  return (
    <TextInput
      placeholderTextColor={c.muted}
      {...props}
      style={[
        {
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: 15,
          minHeight: 50,
          padding: 14,
          fontSize: 14,
          color: c.ink,
        },
        props.style,
      ]}
    />
  );
}
export function Row({ style, ...props }: ViewProps) {
  return (
    <View
      {...props}
      style={[{ flexDirection: "row", alignItems: "center", gap: 10 }, style]}
    />
  );
}
export function Section({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <Row
      style={{
        justifyContent: "space-between",
        marginTop: 24,
        marginBottom: 13,
      }}
    >
      <Txt variant="heading">{title}</Txt>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Txt variant="small">{action}</Txt>
        </Pressable>
      )}
    </Row>
  );
}
export function Empty({
  icon,
  title,
  body,
}: {
  icon: IconName;
  title: string;
  body: string;
}) {
  const { c } = useApp();
  return (
    <View style={{ alignItems: "center", paddingVertical: 30, gap: 10 }}>
      <View
        style={{
          width: 58,
          height: 58,
          borderRadius: 22,
          backgroundColor: c.wash,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={25} color={c.primary} />
      </View>
      <Txt variant="heading" style={{ textAlign: "center" }}>
        {title}
      </Txt>
      <Txt variant="small" style={{ textAlign: "center", maxWidth: 260 }}>
        {body}
      </Txt>
    </View>
  );
}
export function Screen({ children }: PropsWithChildren) {
  const { reducedMotion } = useApp();
  const [opacity] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: reducedMotion ? 0 : 250,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [opacity, reducedMotion]);
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 18,
          paddingBottom: 32,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ opacity }}>{children}</Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function Toggle({
  title,
  body,
  value,
  onChange,
}: {
  title: string;
  body?: string;
  value: boolean;
  onChange: () => void;
}) {
  const { c, tap } = useApp();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityState={{ checked: value }}
      onPress={() => {
        tap();
        onChange();
      }}
      style={{
        flexDirection: "row",
        gap: 18,
        alignItems: "center",
        paddingVertical: 17,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
      }}
    >
      <View style={{ flex: 1 }}>
        <Txt style={{ fontWeight: "500" }}>{title}</Txt>
        {body && (
          <Txt variant="small" style={{ marginTop: 4 }}>
            {body}
          </Txt>
        )}
      </View>
      <View
        style={{
          width: 48,
          height: 28,
          padding: 4,
          borderRadius: 20,
          backgroundColor: value ? c.primary : c.border,
        }}
      >
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: value ? c.onPrimary : c.surface,
            alignSelf: value ? "flex-end" : "flex-start",
          }}
        />
      </View>
    </Pressable>
  );
}
export function Stepper({
  title,
  value,
  min = 1,
  max = 90,
  onChange,
  unit,
}: {
  title: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  unit?: string;
}) {
  const { c } = useApp();
  return (
    <Row
      style={{
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
      }}
    >
      <View style={{ flex: 1 }}>
        <Txt>{title}</Txt>
        {unit && <Txt variant="small">{unit}</Txt>}
      </View>
      <IconButton
        name="minus"
        label={`Decrease ${title}`}
        disabled={value <= min}
        onPress={() => onChange(value - 1)}
      />
      <Txt
        style={{
          width: 26,
          textAlign: "center",
          fontVariant: ["tabular-nums"],
        }}
      >
        {value}
      </Txt>
      <IconButton
        name="plus"
        label={`Increase ${title}`}
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
      />
    </Row>
  );
}
export const typo = StyleSheet.create({
  body: { fontSize: 15, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 20 },
  eyebrow: {
    fontSize: 10,
    lineHeight: 17,
    letterSpacing: 2,
    fontWeight: "600",
  },
  title: {
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontSize: 36,
    lineHeight: 43,
    letterSpacing: -1.4,
  },
  heading: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600",
    letterSpacing: -0.3,
  },
  number: {
    fontSize: 34,
    lineHeight: 42,
    fontWeight: "400",
    letterSpacing: -1.4,
    fontVariant: ["tabular-nums"],
  },
});
