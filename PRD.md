# MicCheck — Product Requirements Document

## 1. Agent instructions
Implement a complete, runnable Android-first MVP in one pass. Inspect the existing repository before making changes; if empty, initialize an Expo TypeScript project. Use compatible stable package versions and the package manager already present. Do not stop at scaffolding, mock devices, placeholder screens, or TODO implementations. Build and test what the environment permits; report any unverified hardware behavior or build blockers honestly.

## 2. Product overview
MicCheck is a local microphone discovery, selection, recording and diagnostics utility. It helps users determine whether Android recognizes an external USB microphone as an input, whether the selected microphone is actually used, and whether it captures audible sound.

### Goals
- Enumerate Android audio input devices and detect connection changes.
- Request a preferred microphone for the app's own recording session.
- Verify the actual routed input while recording.
- Display live input levels and record/play back a short test.
- Diagnose USB devices that appear as output only.

### Non-goals
No backend, authentication, analytics, cloud storage, ads, subscriptions, audio editing, permanent recording library, system-wide audio routing, direct USB audio driver, or iOS implementation in this MVP. Never claim to override another app's microphone selection.

## 3. Technology stack
- Expo React Native, TypeScript strict mode, Expo Router with three bottom tabs.
- `@expo/ui` Jetpack Compose components on Android as the primary UI library; use React Native primitives for layouts and unsupported controls. Verify the installed SDK's actual component exports and APIs. Do not introduce another UI kit.
- TanStack Query v5 for asynchronous reads, mutations and cache invalidation.
- Local Expo module using Expo Modules API and Kotlin.
- Android AudioManager, AudioRecord, AudioDeviceCallback, UsbManager.
- `expo-audio` for test recording playback only; use the custom native recorder for capture so routing is controllable.
- Expo development build; Expo Go is not supported.
- No Redux, Zustand, database, or unnecessary abstraction layers.

## 4. Design system
Use Linear-inspired visual language, not copied branding: restrained monochrome surfaces, subtle borders, muted indigo accent, compact typography, generous spacing, minimal shadows and clear hierarchy. Support system light/dark appearance. Use native Expo UI controls where available, with shared semantic theme tokens. Use an 8-point spacing system, 12px card radius, accessible contrast and minimum 48dp touch targets. Avoid gradients, excessive cards, decorative illustrations and onboarding. Include loading, empty, error and permission-denied states. Keep text in English for MVP.

## 5. Navigation and screens
Exactly three bottom tabs: Devices, Test, Diagnostics. No additional navigation unless required for a native permission/settings action.

### 5.1 Devices (default)
- Header: MicCheck and refresh action.
- List all available input devices with product name, type, and selected indicator. Include System default option.
- Device types: built-in, USB device/headset, wired headset, Bluetooth and other/unknown.
- Automatically refresh on connect/disconnect and app foreground.
- Selection applies to the next recording session; disable changes during recording and explain why.
- Distinguish preferred input from actual routed input. Before capture, show actual route as Not verified.
- If selected device disconnects, reset preference to system default and show a notice. Never silently report a fallback as the selected device.

### 5.2 Test
- Display selected input and actual routed input separately.
- Request microphone permission when user starts testing.
- Start/stop recording, elapsed timer, live RMS meter in dBFS and peak indicator. Silence is not proof of a hardware fault.
- Capture up to 60 seconds; auto-stop at limit. Use mono PCM 16-bit, prefer 48 kHz with 44.1/16 kHz fallback if initialization fails; report actual format.
- Save one temporary WAV recording, allow playback/stop and discard. Replace previous recording only when a new recording starts successfully. Delete temporary files on discard and clean stale test files at startup.
- Stop playback before recording. Stop capture on app background, selected device disconnect or fatal capture error. Finalize valid partial recordings when possible.
- Show routing mismatch warning if actual route differs from requested input; if route is null, show Unknown, not success.

### 5.3 Diagnostics
- Show Android version, microphone permission, USB audio routing status only if reliably available, recording state, preferred and actual route, sample rate and last native error.
- List Android audio input and output endpoints separately, plus attached USB devices from UsbManager (name if available, vendor ID, product ID, interface classes where accessible).
- Explain USB Audio Class detection is not proof that Android exposes a usable microphone. Do not claim an exact USB-to-audio-endpoint mapping unless supported by reliable identifiers.
- Flag USB output endpoints without corresponding exposed USB input as a possible output-only configuration, not a definitive hardware diagnosis.
- Provide Refresh and Copy diagnostic report. Exclude hardware serial numbers and sensitive identifiers from copied reports. No network transmission.

## 6. Architecture and coding rules
All screen-level business logic and asynchronous operations must be encapsulated in named custom hooks. Screens consume hooks and render UI; never call native module methods, useQuery, useMutation or raw async service functions directly in screens. Use TanStack Query inside custom hooks for every asynchronous read/write operation, including permissions, device scans, preference changes, recording lifecycle, playback lifecycle, diagnostics and clipboard actions. Use shared query keys and invalidate affected queries after mutations and native device/route events. Disable automatic mutation retries for recording and playback. Do not poll audio samples through Query: use native event subscriptions inside a custom hook, local state for meter/timer and cleanup on unmount. Pure presentation state may use React state. Maintain a single authoritative native recording session; no duplicated recorder instances across tabs.

Suggested layout (adapt to existing Expo Router conventions):

```text
app/
  _layout.tsx
  (tabs)/
    _layout.tsx
    index.tsx
    test.tsx
    diagnostics.tsx
src/
  components/
  hooks/
    useMicrophoneDevices.ts
    usePreferredMicrophone.ts
    useMicrophonePermission.ts
    useRecording.ts
    useAudioLevel.ts
    usePlayback.ts
    useDiagnostics.ts
    useDeviceEvents.ts
  services/
    microphone.ts
    queryKeys.ts
  theme/
  types/
modules/
  microphone/
    android/
    src/
    expo-module.config.json
```

