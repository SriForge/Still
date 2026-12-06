import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { setAudioModeAsync, useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";

/** Optional foreground feedback. Background completion uses a local notification. */
export function useFeedback(
  settings: { haptics: boolean; chime: boolean },
  notify: (message: string) => void,
) {
  const player = useAudioPlayer(require("../assets/completion-marimba.wav"), {
    // Expo Go serves assets over Metro. Cache the short clip on the phone first.
    downloadFirst: Platform.OS !== "web",
  });
  const [soundActive, setSoundActive] = useState(false);
  const playbackRevision = useRef(0);
  const stop = useCallback(() => {
    // Cancel pending audio setup/seek as well as playback already in progress.
    playbackRevision.current += 1;
    player.pause();
    setSoundActive(false);
  }, [player]);
  const preferences = useRef(settings);
  useEffect(() => {
    preferences.current = settings;
  }, [settings]);
  const mounted = useRef(true);
  const reportPlaybackFailure = useCallback(() => {
    setSoundActive(false);
    notify("The chime could not play. Try Listen to the chime in Settings.");
  }, [notify]);

  useEffect(() => {
    const subscription = player.addListener("playbackStatusUpdate", (status) => {
      if (status.didJustFinish) setSoundActive(false);
      if (status.error && preferences.current.chime) reportPlaybackFailure();
    });
    return () => subscription.remove();
  }, [player, reportPlaybackFailure]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, [player]);

  const playChime = useCallback(() => {
    if (!preferences.current.chime || !mounted.current) return;
    const revision = ++playbackRevision.current;
    setSoundActive(true);
    const start = async () => {
      if (!mounted.current || !preferences.current.chime || revision !== playbackRevision.current) return;
      if (Platform.OS !== "web" && !player.isLoaded) {
        setSoundActive(false);
        notify(
          "The chime is still loading. Check your connection to the development server and try Listen to the chime again.",
        );
        return;
      }
      // Keep the first browser playback synchronous with the button gesture.
      if (player.currentTime > 0) await player.seekTo(0);
      if (mounted.current && preferences.current.chime && revision === playbackRevision.current) player.play();
    };
    if (Platform.OS === "web") {
      void start().catch(reportPlaybackFailure);
    } else {
      // Apply the mode immediately before playback, not only at app startup.
      // Leave allowsRecording unchanged so a chime cannot stop a voice note.
      void setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: "mixWithOthers",
        shouldPlayInBackground: false,
      })
        .then(start)
        .catch(reportPlaybackFailure);
    }
  }, [player, notify, reportPlaybackFailure]);

  const tap = useCallback(() => {
    if (preferences.current.haptics && Platform.OS !== "web") {
      void Haptics.selectionAsync().catch(() => undefined);
    }
  }, []);

  const complete = useCallback((playSound = true) => {
    if (playSound) playChime();
    if (preferences.current.haptics && Platform.OS !== "web") {
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
    }
  }, [playChime]);

  return useMemo(
    () => ({ tap, complete, preview: () => complete(), stop, soundActive }),
    [tap, complete, stop, soundActive],
  );
}
