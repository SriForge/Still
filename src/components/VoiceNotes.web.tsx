import { Txt } from "./ui";
import React, { PropsWithChildren } from "react";
import { VoiceNote } from "../model";
export const useVoiceCapture = () => ({ busy: false, stop: async () => {} });
export function VoicePlayback({
  note,
}: {
  note: VoiceNote;
  remove: () => Promise<void>;
}) {
  return <Txt>{note.title} · Playback available in the mobile app.</Txt>;
}
export function VoiceNotesProvider({ children }: PropsWithChildren) {
  return <>{children}</>;
}
export default function VoiceNotes() {
  return (
    <Txt style={{ marginTop: 16 }}>
      Voice notes are available in the iOS and Android app. You can write notes
      here in the browser.
    </Txt>
  );
}