Root layout owns QueryClientProvider and app-wide event subscription. Create one QueryClient per app lifecycle. Keep services thin and strongly typed. Use query cache for device lists, preferred device and recording snapshots; native state is authoritative. Avoid persistent storage for device IDs because Android IDs may change after reconnection or reboot.

## 7. Native module contract
Implement a local Kotlin Expo module with a typed TypeScript wrapper. Suggested API (names may be adjusted consistently):

```ts
interface AudioDevice {
  id: number;
  name: string;
  type: number;
  typeLabel: string;
  isSource: boolean;
  isSink: boolean;
}
interface RecordingSnapshot {
  status: 'idle' | 'recording' | 'stopping';
  preferredDeviceId: number | null;
  routedDevice: AudioDevice | null;
  sampleRate: number | null;
}
interface RecordingResult {
  uri: string;
  durationMs: number;
  sampleRate: number;
  bytes: number;
}
interface MicrophoneModule {
  getDevices(): Promise<AudioDevice[]>;
  getPreferredDevice(): Promise<number | null>;
  setPreferredDevice(id: number | null): Promise<void>;
  getRecordingState(): Promise<RecordingSnapshot>;
  startRecording(): Promise<RecordingSnapshot>;
  stopRecording(): Promise<RecordingResult | null>;
  discardRecording(): Promise<void>;
  getDiagnostics(): Promise<DiagnosticsReport>;
}
```

Define DiagnosticsReport and all event payload types in the implementation. Events: onDevicesChanged, onRouteChanged, onAudioLevel (rmsDbfs, peakDbfs), onRecordingStateChanged, onRecordingFinished, onRecordingError. Include a recording session ID in recording events to reject stale events. Emit meter updates at approximately 10–15 Hz; never send raw PCM to JS.

### Native implementation requirements
- Enumerate using AudioManager.getDevices(GET_DEVICES_INPUTS/OUTPUTS). Register/unregister AudioDeviceCallback safely.
- Resolve preferred device ID against the current input list. Use AudioRecord.setPreferredDevice before starting capture; check its boolean result. Null means system default.
- Use AudioRecord.getRoutedDevice only during active capture and register routing-change listeners. Routing preference is not a guarantee; allow time for initial route establishment without falsely reporting success.
- Use AudioRecord.getMinBufferSize and validate initialization. Capture on a dedicated worker thread, not the UI thread. Handle negative read results, permission revocation, and unavailable devices.
- Calculate RMS and peak from normalized PCM; clamp meter to -60..0 dBFS. Stream PCM to a temporary WAV file, finalize RIFF/data lengths on stop, expose a playable local file URI. Do not accumulate the entire recording in memory.
- Serialize start/stop/discard operations; make stop idempotent. Release recorder, thread, stream and listeners on completion, error and module teardown. Ensure automatic stop and manual stop cannot race.
- Use a native monotonic clock for duration and 60-second limit. Report typed errors with stable codes and human-readable messages.
- Respect Android audio routing policies. Bluetooth input support is best-effort; no forced SCO routing or communication-mode changes in MVP. Do not use setCommunicationDevice as a substitute for media capture routing.

## 8. Permissions and privacy
Declare RECORD_AUDIO in Android manifest using Expo configuration/module manifest as appropriate. Request at point of use, handle denied and permanently denied states with a Settings action. Add Bluetooth permissions only if the implemented APIs actually require them; gate by Android version. UsbManager enumeration does not justify requesting raw USB access; no direct USB capture. No background recording service, storage permission, internet-dependent feature or external upload. Store audio in app-private cache. Clearly indicate recording in progress.

## 9. Error handling
Handle permission denied, unsupported input, device disconnected, preferred route rejected, actual route mismatch, unknown route, recorder initialization failure, read failure, silence, playback failure and unsupported platform. Never crash or display fabricated device data. Show actionable messages and allow retry. If routing fails but recording is possible, label actual input clearly; do not imply the requested microphone worked.

## 10. Acceptance criteria
- Exactly three functional tabs with consistent Linear-inspired UI and light/dark support.
- Real Android input/output enumeration; refresh and hot-plug updates work.
- User can select system default or a currently available input.
- Actual route is verified during capture, and mismatch/unknown states are visible.
- Live meter responds to actual PCM; silence remains near floor.
- Recording produces playable WAV, stops at 60 seconds, and supports discard.
- Disconnect/background/error stops capture safely; repeated start/stop does not leak resources.
- Diagnostics report can be copied and distinguishes USB presence from audio input availability.
- No direct asynchronous/native calls or TanStack Query calls in screen components.
- TypeScript checks and lint pass; Android development build compiles where toolchain is available.

## 11. Verification plan
Unit test pure device mapping, RMS conversion, query-key helpers and diagnostic formatting where practical. Test native WAV headers and lifecycle behavior where feasible. On a physical Android phone, test built-in mic, USB mic/headset, output-only USB adapter if available, permission denial, disconnect during recording, backgrounding, rapid repeated start/stop and playback. Emulator tests cannot establish real USB microphone compatibility. Specifically test Fantech Leviosa on an Infinix Android device if available; do not claim compatibility without hardware evidence.

## 12. Delivery checklist
- Complete source code, local native module and Expo configuration.
- README with setup, exact install/build commands (including `npx expo run:android`), permission behavior, architecture and limitations.
- Run TypeScript check, lint, relevant tests and Android build when available. Fix failures caused by implementation.
- Provide concise final report listing implemented features, actual command results, remaining blockers and manual hardware tests required.
- No mock data in production paths, no unfinished core features, no unnecessary dependencies.
