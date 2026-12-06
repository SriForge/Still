import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Distraction, VoiceNote } from "../model";
import { useApp } from "../store";
import { removeAudio } from "../backupFiles";
import { VoicePlayback, useVoiceCapture } from "./VoiceNotes";
import { Button, Card, Chip, Empty, Input, Row, Txt } from "./ui";
function NoteCard({
  note,
  voice,
}: {
  note: Distraction | VoiceNote;
  voice: boolean;
}) {
  const { state, dispatch, persistAction, notify } = useApp();
  const capture = useVoiceCapture();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title || "");
  const [text, setText] = useState("text" in note ? note.text : "");
  const [busy, setBusy] = useState(false);
  const task = state.tasks.find((t) => t.id === note.taskId);
  const session = state.sessions.find((s) => s.id === note.sessionId);
  async function remove() {
    if (!("uri" in note) || busy) return;
    setBusy(true);
    try {
      await persistAction({ type: "deleteVoice", id: note.id });
      await removeAudio(note.uri).catch(() =>
        notify("Note removed. Its audio file could not be cleaned up."),
      );
    } catch {
      notify("Could not remove the recording. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card style={{ marginTop: 14 }}>
      <Txt variant="heading">
        {note.title || (voice ? "Voice note" : "Text note")}
      </Txt>
      <Txt variant="small">
        {new Date(note.createdAt).toLocaleString()} ·{" "}
        {note.done ? "Handled" : "To review"}
      </Txt>
      {"text" in note && <Txt style={{ marginTop: 12 }}>{note.text}</Txt>}
      {(task || session) && (
        <Txt variant="small" style={{ marginTop: 10 }}>
          Linked to {task?.title || session?.task}
          {session ? " · completed session" : ""}
        </Txt>
      )}
      {voice && !capture.busy && (
        <VoicePlayback note={note as VoiceNote} remove={remove} />
      )}
      <View style={{ gap: 10, marginTop: 14 }}>
        <Button
          secondary
          title={
            editing
              ? "Cancel editing"
              : voice
                ? "Rename recording"
                : "Edit note"
          }
          disabled={busy}
          onPress={() => {
            setTitle(note.title || "");
            setText("text" in note ? note.text : "");
            setEditing(!editing);
          }}
        />
        {editing && (
          <>
            <Input
              accessibilityLabel="Note title"
              placeholder="Title (optional)"
              value={title}
              onChangeText={setTitle}
              maxLength={120}
            />
            {!voice && (
              <Input
                accessibilityLabel="Edit note text"
                value={text}
                onChangeText={setText}
                multiline
                maxLength={500}
                style={{
                  minHeight: 130,
                  textAlignVertical: "top",
                  fontSize: 18,
                }}
              />
            )}
            <Button
              title="Save changes"
              disabled={!voice && !text.trim()}
              onPress={() => {
                dispatch(
                  voice
                    ? { type: "editVoice", id: note.id, title, done: note.done }
                    : { type: "editDistraction", id: note.id, title, text },
                );
                setEditing(false);
              }}
            />
          </>
        )}
        <Button
          secondary
          title={note.done ? "Mark for review" : "Mark handled"}
          onPress={() =>
            dispatch(
              voice
                ? {
                    type: "editVoice",
                    id: note.id,
                    title: note.title || "Voice note",
                    done: !note.done,
                  }
                : { type: "toggleDistraction", id: note.id },
            )
          }
        />
        {!voice && !note.done && (
          <Button
            secondary
            title="Turn into a task"
            icon="arrow-right"
            onPress={() => {
              dispatch({
                type: "addTask",
                title: note.title || ("text" in note ? note.text : ""),
                now: Date.now(),
              });
              dispatch({ type: "toggleDistraction", id: note.id });
            }}
          />
        )}
        {task && !task.done && (
          <Button
            secondary
            title="Focus on linked task"
            onPress={() => {
              dispatch({ type: "selectTask", id: task.id });
              router.navigate("/");
            }}
          />
        )}
      </View>
    </Card>
  );
}
export default function NotesInbox({ query }: { query: string }) {
  const { state } = useApp();
  const [kind, setKind] = useState<"all" | "text" | "voice">("all");
  const [handled, setHandled] = useState(false);
  const [limit, setLimit] = useState(15);
  const notes = [
    ...state.distractions.map((note) => ({ note, voice: false })),
    ...state.voiceNotes.map((note) => ({ note, voice: true })),
  ]
    .filter(
      ({ note, voice }) =>
        (handled || !note.done) &&
        (kind === "all" || voice === (kind === "voice")) &&
        `${note.title || ""} ${"text" in note ? note.text : ""} ${state.tasks.find((t) => t.id === note.taskId)?.title || ""}`
          .toLocaleLowerCase()
          .includes(query.trim().toLocaleLowerCase()),
    )
    .sort((a, b) => b.note.createdAt - a.note.createdAt);
  return (
    <>
      <Txt>
        Text and voice notes, together. Capture on Focus; review here when
        you’re ready.
      </Txt>
      <Row style={{ marginTop: 14, flexWrap: "wrap" }}>
        {(["all", "text", "voice"] as const).map((k) => (
          <Chip
            key={k}
            title={k === "all" ? "All notes" : k === "text" ? "Text" : "Voice"}
            selected={kind === k}
            onPress={() => {
              setKind(k);
              setLimit(15);
            }}
          />
        ))}
      </Row>
      <Button
        secondary
        title={handled ? "Hide handled notes" : "Include handled notes"}
        style={{ marginTop: 12 }}
        onPress={() => setHandled(!handled)}
      />
      {!notes.length && (
        <Empty
          icon="inbox"
          title="No notes to show."
          body="Try another filter or capture a new thought on Focus."
        />
      )}
      {notes.slice(0, limit).map(({ note, voice }) => (
        <NoteCard key={`${voice}-${note.id}`} note={note} voice={voice} />
      ))}
      {notes.length > limit && (
        <Button
          secondary
          title="Show more notes"
          onPress={() => setLimit(limit + 15)}
          style={{ marginTop: 12 }}
        />
      )}
    </>
  );
}
