# Still — Focus & Flow

Still is a calm Pomodoro companion for iOS and Android, built with Expo SDK 58, React Native, TypeScript, and Expo Router. A browser preview shares the same screens and local domain logic.

## Current development workflow

Continue development and review in the local preview first. Do not create additional APK previews or cloud builds as routine milestones. Complete the agreed features, test the browser-supported flows here, and resolve defects before preparing Google Play or App Store distribution. AI remains deferred.

The existing APK links below are historical build records, not the current testing workflow. Browser testing covers screens, themes, tasks, timers, text notes, progress, and text-only backup/restore. Native voice capture, audio backup/restore, OS notifications, background behavior, and device accessibility still need native verification before a store release. Remaining release preparation includes final app icons, store screenshots/listing copy, privacy disclosures, and the target store accounts/configuration.

## Run locally

Use a recent Node.js release with native TypeScript stripping support (Node 22.18+; this workspace uses Node 26) and npm.

```sh
npm ci
npm start
```

For the browser preview:

```sh
npm run web
```

For the exported preview, including direct screen refreshes:

```sh
npm run export
npm run preview
```

The local preview runs at `http://localhost:8083`.

A compatible Expo Go client can preview supported modules. Use a native development build to verify app-specific plugin configuration, the bundled notification chime, and platform behavior. The web preview does not schedule native reminders or provide device haptics.

## The twelve features

1. **Refined visual design:** coordinated light, dark, and system themes; consistent icons; gentle transitions; scalable text; accessibility labels; system-aware reduced motion.
2. **Optional first-session setup:** choose a focus duration and daily intention, or skip and start immediately. No account required.
3. **Daily intentions:** select up to three priorities and a realistic session goal. Unfinished priorities carry into the next day's plan.
4. **Useful tasks:** session estimates, completed-session counts, small checklist steps, and a selected task for the next focus session.
5. **Flexible sessions:** 10-, 25-, and 50-minute presets, custom durations, pause/resume/reset, and manually started focus and break sessions.
6. **Immersive focus:** a simplified timer view with optional completion chimes and haptic feedback.
7. **Distraction inbox:** capture a thought during focus, review it later, mark it handled, or turn it into a task.
8. **Restful breaks:** optional stretch, water, and eye-rest prompts; a longer break after four completed focus sessions.
9. **Completion ritual:** acknowledge the finished session, optionally complete its task, and record a feeling or short reflection.
10. **Useful progress:** today's focus time and completed tasks, a selectable seven-day chart, recorded intentions versus completed sessions, observed timing patterns, and an editable focus journal.
11. **Encouraging consistency:** weekly activity, welcoming return messages, and cumulative milestones that do not disappear after missed days.
12. **Personal reminders:** optional session-end alerts and routine reminders on chosen days/times, with a snooze-until-tomorrow option and easy disable controls.

The next session always starts manually. Leaving the app unattended never starts a chain of sessions or records unperformed work. Session task attribution is captured when focus begins, so changing or deleting the current task does not rewrite a completed session's title. Duration changes apply to future sessions when a timer has already started.

## Local data and privacy

Tasks, plans, session history, reflections, thoughts, settings, and the timer are stored on the device with AsyncStorage. There is no account, server, analytics collection, or automatic cloud backup in this version. You can export and restore a user-controlled backup from You → Backup & restore. Removing the app or clearing its storage can erase this data. In the browser, data belongs to that browser and origin; a different browser or port has separate storage.

The app reads the existing `still.pomodoro.v1` data and migrates it to the validated v2 model. Existing tasks and completed sessions are preserved; migration does not invent past daily goals or completion dates that were never recorded.

Timer recovery uses an absolute deadline, so the displayed time reconciles when the app returns from the background or relaunches. Completion is recorded once; the following break or focus session waits for the user to start it.

## Native reminders and sound

Enable alerts from **You** only when wanted. The native permission request happens when enabling the feature. OS notification permissions, battery policies, silent modes, and platform scheduling rules affect delivery; verify these on physical iOS and Android devices.

