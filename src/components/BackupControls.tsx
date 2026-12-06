import React, { useRef, useState } from "react";
import { View } from "react-native";
import { useApp } from "../store";
import { combineRestore, type Backup } from "../backup";
import { exportBackup, pickBackup, prepareAudio } from "../backupFiles";
import { useVoiceCapture } from "./VoiceNotes";
import { Button, Card, Txt } from "./ui";
export default function BackupControls() {
  const { state, restoreData, notify } = useApp();
  const voice = useVoiceCapture();
  const [preview, setPreview] = useState<Backup | null>(null);
  const [busy, setBusy] = useState(false);
  const [replace, setReplace] = useState(false);
  const locked = useRef(false);
  async function run(fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      notify(
        e instanceof Error
          ? e.message
          : "Backup operation failed. Your current data is unchanged.",
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  async function restore(mode: "merge" | "replace") {
    if (!preview) return;
    if (state.timer.id || voice.busy)
      throw new Error(
        "Stop the session and save any recording before restoring.",
      );
    const prepared = await prepareAudio(preview, state, mode);
    try {
      await restoreData((current) =>
        combineRestore(current, prepared.state, mode),
      );
    } catch (e) {
      prepared.cleanup();
      throw e;
    }
    setPreview(null);
    setReplace(false);
    notify("Backup restored. Your notes and history are ready.");
  }
  return (
    <Card style={{ marginTop: 20 }}>
      <Txt variant="heading">Backup & restore</Txt>
      <Txt style={{ marginTop: 8 }}>
        Save tasks, notes, reflections and voice recordings in one file. Backups
        are not encrypted; keep them somewhere private. Maximum 40 MB.
      </Txt>
      <View style={{ gap: 12, marginTop: 16 }}>
        <Button
          title="Export backup"
          icon="download"
          disabled={busy || voice.busy}
          onPress={() => {
            void run(async () => {
              await exportBackup(state);
              notify("Backup export opened. Save the file to keep a copy.");
            });
          }}
        />
        <Button
          title="Choose backup to restore"
          secondary
          icon="upload"
          disabled={busy || voice.busy || !!state.timer.id}
          onPress={() => {
            void run(async () => {
              setPreview(null);
              setReplace(false);
              setPreview(await pickBackup());
            });
          }}
        />
        {!!state.timer.id && (
          <Txt variant="small">Stop your current session before restoring.</Txt>
        )}
      </View>
      {preview && (
        <View style={{ gap: 12, marginTop: 20 }}>
          <Txt variant="heading">
            Preview · {new Date(preview.createdAt).toLocaleDateString()}
          </Txt>
          <Txt>
            {preview.state.tasks.length} tasks · {preview.state.sessions.length}{" "}
            sessions · {preview.state.distractions.length} text notes ·{" "}
            {preview.audio.length} recordings
          </Txt>
          <Txt variant="small">
            Merge adds missing records and keeps your current version of
            duplicates and settings. Replace uses the backup’s data and
            settings; imported timers and reminders stay off. Export first if
            you want to keep a copy of your current data.
          </Txt>
          <Button
            title="Merge with my data"
            disabled={busy || voice.busy}
            onPress={() => {
              void run(() => restore("merge"));
            }}
          />
          <Button
            title={
              replace ? "Confirm replace all saved data" : "Replace my data…"
            }
            secondary
            disabled={busy || voice.busy}
            onPress={() => {
              if (!replace) setReplace(true);
              else void run(() => restore("replace"));
            }}
          />
          <Button
            title="Cancel restore"
            secondary
            disabled={busy}
            onPress={() => {
              setPreview(null);
              setReplace(false);
            }}
          />
        </View>
      )}
    </Card>
  );
}
