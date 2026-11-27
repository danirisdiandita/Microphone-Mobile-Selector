# MicCheck

MicCheck is an Android app that tells you whether your phone can use an external microphone. It lists every audio input Android exposes, asks Android to record from the one you pick, and then reports which input Android actually used. A live meter and a short WAV recording let you hear what the microphone captured.

It is built for one common problem. You plug in a USB microphone, and nothing seems to work. MicCheck shows whether Android sees the device as an input, as an output only, or not at all.

MicCheck works offline. It has no account, no analytics, and no uploads. Recordings stay in the app's private cache and are deleted when you discard them or start a new one.

## What the app does

The app has three tabs.

- **Devices** lists **System default** and every input Android reports, with its name and type. Pick one to make it the preferred input for the next test. The list refreshes on hot-plug and when the app returns to the foreground. If the selected device disconnects, MicCheck switches back to System default and says so.
- **Test** records up to 60 seconds of mono 16-bit PCM. It tries 48 kHz first, then 44.1 kHz, then 16 kHz, and shows the rate it got. It shows the input you selected next to the input Android routed, and warns when they differ or when Android reports no route. The meter shows RMS and peak in dBFS. After a recording you can play it back or discard it.
- **Diagnostics** shows the Android version, the microphone permission, USB host support, the recording state, and the last native error. It lists input endpoints, output endpoints, and attached USB devices with vendor ID, product ID, and interface classes. It flags a USB output that has no matching USB input as a possible output-only configuration. **Copy report** puts a plain-text report on the clipboard. The report has no serial numbers.

## Limits

- **Android only.** iOS, web, and Expo Go show an "unsupported platform" state. The app needs a development build or the APK below.
- **Your choice applies only to MicCheck.** It cannot change which microphone another app uses.
- **A preferred input is a request.** Android can route a different input. The Test tab shows what Android used, and shows **Unknown** when Android does not say.
- **USB Audio Class does not mean a usable microphone.** Diagnostics shows USB devices and audio endpoints separately. It does not claim that a given USB device maps to a given endpoint.
- **Silence does not prove a fault.** A quiet meter can also mean a muted device, the Android 12+ microphone privacy toggle, or a different routed input.
- **Bluetooth input is best effort.** MicCheck does not force SCO or communication mode.
- **Device IDs are not saved.** Android can change them after a reconnect or reboot, so the preference lives in memory only.

## Requirements

- Node.js 20 or later (tested with 22.14) and npm
- JDK 17
- Android SDK with platform 37 and build-tools, at `$ANDROID_HOME` (default `~/Android/Sdk`)
- An Android 7.0 (API 24) or later phone with USB debugging, or an emulator

## Build an APK

To build an installable APK, run the build script from the repository root:

```bash
bash scripts/build-apk.sh
```

The script checks for Node and JDK 17, sets `android/local.properties`, runs `npm ci` if `node_modules` is missing, runs `npx expo prebuild --platform android` if `android/` is missing, and then runs Gradle. It copies the result to `build-output/miccheck-release-1.0.0.apk`.

| Command | Result |
| --- | --- |
| `bash scripts/build-apk.sh` | Release APK, R8-minified, with the JS bundle inside. |
| `bash scripts/build-apk.sh --debug` | Debug APK. It loads JS from Metro, so run `npx expo start` too. |
| `bash scripts/build-apk.sh --clean` | Regenerates `android/` with `expo prebuild --clean` first. |

`npm run build:apk` runs the same script.

> [!WARNING]
> The release APK is signed with the debug keystore that `expo prebuild` generates. Use it to install on test devices. Do not upload it to the Play Store.

To install the APK on a connected phone:

```bash
adb install -r build-output/miccheck-release-1.0.0.apk
```

## Develop

1. Install dependencies:

   ```bash
   npm install
   ```

2. Build and run the development build on a connected phone or emulator:

   ```bash
   npx expo run:android
   ```

3. After the first build, start Metro on its own:

   ```bash
   npx expo start --dev-client
   ```

Expo Go does not work. The app has a local native module, so it needs a development build.

### Checks

Run these before you commit:

```bash
npx tsc --noEmit   # type check
npx expo lint      # lint, including the screen import rule
npx jest           # unit tests for src/domain and query keys
```

The native module has its own JVM tests. Run them after `npx expo prebuild --platform android`:

```bash
cd android && ./gradlew :microphone:testDebugUnitTest :microphone:lintDebug
```

## Permissions