Routine reminders use a rolling queue of the next **56 occurrences** on the selected local weekdays and time. The queue is replenished on foreground/open and when reminder settings change. Snoozing postpones occurrences until the selected time; it does not queue missed reminders for later delivery. If the app is not reopened after its queue runs out, routine reminders stop until it is reopened.

The app cancels only its own namespaced scheduled notifications. Session alerts and routine reminders use separate scheduling paths. `assets/marimba_mellow_8sec.wav` is bundled for foreground playback and native notification sounds. The `expo-audio` plugin enables microphone permission for voice notes while keeping background recording/playback disabled. Permission is requested only when Record is pressed. Native plugin changes require rebuilding the native app.

## Project structure

- `src/app/`: Expo Router routes. `_layout.tsx` provides the app shell; `index.tsx`, `tasks.tsx`, `progress.tsx`, and `settings.tsx` implement Focus, Plan, Reflect, and You.
- `src/components/`: shared themed controls, onboarding, and completion UI.
- `src/model.ts`: pure domain types, reducer, data validation/migration, deadline-based timer logic, daily plans, and progress calculations.
- `src/store.tsx`: shared app context, persistence, lifecycle recovery, theme selection, and service synchronization.
- `src/services.ts`: namespaced native notification permissions and scheduling.
- `src/useFeedback.ts`: foreground chime playback and haptic feedback.
- `src/theme.ts`: light/dark palette tokens.
- `src/*.test.mjs`: domain and scheduling tests runnable with Node.
- `app.json`: Expo configuration and native plugins. Native projects are generated; do not create or edit `ios/` or `android/` by hand.

## Checks

```sh
npm test
npm run typecheck
npm run lint
npx expo export --platform all
```

The export command checks JavaScript bundling for iOS, Android, and web; it does **not** create signed installable mobile apps. Browser checks and code tests do not verify notification delivery, device haptics, background OS behavior, or physical-device accessibility. Physical-device verification and store distribution remain separate steps.

## Build for devices with Expo / EAS

Use an Expo account and configure your own application identifiers in `app.json`. For a development client:

```sh
npx expo install expo-dev-client
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios
```

Ensure the generated `eas.json` development profile includes `"developmentClient": true` and `"distribution": "internal"`. Follow the CLI prompts for signing and iOS device registration, install the resulting development build, then connect it with:

```sh
npx expo start --dev-client
```

For store builds, configure the production profile, store artwork/icons, unique bundle/package identifiers, and the appropriate Apple/Google credentials before running:

```sh
npx eas-cli@latest build --profile production --platform all
```

