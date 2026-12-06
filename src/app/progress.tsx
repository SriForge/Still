import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { dayKey, getWeek, Reflection, Session } from "../model";
import { useApp } from "../store";
import {
  Button,
  Card,
  Chip,
  Empty,
  Icon,
  IconName,
  Input,
  Row,
  Screen,
  Section,
  Txt,
} from "../components/ui";

import FocusDashboard from "../components/FocusDashboard";

const reflectionOptions: {
  value: Reflection;
  label: string;
  icon: IconName;
}[] = [
  { value: "clear", label: "Clear", icon: "sun" },
  { value: "okay", label: "Okay", icon: "cloud" },
  { value: "scattered", label: "Scattered", icon: "wind" },
];
const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;
const minutesLabel = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);
const dateLabel = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

function JournalEntry({ session }: { session: Session }) {
  const { c, dispatch, notify } = useApp();
  const [expanded, setExpanded] = useState(false);
  const [reflection, setReflection] = useState<Reflection | undefined>(
    session.reflection,
  );
  const [note, setNote] = useState(session.note || "");
  const open = () => {
    if (!expanded) {
      setReflection(session.reflection);
      setNote(session.note || "");
    }
    setExpanded(!expanded);
  };
  return (
    <Card style={{ padding: 0, marginBottom: 10, overflow: "hidden" }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${session.task}, ${minutesLabel(session.minutes)} minutes, ${dateLabel(session.endedAt)}. ${expanded ? "Close" : "Edit"} reflection`}
        accessibilityState={{ expanded }}
        onPress={open}
        style={{ padding: 17, minHeight: 76 }}
      >
        <Row style={{ alignItems: "flex-start" }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 13,
              backgroundColor: c.wash,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="check" size={17} color={c.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt style={{ fontWeight: "600" }}>{session.task}</Txt>
            <Txt variant="small" style={{ marginTop: 3 }}>
              {dateLabel(session.endedAt)} ·{" "}
              {new Date(session.endedAt).toLocaleTimeString(undefined, {
                hour: "numeric",
                minute: "2-digit",
              })}{" "}
              · {minutesLabel(session.minutes)} min
            </Txt>
            {session.reflection && (
              <Txt variant="small" style={{ color: c.primary, marginTop: 4 }}>
                Felt {session.reflection}
              </Txt>
            )}
            {!expanded && session.note ? (
              <Txt variant="small" style={{ marginTop: 6 }}>
                {session.note}
              </Txt>
            ) : null}
          </View>
          <Icon
            name={expanded ? "chevron-up" : "chevron-down"}
            size={17}
            color={c.muted}
          />
        </Row>
      </Pressable>
      {expanded && (
        <View style={{ paddingHorizontal: 17, paddingBottom: 17, gap: 13 }}>
          <Txt variant="small">How did that moment feel?</Txt>
          <Row style={{ flexWrap: "wrap", gap: 7 }}>
            {reflectionOptions.map((option) => (
              <Chip
                key={option.value}
                title={option.label}
                icon={option.icon}
                selected={reflection === option.value}
                onPress={() => setReflection(option.value)}
              />
            ))}
          </Row>
          <Input
            accessibilityLabel={`Reflection note for ${session.task}`}
            value={note}
            onChangeText={setNote}
            maxLength={500}
            multiline
            placeholder="A thought to remember (optional)"
            style={{ minHeight: 90, textAlignVertical: "top" }}
          />
          <Button
            title="Save reflection"
            icon="check"
            onPress={() => {
              dispatch({ type: "reflect", id: session.id, reflection, note });
              setExpanded(false);
              notify("A moment remembered. Your reflection is saved.");
            }}
          />
        </View>
      )}
    </Card>
  );
}

export default function ProgressScreen() {
  const { state, c, now } = useApp();
  const [reportView, setReportView] = useState<"dashboard" | "journal">(
    "dashboard",
  );
  const todayKey = dayKey(now);
  const week = useMemo(() => getWeek(state, now), [state, now]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [onlySelectedDay, setOnlySelectedDay] = useState(false);
  const [journalLimit, setJournalLimit] = useState(10);
  const selected =
    week.find((day) => day.key === selectedKey) || week[week.length - 1];
  const today = week[week.length - 1];
  const totalMinutes = state.sessions.reduce(
    (sum, session) => sum + session.minutes,
    0,
  );
  const activeDays = new Set(
    state.sessions.map((session) => dayKey(session.endedAt)),
  ).size;
  const weeklyActiveDays = week.filter((day) => day.sessions > 0).length;
  const weeklyMinutes = week.reduce((sum, day) => sum + day.minutes, 0);
  const weeklyTasks = week.reduce((sum, day) => sum + day.completedTasks, 0);
  const plannedDays = week.filter((day) => day.goal !== null);
  const plannedSessions = plannedDays.reduce(
    (sum, day) => sum + (day.goal || 0),
    0,
  );
  const completedOnPlannedDays = plannedDays.reduce(
    (sum, day) => sum + day.sessions,
    0,
  );
  const chartMax = Math.max(25, ...week.map((day) => day.minutes));
  const milestones: {
    title: string;
    description: string;
    earned: boolean;
    progress: string;
    icon: IconName;
  }[] = [
    {
      title: "A first step",
      description: "Your first focus session",
      earned: state.sessions.length >= 1,
      progress: `${Math.min(state.sessions.length, 1)} / 1 session`,
      icon: "sunrise",
    },
    {
      title: "Finding rhythm",
      description: "10 completed sessions",
      earned: state.sessions.length >= 10,
      progress: `${Math.min(state.sessions.length, 10)} / 10 sessions`,
      icon: "activity",
    },
    {
      title: "Time well spent",
      description: "5 hours of focused time",
      earned: totalMinutes >= 300,
      progress: `${Math.min(totalMinutes / 60, 5).toFixed(1)} / 5 hours`,
      icon: "clock",
    },
    {
      title: "Showing up",
      description: "7 active days, any pace",
      earned: activeDays >= 7,
      progress: `${Math.min(activeDays, 7)} / 7 days`,
      icon: "calendar",
    },
  ];
  const hourCounts = state.sessions.reduce<number[]>((counts, session) => {
    counts[new Date(session.startedAt).getHours()] += 1;
    return counts;
  }, Array(24).fill(0));
  const popularHour = hourCounts.indexOf(Math.max(...hourCounts));
  const popularTime = new Date(2000, 0, 1, popularHour).toLocaleTimeString(
    undefined,
    { hour: "numeric" },
  );
  const journal = [...state.sessions]
    .reverse()
    .filter(
      (session) =>
        (!onlySelectedDay || dayKey(session.endedAt) === selected.key) &&
        `${session.task} ${session.note || ""}`
          .toLocaleLowerCase()
          .includes(query.trim().toLocaleLowerCase()),
    );

  return (
    <Screen>
      <Txt variant="eyebrow">EVERY LITTLE MOMENT COUNTS</Txt>
      <Txt variant="title" style={{ marginTop: 9 }}>
        Small moments.{"\n"}Real progress.
      </Txt>
      <Txt style={{ color: c.muted, marginTop: 11, marginBottom: 24 }}>
        A little more present. A little further along.
      </Txt>

      <Row style={{ marginBottom: 24, flexWrap: "wrap" }}>
        <Chip
          title="Dashboard"
          icon="bar-chart-2"
          selected={reportView === "dashboard"}
          onPress={() => setReportView("dashboard")}
        />
        <Chip
          title="Journal & milestones"
          icon="book-open"
          selected={reportView === "journal"}
          onPress={() => setReportView("journal")}
        />
      </Row>
      {reportView === "dashboard" ? (
        <FocusDashboard />
      ) : (
        <>
          <Card style={{ backgroundColor: c.wash, borderColor: c.wash }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Txt variant="eyebrow" style={{ color: c.primary }}>
                TODAY, GENTLY FORWARD
              </Txt>
              <Icon name="sun" size={18} color={c.primary} />
            </Row>
            <Row style={{ alignItems: "baseline", gap: 7, marginTop: 13 }}>
              <Txt variant="number" style={{ fontSize: 48, lineHeight: 57 }}>
                {minutesLabel(today.minutes)}
              </Txt>
              <Txt style={{ color: c.muted }}>minutes of focus</Txt>
            </Row>
            <Row style={{ marginTop: 13, gap: 22, flexWrap: "wrap" }}>
              <Txt variant="small">
                {plural(today.sessions, "session")} completed
              </Txt>
              <Txt variant="small">
                {plural(today.completedTasks, "task")} finished
              </Txt>
            </Row>
            {today.goal !== null && (
              <View style={{ marginTop: 19 }}>
                <View
                  accessibilityRole="progressbar"
                  accessibilityLabel="Today's session intention"
                  accessibilityValue={{
                    min: 0,
                    max: today.goal,
                    now: Math.min(today.sessions, today.goal),
                    text: `${today.sessions} of ${today.goal} sessions`,
                  }}
                  style={{
                    height: 5,
                    backgroundColor: c.border,
                    borderRadius: 4,
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      height: 5,
                      width: `${Math.min(100, (today.sessions / today.goal) * 100)}%`,
                      backgroundColor: c.primary,
                      borderRadius: 4,
                    }}
                  />
                </View>
                <Txt variant="small" style={{ marginTop: 9 }}>
                  {today.sessions >= today.goal
                    ? "Your daily intention is fulfilled. Let that feel good."
                    : `${today.sessions} of ${today.goal} planned sessions. There’s room to go at your pace.`}
                </Txt>
              </View>
            )}
          </Card>

          <Section title="Your last 7 days" />
          <Card>
            <Row
              style={{
                justifyContent: "space-between",
                marginBottom: 17,
                alignItems: "flex-start",
              }}
            >
              <View>
                <Txt variant="number">
                  {minutesLabel(weeklyMinutes)}
                  <Txt variant="small"> min</Txt>
                </Txt>
                <Txt variant="small">time made for your priorities</Txt>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Txt variant="heading" style={{ color: c.primary }}>
                  {weeklyActiveDays} / 7
                </Txt>
                <Txt variant="small">active days</Txt>
              </View>
            </Row>
            <Row style={{ gap: 4, alignItems: "flex-end" }}>
              {week.map((day) => (
                <Pressable
                  key={day.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${dateLabel(day.date)}: ${minutesLabel(day.minutes)} focus minutes, ${day.sessions} sessions${day.goal === null ? ", no recorded intention" : ` of ${day.goal} planned`}`}
                  accessibilityState={{ selected: day.key === selected.key }}
                  onPress={() => setSelectedKey(day.key)}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    minHeight: 157,
                    justifyContent: "flex-end",
                    gap: 7,
                  }}
                >
                  <Txt variant="small" style={{ fontSize: 10 }}>
                    {minutesLabel(day.minutes)}
                  </Txt>
                  <View
                    style={{
                      height: 101,
                      justifyContent: "flex-end",
                      alignItems: "center",
                      width: "100%",
                    }}
                  >
                    <View
                      style={{
                        width: "61%",
                        maxWidth: 24,
                        height: Math.max(4, (day.minutes / chartMax) * 101),
                        borderRadius: 7,
                        backgroundColor:
                          day.key === selected.key
                            ? c.primary
                            : day.minutes
                              ? c.faint
                              : c.border,
                      }}
                    />
                  </View>
                  <Txt
                    variant="small"
                    style={{
                      fontSize: 10,
                      color: day.key === todayKey ? c.primary : c.muted,
                      fontWeight: day.key === todayKey ? "700" : "400",
                    }}
                  >
                    {day.label.slice(0, 1)}
                  </Txt>
                  <View
                    style={{
                      width: 4,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor:
                        day.key === selected.key ? c.primary : "transparent",
                    }}
                  />
                </Pressable>
              ))}
            </Row>
            <View
              style={{
                borderTopWidth: 1,
                borderTopColor: c.border,
                marginTop: 16,
                paddingTop: 14,
              }}
            >
              <Txt style={{ fontWeight: "600" }}>
                {selected.key === todayKey ? "Today" : dateLabel(selected.date)}
              </Txt>
              <Txt variant="small" style={{ marginTop: 4 }}>
                {selected.sessions} completed
                {selected.goal === null
                  ? " · No intention recorded"
                  : ` / ${selected.goal} planned sessions`}{" "}
                · {plural(selected.completedTasks, "task")} finished
              </Txt>
            </View>
          </Card>
          <Row
            style={{
              paddingHorizontal: 3,
              marginTop: 13,
              alignItems: "flex-start",
            }}
          >
            <Icon name="check-circle" size={16} color={c.muted} />
            <Txt variant="small" style={{ flex: 1 }}>
              {plural(weeklyTasks, "task")} finished this week.{" "}
              {plannedDays.length > 0
                ? `${completedOnPlannedDays} of ${plannedSessions} intended sessions across ${plural(plannedDays.length, "planned day")}.`
                : "Set a daily intention to start comparing your plans and progress."}
            </Txt>
          </Row>

          <Section title="A rhythm of your own" />
          <Card style={{ backgroundColor: c.soft }}>
            <Row style={{ alignItems: "flex-start" }}>
              <Icon name="compass" size={23} color={c.primary} />
              <View style={{ flex: 1 }}>
                <Txt variant="heading">
                  {state.sessions.length >= 3
                    ? `You often begin around ${popularTime}.`
                    : "Your patterns will find their way here."}
                </Txt>
                <Txt variant="small" style={{ marginTop: 8 }}>
                  {state.sessions.length >= 3
                    ? `${plural(hourCounts[popularHour], "completed session")} started in that hour, across your saved history. A useful observation, not a rule to follow.`
                    : "Complete at least 3 focus sessions to see when you tend to start. There’s no perfect schedule—just the one that fits you."}
                </Txt>
              </View>
            </Row>
          </Card>

          <Section title="Little milestones" />
          <Txt variant="small" style={{ marginTop: -6, marginBottom: 14 }}>
            Every milestone stays yours, even after a pause.
          </Txt>
          <Row style={{ flexWrap: "wrap", alignItems: "stretch" }}>
            {milestones.map((milestone) => (
              <Card
                key={milestone.title}
                style={{
                  width: "48%",
                  flexGrow: 1,
                  padding: 15,
                  backgroundColor: milestone.earned ? c.wash : c.surface,
                }}
              >
                <Row
                  style={{ justifyContent: "space-between", marginBottom: 13 }}
                >
                  <Icon
                    name={milestone.icon}
                    size={22}
                    color={milestone.earned ? c.primary : c.muted}
                  />
                  {milestone.earned && (
                    <Icon name="check-circle" size={15} color={c.primary} />
                  )}
                </Row>
                <Txt style={{ fontWeight: "600" }}>{milestone.title}</Txt>
                <Txt variant="small" style={{ marginTop: 4 }}>
                  {milestone.description}
                </Txt>
                <Txt
                  variant="small"
                  style={{
                    marginTop: 12,
                    color: milestone.earned ? c.primary : c.muted,
                  }}
                >
                  {milestone.earned ? "Yours to keep" : milestone.progress}
                </Txt>
              </Card>
            ))}
          </Row>

          <Section title="Your focus journal" />
          <Txt variant="small" style={{ marginTop: -7, marginBottom: 15 }}>
            The work you did. The way it felt.
          </Txt>
          <Input
            accessibilityLabel="Search focus journal"
            placeholder="Search tasks or reflections…"
            value={query}
            onChangeText={(value) => {
              setQuery(value);
              setJournalLimit(10);
            }}
            style={{ marginBottom: 12 }}
          />
          <Row style={{ marginBottom: 16, flexWrap: "wrap" }}>
            <Chip
              title="All dates"
              selected={!onlySelectedDay}
              onPress={() => {
                setOnlySelectedDay(false);
                setJournalLimit(10);
              }}
            />
            <Chip
              title={`Chart day · ${dateLabel(selected.date)}`}
              selected={onlySelectedDay}
              onPress={() => {
                setOnlySelectedDay(true);
                setJournalLimit(10);
              }}
            />
          </Row>
          {journal.length === 0 ? (
            <Card>
              <Empty
                icon="book-open"
                title={
                  state.sessions.length
                    ? "No matching moments."
                    : "A fresh page awaits."
                }
                body={
                  state.sessions.length
                    ? "Try another search or choose All dates."
                    : "Your completed focus sessions and reflections will appear here. Start with one small thing."
                }
              />
            </Card>
          ) : (
            <>
              {journal.slice(0, journalLimit).map((session) => (
                <JournalEntry key={session.id} session={session} />
              ))}
              {journal.length > journalLimit && (
                <Button
                  title={`Show more moments (${journal.length - journalLimit})`}
                  secondary
                  icon="chevron-down"
                  onPress={() => setJournalLimit(journalLimit + 10)}
                />
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
