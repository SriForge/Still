import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { summarizeSessions } from "../dashboard";
import { dayKey } from "../model";
import { useApp } from "../store";
import { Card, Chip, Icon, Row, Section, Txt } from "./ui";

const duration = (minutes: number) =>
  minutes >= 60
    ? `${Math.floor(minutes / 60)}h ${Math.round(minutes % 60)}m`
    : `${Math.round(minutes * 10) / 10}m`;
const dateLabel = (date: number) =>
  new Date(date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

export default function FocusDashboard() {
  const { state, now, c } = useApp();
  const [days, setDays] = useState<7 | 30>(7);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const today = dayKey(now);
  const report = useMemo(
    () => summarizeSessions(state.sessions, now, days),
    [state.sessions, now, days],
  );
  const selected =
    report.daily.find((day) => day.key === selectedKey) ??
    report.daily[report.daily.length - 1];
  const maximum = Math.max(1, ...report.daily.map((day) => day.minutes));
  const difference = report.minutes - report.previousMinutes;
  const comparison =
    report.previousMinutes > 0
      ? `${duration(Math.abs(difference))} ${difference >= 0 ? "more" : "less"} than the previous ${days} days`
      : report.minutes > 0
        ? "Your focus story is taking shape."
        : "Make room for your first focused moment.";
  return (
    <View>
      <Row
        style={{
          marginBottom: 18,
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        <Txt variant="eyebrow">YOUR FOCUS, AT A GLANCE</Txt>
        <Row>
          {([7, 30] as const).map((range) => (
            <Chip
              key={range}
              title={`${range} days`}
              selected={days === range}
              onPress={() => {
                setDays(range);
                setSelectedKey(null);
              }}
            />
          ))}
        </Row>
      </Row>
      <Card
        style={{
          backgroundColor: c.primary,
          borderColor: c.primary,
          padding: 24,
        }}
      >
        <Row style={{ justifyContent: "space-between" }}>
          <Txt variant="eyebrow" style={{ color: c.onPrimary }}>
            TIME WELL SPENT
          </Txt>
          <Icon name="sunrise" color={c.onPrimary} size={24} />
        </Row>
        <Txt
          variant="number"
          style={{
            color: c.onPrimary,
            fontSize: 44,
            lineHeight: 56,
            marginTop: 18,
          }}
        >
          {duration(report.minutes)}
        </Txt>
        <Txt style={{ color: c.onPrimary, marginTop: 8 }}>{comparison}</Txt>
        <Txt variant="small" style={{ color: c.onPrimary, marginTop: 18 }}>
          {dateLabel(report.daily[0].date)} – {dateLabel(now)} · Today is still
          in progress
        </Txt>
      </Card>
      <Row style={{ flexWrap: "wrap", alignItems: "stretch", marginTop: 12 }}>
        {[
          ["Sessions", String(report.count), "completed"],
          ["Active days", `${report.activeDays} / ${days}`, "at your own pace"],
          ["Average", duration(report.average), "per session"],
        ].map(([label, value, detail]) => (
          <Card
            key={label}
            style={{ flexGrow: 1, flexBasis: 100, padding: 16 }}
          >
            <Txt variant="small">{label}</Txt>
            <Txt variant="heading" style={{ marginTop: 9, color: c.primary }}>
              {value}
            </Txt>
            <Txt variant="small" style={{ marginTop: 5 }}>
              {detail}
            </Txt>
          </Card>
        ))}
      </Row>
      <Section title="Your focus rhythm" />
      <Card>
        <Row
          style={{
            justifyContent: "space-between",
            flexWrap: "wrap",
            marginBottom: 20,
          }}
        >
          <View>
            <Txt variant="heading">
              {selected.key === today ? "Today" : dateLabel(selected.date)}
            </Txt>
            <Txt variant="small" style={{ marginTop: 5 }}>
              {duration(selected.minutes)} · {selected.count} sessions
            </Txt>
          </View>
          <Txt variant="small">Tap a day to explore</Txt>
        </Row>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={days === 30}
          contentContainerStyle={{ flexGrow: 1, gap: 4 }}
        >
          {report.daily.map((day) => (
            <Pressable
              key={day.key}
              accessibilityRole="button"
              accessibilityLabel={`${dateLabel(day.date)}, ${duration(day.minutes)}, ${day.count} sessions`}
              accessibilityState={{ selected: selected.key === day.key }}
              onPress={() => setSelectedKey(day.key)}
              style={{
                flex: days === 7 ? 1 : undefined,
                minWidth: 36,
                minHeight: 158,
                alignItems: "center",
                justifyContent: "flex-end",
                paddingVertical: 8,
                gap: 10,
              }}
            >
              <View
                style={{
                  height: 112,
                  width: 20,
                  justifyContent: "flex-end",
                  borderRadius: 8,
                  backgroundColor: c.soft,
                }}
              >
                <View
                  style={{
                    height: day.minutes
                      ? Math.max(4, (day.minutes / maximum) * 112)
                      : 0,
                    borderRadius: 8,
                    backgroundColor:
                      selected.key === day.key ? c.primary : c.faint,
                  }}
                />
              </View>
              <Txt
                variant="small"
                style={{
                  color: selected.key === day.key ? c.primary : c.muted,
                }}
              >
                {new Date(day.date).getDate()}
              </Txt>
            </Pressable>
          ))}
        </ScrollView>
        <Txt variant="small" style={{ marginTop: 14 }}>
          {report.count
            ? "Completed focus minutes by local calendar day."
            : "Complete a focus session to bring this chart to life."}
          {days === 30 ? " Swipe to see every day." : ""}
        </Txt>
      </Card>
      <Section title="Where your attention went" />
      <Card>
        {report.tasks.length ? (
          report.tasks.slice(0, 4).map((task, index) => (
            <View key={index} style={{ marginTop: index ? 20 : 0 }}>
              <Row
                style={{
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                }}
              >
                <Txt style={{ flex: 1, fontWeight: "600" }}>{task.title}</Txt>
                <Txt variant="small">{duration(task.minutes)}</Txt>
              </Row>
              <View
                accessibilityLabel={`${task.title}: ${Math.round((task.minutes / report.minutes) * 100)} percent of focus time`}
                style={{
                  height: 6,
                  borderRadius: 4,
                  backgroundColor: c.soft,
                  marginTop: 10,
                }}
              >
                <View
                  style={{
                    height: 6,
                    borderRadius: 4,
                    width: `${(task.minutes / report.minutes) * 100}%`,
                    backgroundColor: index === 0 ? c.primary : c.accent,
                  }}
                />
              </View>
            </View>
          ))
        ) : (
          <Txt variant="small">
            Your most-focused tasks will appear after a completed session.
          </Txt>
        )}
        {report.tasks.length > 4 && (
          <Txt variant="small" style={{ marginTop: 18 }}>
            Top 4 of {report.tasks.length} tasks in this period.
          </Txt>
        )}
      </Card>
      <Section title="How focus felt" />
      <Card style={{ backgroundColor: c.accentWash }}>
        <Row style={{ flexWrap: "wrap", alignItems: "stretch" }}>
          {(["clear", "okay", "scattered"] as const).map((feeling) => (
            <View key={feeling} style={{ flexGrow: 1, flexBasis: 80 }}>
              <Txt variant="heading">{report.reflections[feeling]}</Txt>
              <Txt
                variant="small"
                style={{ marginTop: 6, textTransform: "capitalize" }}
              >
                {feeling}
              </Txt>
            </View>
          ))}
        </Row>
        <Txt variant="small" style={{ marginTop: 20 }}>
          {report.reflected
            ? `${report.reflected} of ${report.count} sessions have a reflection. Every kind of day belongs here.`
            : "Add a reflection in your journal to notice how your sessions feel."}
        </Txt>
      </Card>
      <Txt variant="small" style={{ marginTop: 18 }}>
        Based on saved, completed focus sessions. Breaks and unfinished timers
        are excluded.
      </Txt>
    </View>
  );
}
