import * as Picker from "expo-document-picker";
import { MAX_BACKUP_BYTES, parseBackup, type Backup } from "./backup";
import { freshTimer, type State } from "./model";
export async function exportBackup(state: State) {
  if (state.voiceNotes.length)
    throw new Error("Export recordings from the mobile app.");
  const raw = JSON.stringify({
    format: "still-backup",
    version: 1,
    createdAt: Date.now(),
    state: {
      ...state,
      timer: freshTimer("focus", state.settings),
      completionId: null,
    },
    audio: [],
  });
  const blob = new Blob([raw], { type: "application/json" });
  if (blob.size > MAX_BACKUP_BYTES) throw new Error("Backup exceeds 40 MB.");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "still-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export async function pickBackup(): Promise<Backup | null> {
  const result = await Picker.getDocumentAsync({
    type: "application/json",
    base64: false,
  });
  if (result.canceled) return null;
  const file = result.assets[0].file;
  if (!file) throw new Error("Could not read the selected file.");
  if (file.size > MAX_BACKUP_BYTES) throw new Error("Backup exceeds 40 MB.");
  return parseBackup(await file.text());
}
export async function prepareAudio(
  backup: Backup,
  _current: State,
  _mode: "merge" | "replace",
) {
  if (backup.audio.length)
    throw new Error(
      "This backup includes recordings. Restore it in the mobile app to keep all audio.",
    );
  return { state: backup.state, cleanup: () => {} };
}
export async function removeAudio(_uri: string) {}
