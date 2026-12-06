import NotesInbox from "../components/NotesInbox";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { dayKey, Task } from "../model";
import { useApp } from "../store";
import {
  Button,
  Card,
  Chip,
  Empty,
  Icon,
  IconButton,
  Input,
  Row,
  Screen,
  Section,
  Stepper,
  Txt,
} from "../components/ui";
function TaskCard({ task, priority }: { task: Task; priority: boolean }) {
  const { state, dispatch, c, now, notify } = useApp();
  const [expanded, setExpanded] = useState(false);
  const [editedTitle, setEditedTitle] = useState(task.title);
  const [step, setStep] = useState("");
  const [deleting, setDeleting] = useState(false);
  const completed = state.sessions.filter((s) => s.taskId === task.id).length;
  const active = state.activeTaskId === task.id;
  function prioritize() {
    const ids = state.plans[dayKey(now)]?.taskIds || [];
    if (!priority && ids.length >= 3) {
      notify("Keep today focused: unpin a priority before choosing another.");
      return;
    }
    dispatch({ type: "priority", id: task.id, now: Date.now() });
  }
  function focus() {
    if (state.timer.id) {
      notify(
        "Your current session keeps its original task. This task is selected for your next session.",
      );
    }
    dispatch({ type: "selectTask", id: task.id });
    router.navigate("/");
  }
  return (
    <Card
      style={{
        padding: 14,
        marginBottom: 10,
        borderColor: active && !task.done ? c.primary : c.border,
      }}
    >
      <Row style={{ gap: 9 }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={`Complete ${task.title}`}
          accessibilityState={{ checked: task.done }}
          onPress={() =>
            dispatch({ type: "toggleTask", id: task.id, now: Date.now() })
          }
          style={{
            minWidth: 44,
            minHeight: 44,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Icon
            name={task.done ? "check-circle" : "circle"}
            size={23}
            color={task.done ? c.primary : c.faint}
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Details for ${task.title}`}
          onPress={() => setExpanded(!expanded)}
          style={{ flex: 1, minHeight: 44, justifyContent: "center" }}
        >
          <Txt
            style={{
              fontWeight: "500",
              textDecorationLine: task.done ? "line-through" : "none",
              color: task.done ? c.muted : c.ink,
            }}
          >
            {task.title}
          </Txt>
          <Txt variant="small" style={{ marginTop: 4 }}>
            {completed}/{task.estimate} sessions
            {task.steps.length
              ? ` · ${task.steps.filter((s) => s.done).length}/${task.steps.length} steps`
              : ""}
          </Txt>
        </Pressable>
        {(!task.done || priority) && (
          <IconButton
            name="star"
            label={
              priority ? `Unpin ${task.title}` : `Prioritize ${task.title}`
            }
            selected={priority}
            onPress={prioritize}
          />
        )}
        <IconButton
          name={expanded ? "chevron-up" : "chevron-down"}
          label={`Toggle details for ${task.title}`}
          onPress={() => setExpanded(!expanded)}
        />
      </Row>
      {expanded && (
        <View style={{ paddingHorizontal: 4, paddingTop: 8 }}>
          <Input
            accessibilityLabel="Edit task title"
            value={editedTitle}
            onChangeText={setEditedTitle}
            maxLength={160}
          />
          <Button
            secondary
            title="Save task name"
            disabled={!editedTitle.trim() || editedTitle.trim() === task.title}
            onPress={() => {
              dispatch({ type: "renameTask", id: task.id, title: editedTitle });
              notify(
                "Task name updated. Existing sessions keep their original name.",
              );
            }}
            style={{ marginTop: 10 }}
          />
          <Stepper
            title="Session estimate"
            value={task.estimate}
            max={20}
            onChange={(estimate) =>
              dispatch({ type: "estimate", id: task.id, estimate })
            }
          />
          {task.steps.map((s) => (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={s.title}
              accessibilityState={{ checked: s.done }}
              key={s.id}
              onPress={() =>
                dispatch({ type: "toggleStep", taskId: task.id, id: s.id })
              }
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 46,
                paddingVertical: 8,
              }}
            >
              <Icon
                name={s.done ? "check-square" : "square"}
                size={18}
                color={c.muted}
              />
              <Txt
                style={{
                  flex: 1,
                  textDecorationLine: s.done ? "line-through" : "none",
                  color: s.done ? c.muted : c.ink,
                }}
              >
                {s.title}
              </Txt>
            </Pressable>
          ))}
          <Row style={{ marginVertical: 12 }}>
            <Input
              accessibilityLabel={`Add step to ${task.title}`}
              placeholder="One small step…"
              maxLength={160}
              value={step}
              onChangeText={setStep}
              onSubmitEditing={() => {
                if (step.trim()) {
                  dispatch({ type: "addStep", taskId: task.id, title: step });
                  setStep("");
                }
              }}
              style={{ flex: 1 }}
            />
            <IconButton
              name="plus"
              label={`Save step for ${task.title}`}
              disabled={!step.trim()}
              onPress={() => {
                dispatch({ type: "addStep", taskId: task.id, title: step });
                setStep("");
              }}
            />
          </Row>
          <Row>
            {!task.done && (
              <Button
                title={active ? "Focus on this" : "Choose for focus"}
                icon="play"
                style={{ flex: 1 }}
                onPress={focus}
              />
            )}
            <IconButton
              name="trash-2"
              label={`Delete ${task.title}`}
              onPress={() => setDeleting(!deleting)}
            />
          </Row>
          {deleting && (
            <View
              style={{
                marginTop: 12,
                padding: 12,
                backgroundColor: c.soft,
                borderRadius: 12,
              }}
            >
              <Txt variant="small">
                Remove this task and its steps? Completed focus sessions stay in
                your journal.
              </Txt>
              <Row style={{ marginTop: 10 }}>
                <Button
                  title="Keep it"
                  secondary
                  style={{ flex: 1 }}
                  onPress={() => setDeleting(false)}
                />
                <Button
                  title="Remove"
                  style={{ flex: 1 }}
                  onPress={() => dispatch({ type: "deleteTask", id: task.id })}
                />
              </Row>
            </View>
          )}
        </View>
      )}
    </Card>
  );
}
export default function Tasks() {
  const { state, dispatch, c, now } = useApp();
  const [view, setView] = useState<"plan" | "inbox">("plan");
  const [title, setTitle] = useState("");
  const [estimate, setEstimate] = useState(1);
  const [adding, setAdding] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [query, setQuery] = useState("");
  const matches = (value: string) =>
    value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const plan = state.plans[dayKey(now)];
  const priorityIds = plan?.taskIds || [];
  const priorities = state.tasks.filter((t) => priorityIds.includes(t.id));
  const other = state.tasks.filter(
    (t) => !t.done && !priorityIds.includes(t.id),
  );
  const done = state.tasks.filter((t) => t.done && !priorityIds.includes(t.id));
  const inbox = [...state.distractions, ...state.voiceNotes].filter(
    (d) => !d.done,
  );
  function addTask() {
    if (!title.trim()) return;
    dispatch({ type: "addTask", title, estimate, now: Date.now() });
    setTitle("");
    setEstimate(1);
    setAdding(false);
  }
  return (
    <Screen>
      <Txt variant="eyebrow">A LITTLE INTENTION GOES A LONG WAY</Txt>
      <Txt variant="title" style={{ marginTop: 9 }}>
        Make space.
      </Txt>
      <Txt style={{ color: c.muted, marginTop: 7 }}>
        Less on your mind. More room to do.
      </Txt>
      <Row style={{ marginTop: 24, marginBottom: 22 }}>
        <Chip
          title="My plan"
          selected={view === "plan"}
          icon="check-square"
          onPress={() => setView("plan")}
        />
        <Chip
          title={`Notes inbox${inbox.length ? ` · ${inbox.length}` : ""}`}
          selected={view === "inbox"}
          icon="inbox"
          onPress={() => setView("inbox")}
        />
      </Row>
      <Input
        accessibilityLabel="Search tasks and thoughts"
        placeholder="Search tasks and thoughts…"
        value={query}
        onChangeText={setQuery}
        style={{ marginBottom: 16 }}
      />
      {query.trim() !== "" && (
        <Button
          secondary
          title="Clear search"
          onPress={() => setQuery("")}
          style={{ marginBottom: 12 }}
        />
      )}
      {view === "plan" ? (
        <>
          <Card style={{ backgroundColor: c.wash, borderColor: c.wash }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Txt variant="heading">Today’s intention</Txt>
              <Icon name="sunrise" color={c.primary} />
            </Row>
            <Stepper
              title="A little focus each day"
              unit="sessions · adjust to your energy"
              value={plan?.goal || state.settings.goal}
              max={12}
              onChange={(goal) =>
                dispatch({ type: "goal", goal, now: Date.now() })
              }
            />
            <Txt variant="small" style={{ marginTop: 13 }}>
              Star up to three priorities. Unfinished work stays with you
              tomorrow.
            </Txt>
          </Card>
          <Section
            title={`Today’s priorities · ${priorities.length}/3`}
            action={adding ? "Close" : "Add a task"}
            onPress={() => setAdding(!adding)}
          />
          {adding && (
            <Card style={{ marginBottom: 15 }}>
              <Input
                accessibilityLabel="New task title"
                placeholder="What would you like to move forward?"
                value={title}
                onChangeText={setTitle}
                maxLength={160}
                onSubmitEditing={addTask}
              />
              <Stepper
                title="Estimated sessions"
                value={estimate}
                max={20}
                onChange={setEstimate}
              />
              <Button
                title="Add intention"
                icon="plus"
                disabled={!title.trim()}
                onPress={addTask}
                style={{ marginTop: 14 }}
              />
            </Card>
          )}
          {priorities.length ? (
            priorities
              .filter((t) => matches(t.title))
              .map((t) => <TaskCard key={t.id} task={t} priority />)
          ) : (
            <Card
              style={{ backgroundColor: "transparent", borderStyle: "dashed" }}
            >
              <Row>
                <Icon name="star" color={c.accent} />
                <View style={{ flex: 1 }}>
                  <Txt style={{ fontWeight: "500" }}>
                    What matters most today?
                  </Txt>
                  <Txt variant="small" style={{ marginTop: 4 }}>
                    Star a task below to give it a little space.
                  </Txt>
                </View>
              </Row>
            </Card>
          )}
          {other.length > 0 && (
            <>
              <Section title="Everything else" />
              {other
                .filter((t) => matches(t.title))
                .map((t) => (
                  <TaskCard key={t.id} task={t} priority={false} />
                ))}
            </>
          )}
          {!state.tasks.length && !adding && (
            <>
              <Empty
                icon="feather"
                title="Start with just one thing."
                body="A chapter, a sketch, a small next step. You don’t need the whole plan."
              />
              <Button
                title="Add your first intention"
                icon="plus"
                onPress={() => setAdding(true)}
              />
            </>
          )}
          {done.length > 0 && (
            <>
              <Section
                title={`Off your mind · ${done.length}`}
                action={showDone ? "Hide" : "Show"}
                onPress={() => setShowDone(!showDone)}
              />
              {showDone &&
                done
                  .filter((t) => matches(t.title))
                  .map((t) => (
                    <TaskCard key={t.id} task={t} priority={false} />
                  ))}
            </>
          )}
        </>
      ) : (
        <NotesInbox query={query} />
      )}
    </Screen>
  );
}
