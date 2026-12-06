import React, {
  createContext,
  PropsWithChildren,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState, View } from "react-native";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { usePathname } from "expo-router";
import { Button, Card, Txt } from "./ui";
import { useApp } from "../store";
import { makeId, VoiceNote } from "../model";
export function VoicePlayback({
  note,
  remove,
}: {
  note: VoiceNote;
  remove: () => Promise<void>;
}) {
  const player = useAudioPlayer(note.uri);
  const status = useAudioPlayerStatus(player);
  const [confirm, setConfirm] = useState(false);
  const { notify } = useApp();
  return (
    <Card style={{ marginTop: 12 }}>
      <Txt variant="heading">
        {note.title} · {note.seconds}s
      </Txt>
      <Txt variant="small">{new Date(note.createdAt).toLocaleString()}</Txt>
      <Button
        secondary
        title={status.playing ? "Pause playback" : "Play voice note"}
        icon={status.playing ? "pause" : "play"}
        style={{ marginTop: 12 }}
        onPress={() => {
          void (async () => {
            try {
              if (status.playing) player.pause();
              else {
                if (status.didJustFinish) await player.seekTo(0);
                player.play();
              }
            } catch {
              notify("This recording could not be played.");
            }
          })();
        }}
      />
      <Button
        secondary
        title={confirm ? "Confirm delete recording" : "Delete recording"}
        icon="trash-2"
        style={{ marginTop: 8 }}
        onPress={() => {
          if (!confirm) setConfirm(true);
          else {
            player.pause();
            void remove();
          }
        }}
      />
      {confirm && (
        <Button
          secondary
          title="Keep recording"
          onPress={() => setConfirm(false)}
        />
      )}
    </Card>
  );
}
const VoiceContext = createContext<{
  panel: React.ReactNode;
  busy: boolean;
  stop: () => Promise<void>;
}>({ panel: null, busy: false, stop: async () => {} });
export const useVoiceCapture = () => useContext(VoiceContext);
export default function VoiceNotes() {
  return <>{useContext(VoiceContext).panel}</>;
}
export function VoiceNotesProvider({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const { notify, c, state, persistAction } = useApp();
  const stopRef = useRef<() => Promise<void>>(async () => {});
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);
  const recorder = useAudioRecorder(
    {
      ...RecordingPresets.HIGH_QUALITY,
      directory: "document",
    },
    (event) => {
      if (event.isFinished || event.hasError) void stopRef.current();
    },
  );
  const status = useAudioRecorderState(recorder);
  const { ready } = useApp();
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<VoiceNote | null>(null);
  const active = useRef(false);
  const locked = useRef(false);
  async function save(note: VoiceNote) {
    await persistAction({ type: "saveVoice", note });
    setPending(null);
    notify("Voice note saved to your Notes inbox.");
  }
  async function stop() {
    if (locked.current || !active.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const seconds = Math.max(1, Math.round(recorder.currentTime));
      if (recorder.isRecording) await recorder.stop();
      active.current = false;
      if (!recorder.uri) throw new Error();
      const note: VoiceNote = {
        id: makeId(),
        uri: recorder.uri,
        title: "Voice note",
        createdAt: Date.now(),
        seconds,
        done: false,
        taskId: state.timer.taskId || state.activeTaskId || undefined,
        sessionId: state.timer.id || undefined,
      };
      setPending(note);
      await save(note);
    } catch {
      notify("Could not save the recording. Use Retry save if available.");
    } finally {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});
      locked.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    stopRef.current = stop;
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") void stopRef.current();
    });
    return () => {
      sub.remove();
      if (active.current) {
        void recorder
          .stop()
          .catch(() => {})
          .finally(() => {
            void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
          });
      }
    };
  }, [recorder]);
  async function start() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        notify(
          "Microphone access is needed. You can enable it in device settings.",
        );
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (AppState.currentState !== "active" || pathRef.current !== "/") {
        await setAudioModeAsync({ allowsRecording: false });
        return;
      }
      recorder.record({ forDuration: 120 });
      active.current = true;
    } catch {
      notify("Recording could not start. Check microphone permissions.");
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (pathname !== "/") void stopRef.current();
  }, [pathname]);
  const panel = (
    <View style={{ marginTop: 16 }}>
      <Button
        title={
          status.isRecording ? "Stop & save voice note" : "Record voice note"
        }
        icon={status.isRecording ? "square" : "mic"}
        disabled={busy || !ready || !!pending}
        onPress={() => {
          void (active.current ? stop() : start());
        }}
      />
      <Txt
        style={{ marginTop: 10, color: status.isRecording ? c.danger : c.ink }}
        accessibilityLiveRegion="polite"
      >
        {status.isRecording
          ? `Recording · ${Math.floor(status.durationMillis / 1000)}s / 120s`
          : "Up to 2 minutes · saved only on this device"}
      </Txt>
      {pending && (
        <Button
          title="Retry save"
          disabled={busy}
          onPress={() => {
            setBusy(true);
            void save(pending)
              .catch(() => notify("Storage unavailable. Please try again."))
              .finally(() => setBusy(false));
          }}
        />
      )}
    </View>
  );
  return (
    <VoiceContext.Provider
      value={{ panel, busy: busy || status.isRecording || !!pending, stop }}
    >
      {children}
    </VoiceContext.Provider>
  );
}
