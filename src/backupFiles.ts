import { File, Paths } from "expo-file-system";
import * as Picker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { MAX_BACKUP_BYTES, parseBackup, type Backup } from "./backup";
import { freshTimer, makeId, type State } from "./model";
export async function exportBackup(state: State) {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("File sharing is unavailable on this device.");
  const audio: Backup["audio"] = [];
  let total = JSON.stringify(state).length;
  for (const note of state.voiceNotes) {
    const file = new File(note.uri);
    if (!file.exists)
      throw new Error(
        `Recording “${note.title}” is missing. Backup was not created.`,
      );
    total += Math.ceil(file.size / 3) * 4;
    if (total > MAX_BACKUP_BYTES - 100000)
      throw new Error("Backup exceeds 40 MB. No partial backup was created.");
    audio.push({ id: note.id, data: await file.base64() });
  }
  const backup: Backup = {
    format: "still-backup",
    version: 1,
    createdAt: Date.now(),
    state: {
      ...state,
      timer: freshTimer("focus", state.settings),
      completionId: null,
    },
    audio,
  };
  const file = new File(Paths.cache, `still-backup-${makeId()}.json`);
  try {
    const raw = JSON.stringify(backup);
    if (new TextEncoder().encode(raw).length > MAX_BACKUP_BYTES)
      throw new Error("Backup exceeds 40 MB.");
    await file.write(raw);
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      UTI: "public.json",
      dialogTitle: "Save your Still backup",
    });
  } catch (error) {
    if (file.exists) file.delete();
    throw error;
  }
  // Keep the cache copy available for share targets that read asynchronously.
}
export async function pickBackup(): Promise<Backup | null> {
  const result = await Picker.getDocumentAsync({
    type: ["application/json", "text/plain"],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const file = new File(result.assets[0].uri);
  try {
    if (file.size > MAX_BACKUP_BYTES)
      throw new Error("Backup exceeds the 40 MB limit.");
    return parseBackup(await file.text());
  } finally {
    if (file.exists) file.delete();
  }
}
export async function prepareAudio(
  backup: Backup,
  current: State,
  mode: "merge" | "replace",
) {
  const files: File[] = [];
  const cleanup = () =>
    files.forEach((file) => {
      try {
        if (file.exists) file.delete();
      } catch {}
    });
  try {
    const voiceNotes = [];
    for (const note of backup.state.voiceNotes) {
      const existing =
        mode === "merge"
          ? current.voiceNotes.find((n) => n.id === note.id)
          : undefined;
      if (existing) {
        voiceNotes.push(existing);
        continue;
      }
      const file = new File(Paths.document, `still-restored-${makeId()}.m4a`);
      files.push(file);
      await file.write(backup.audio.find((a) => a.id === note.id)!.data, {
        encoding: "base64",
      });
      voiceNotes.push({ ...note, uri: file.uri });
    }
    return { state: { ...backup.state, voiceNotes }, cleanup };
  } catch (error) {
    cleanup();
    throw error;
  }
}
export async function removeAudio(uri: string) {
  const file = new File(uri);
  if (file.exists) file.delete();
}