MicCheck asks for `RECORD_AUDIO` when you first press **Start test**, not at launch. If you deny it, the Test tab offers **Allow and start**. If Android stops showing the prompt, the tab shows **Open Settings** instead.

`app.json` blocks the storage, overlay, and foreground-service permissions that Expo and `expo-audio` add by default. The APK keeps `INTERNET` because the development build uses it to reach Metro. The app makes no network requests.

MicCheck does not request USB permission. It reads the USB device list only to show what is attached.

## Architecture

```text
src/app/              Expo Router screens. Three tabs, rendering only.
src/hooks/            Every async operation, via TanStack Query.
src/domain/           Pure logic: route status, meter math, report text, error messages.
src/services/         Thin typed wrappers over the native module and expo-audio.
src/components/       UI pieces. Compose controls from @expo/ui inside Host.
src/theme/            Light and dark tokens.
modules/microphone/   Local Expo module: Kotlin on Android, typed TS wrapper.
scripts/build-apk.sh  APK build.
```

### Screens render, hooks do the work

Screens import only from `src/hooks`, `src/components`, and `src/theme`. An ESLint `no-restricted-imports` rule on `src/app/**` fails the lint if a screen imports TanStack Query, `expo-audio`, `expo-clipboard`, the native module, `src/services`, or `src/domain`.

Each hook wraps its reads and writes in TanStack Query. The keys live in `src/services/queryKeys.ts`. Recording and playback mutations do not retry. The root layout creates one `QueryClient` and mounts `useDeviceEvents` once. That hook turns native events into cache updates and drops events from older recording sessions.

Meter levels do not go through Query. `useAudioLevel` subscribes to `onAudioLevel` and keeps the values in local state.

### The route status is one value

`deriveRouteStatus` in `src/domain/routeStatus.ts` turns the native snapshot into one of seven states: `not-verified`, `establishing`, `match`, `mismatch`, `default-route`, `unknown`, or `rejected`. The UI switches on that state. Only `match` displays as success.

### The native module owns the recording

`modules/microphone/android` holds the Kotlin module. One control thread owns all state, and every JS call, device callback, and routing callback is posted to it. That keeps start, stop, discard, and device changes in order without locks.

- The recorder is a sealed state machine: `Idle`, `Starting`, `Recording`, `Stopping`.
- A worker thread reads PCM, streams it to a WAV file, and computes RMS and peak. It sends levels about 12 times a second. Raw PCM never goes to JS.
- Every stop goes through one function with a reason: user, the 60-second limit, app background, device disconnect, or error. A repeated or late stop does nothing.
- `AudioRecord.setPreferredDevice` runs before capture starts, and the module reports whether Android accepted it. `getRoutedDevice` and the routing listener report the actual input. The route counts as settled after 750 ms.
- A new recording replaces the old file only after capture starts. Stale files are deleted when the module loads.

### Native API

`modules/microphone/src/Microphone.types.ts` is the contract between Kotlin and TypeScript.

| Method | Returns |
| --- | --- |
| `getInputDevices()`, `getOutputDevices()` | `AudioDevice[]` |
| `getPreferredDevice()` | `number \| null` |
| `setPreferredDevice(id \| null)` | Rejects with `E_BUSY` while recording, `E_DEVICE_NOT_FOUND` for an unknown ID. |
| `getRecordingState()` | `RecordingSnapshot` |
| `startRecording()` | `RecordingSnapshot` |
| `stopRecording()` | `RecordingResult \| null` |
| `discardRecording()` | Deletes the last recording. |
| `getLastRecording()` | `RecordingResult \| null` |
| `getDiagnostics()` | `DiagnosticsReport` |

Events: `onDevicesChanged`, `onPreferenceReset`, `onRouteChanged`, `onAudioLevel`, `onRecordingStateChanged`, `onRecordingFinished`, `onRecordingError`. Each recording event carries a `sessionId`.

## Test on hardware

An emulator cannot show whether a USB microphone works. On a physical phone, test these cases:

1. The built-in microphone, with System default and with the built-in input selected.
2. A USB microphone or headset. Check that it appears under Devices and that Test shows a match.
3. A USB adapter that only exposes output, if you have one. Diagnostics should flag it.
4. Denying the permission once, and denying it permanently.
5. Unplugging the selected device during a recording.
6. Moving the app to the background during a recording.
7. Pressing start and stop quickly several times.
8. Playing back and discarding a recording.

The Fantech Leviosa on an Infinix phone is the first target device. It has not been tested yet.