These are setup instructions, not a claim that a cloud build or app-store submission has been performed. See the official [Expo build setup guide](https://docs.expo.dev/build/setup/) for account, signing, and build requirements.

## Focus notes and voice recordings

Capture a note beside the timer opens a large editor in focus, breaks, and immersive mode. Text and native voice notes appear together in Plan → Notes inbox, with filters, titles, text editing, handled status, and task/session context. Voice playback and confirmed deletion are available in the native inbox. Recordings are stored in the app document directory with a local index, stop after two minutes, and attempt to save when the app backgrounds. Storage failures expose Retry save. Browser preview supports text notes only. No transcription or AI service is used. Rebuild the native app for the microphone permission changes, and verify permission denial, recording, playback, interruptions, background save, and relaunch on physical devices.

## Enhancement pass — November 22, 2026

- Focus notes keep a local draft across navigation and relaunch. Active timers show their expected finish time; stopping an in-progress session requires a second tap.
- Tasks can be renamed without changing the names captured by existing sessions. Plan and Thought inbox support text search; the inbox can hide handled thoughts.
- The journal supports task/reflection search and filtering to the selected chart day.
- Settings show a readable routine-reminder schedule. Onboarding explains local storage and optional microphone access.
- The voice recorder now lives above the route screens so navigation can stop and save it before disposal. Recording uses a native two-minute cap; playback is hidden during capture and storage operations. The unified inbox initially shows fifteen notes, with Show more.
- `eas.json` includes an Android `preview` APK profile and a production profile. The preview is a standalone app, not a development client. The cloud project is linked to `avadha/still-pomodoro`. To create another preview, run `npx eas-cli@latest build --platform android --profile preview`.

Physical-device testing remains necessary for audio interruption, permission denial, recording completion, app-background save, and notification delivery. A signed Android preview APK is now available; physical-device verification remains pending.

## Previous Android 2.0 preview — verified November 26, 2026

Expo reports build `d409a101-ded1-483e-8491-67c1d76d35af` as FINISHED in the avadha organization.

- [Installable Android APK](https://expo.dev/artifacts/eas/_6cAF4bI6KWsgavjp-v8dRMbfV8F5YwOrQ5ucsr1JOg.apk)
- [Build details](https://expo.dev/accounts/avadha/projects/still-pomodoro/builds/d409a101-ded1-483e-8491-67c1d76d35af)

Open the APK link on an Android phone and install the preview. This standalone preview does not need Expo Go or a running development server. Test a short focus session, notification delivery with the screen locked, note draft recovery after reopening, microphone permission denial and grant, recording/playback, recording while navigating away, and both light and dark themes. Build success is not physical-device test completion. No store submission has been performed.

## Still 2.1 — backup, inbox, and quick capture

- **Capture:** the button beside the timer opens a themed sheet. Text drafts remain on-device; recording stays native-only. New text and voice notes capture the current task/session link.
- **Notes inbox:** Plan combines text and voice notes, newest first. Filter by type, search title/text/linked task, rename recordings, edit text notes, mark handled, and return to a linked task.
- **Export:** You → Backup & restore produces a JSON file containing app data and embedded audio. Missing audio or a backup above 40 MB fails rather than producing a partial backup. The native share sheet lets the user choose a destination; web downloads a text-only backup.
- **Restore:** select a file, inspect its counts, then Merge or explicitly confirm Replace. Merge keeps existing versions of duplicate IDs and current settings. Replace uses backed-up settings but turns alerts/reminders off. Neither mode resumes an old timer; restore is blocked during active/paused sessions or unsaved recording work. Audio is staged under new device-local filenames; staging files are removed if the state commit fails.
- Backups are not encrypted. A successful share-sheet handoff does not prove the user saved the file. Native share copies remain in app cache so share targets can read asynchronously. Replaced old recording files are retained rather than deleted during restore; they are not referenced by the restored library.
- Web rejects restoring a backup containing audio and directs the user to mobile, preventing silent loss. A native rebuild is required for the added picker/sharing modules.

Validation: lint, TypeScript, and 40 tests pass. Browser capture → save → inbox → edit, plus export → file selection → preview → merge restore were exercised. Native microphone, sharing destinations, and audio restore still require physical-device testing.

## Android 2.1 preview — verified November 27, 2026

Expo reports build `38e119b1-d448-4fab-b51d-f1bcfc92b2a1` as FINISHED under `avadha/still-pomodoro`, version 2.1.0, Android version code 2.

- [Install Still 2.1 APK](https://expo.dev/artifacts/eas/BmPMgukSa2opVQixck37BGgnPrr4A76lrAnbsM5ZfFE.apk)
- [Build details](https://expo.dev/accounts/avadha/projects/still-pomodoro/builds/38e119b1-d448-4fab-b51d-f1bcfc92b2a1)

Install over the existing preview to retain its app data; do not uninstall first. This standalone APK does not require Expo Go. On a physical phone, verify upgrading with existing notes, microphone denial/grant, recording and playback, background save, exporting to a chosen destination, and restoring a backup containing audio. No store submission has been performed.

## Approved completion sound — November 27, 2026

Mellow Marimba is the approved eight-second completion sound. The runtime asset `assets/marimba_mellow_8sec.wav` is an exact copy of `sound-auditions/marimba-reference/marimba-mellow-start-8sec.wav`, recreated from the original Universfield Marimba Ringtone recording and the previously approved edit: lower pitch, softened bright tones, a 1.7-second fade-in, and a 2.4-second fade-out beginning at 5.6 seconds. The original source is https://pixabay.com/sound-effects/musical-marimba-ringtone-487903/.

Foreground playback, the preview, and native notification configuration use the same file. Android uses a new sound channel because existing channel sounds cannot be updated in place. Existing sound opt-out settings are preserved. Reload Expo Go for foreground preview; custom background notification audio requires a rebuilt native app. No cloud build was requested or started for this change.
