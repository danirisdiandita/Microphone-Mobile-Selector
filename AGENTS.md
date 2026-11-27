# AGENTS.md — MicCheck

Rules for any coding agent working in this repo. `PRD.md` is the source of truth for product scope; this file is the short list of rules that must never be broken. If the two conflict, PRD.md wins. Update this file when a rule changes.

## What this is
MicCheck is an Android-first Expo app that lists microphone inputs, asks Android to use a chosen one for the app's own recordings, checks which input was actually used, shows live levels, records a short test, and helps diagnose USB devices that only show up as outputs.

## Hard scope limits
- Android only. No iOS code paths beyond graceful "unsupported platform" handling.
- No backend, auth, analytics, ads, subscriptions, cloud storage, network calls, database, or permanent recording library.
- No system-wide routing, no direct USB capture or raw USB access, no background recording service, no storage permission.
- Never claim to change another app's microphone. Never claim a device works without hardware evidence.
- Exactly three bottom tabs: Devices (default), Test, Diagnostics. Don't add screens or navigation.

## Stack (do not swap)
- Expo React Native, TypeScript `strict`, Expo Router. Development build only (Expo Go is unsupported).
- UI: `@expo/ui` Jetpack Compose components first, React Native primitives for layout and anything it lacks. Check the installed SDK's real exports before using a component. Do not add another UI kit.
- Async state: TanStack Query v5. No Redux, Zustand, or other state libraries.
- Native: local Expo module in `modules/microphone/` (Kotlin, Expo Modules API) using AudioManager, AudioRecord, AudioDeviceCallback, UsbManager.
- `expo-audio` is for **playback only**. Capture always goes through the custom native recorder.
- Use the package manager already in the repo (check the lockfile). Choose stable, mutually compatible versions. Add no dependency you don't need.

## Architecture rules
- **Screens render; hooks do the work.** Screen files (`app/(tabs)/*.tsx`) must never call native module methods, `useQuery`, `useMutation`, or async service functions directly. They consume named hooks from `src/hooks/`.
- Every async read or write (permissions, device scans, preference changes, recording and playback lifecycle, diagnostics, clipboard) goes through TanStack Query inside a custom hook.
- Query keys live in `src/services/queryKeys.ts`. Invalidate the affected queries after each mutation and on native device or route events.
- Recording and playback mutations: `retry: false`.
- Audio levels and the timer **never** go through Query. Subscribe to native events inside a hook, keep the values in local state, and unsubscribe on unmount.
- The root `app/_layout.tsx` owns the single `QueryClientProvider` (one QueryClient per app lifecycle) and the app-wide device event subscription.
- There is one authoritative native recording session. Never create a second recorder instance per tab or screen.
- Native state is authoritative; the query cache mirrors it. Don't persist device IDs, because Android may change them after a reconnect or reboot.
- Keep `src/services/` thin and strongly typed. Avoid extra abstraction layers.

## Native module rules (`modules/microphone/android`)
- Enumerate with `AudioManager.getDevices(GET_DEVICES_INPUTS / GET_DEVICES_OUTPUTS)`. Register and unregister `AudioDeviceCallback` safely.
- Check the preferred ID against the current input list, then call `AudioRecord.setPreferredDevice` before starting and check its boolean result. `null` means system default.
- Read `getRoutedDevice` only while capturing, and listen for routing changes. Give the initial route time to settle. A preference is not a guarantee, so never report success before the route is confirmed.
- Validate `getMinBufferSize` and recorder initialization. Format: mono PCM 16-bit, 48 kHz first, falling back to 44.1 kHz and then 16 kHz. Report the format actually used.
- Capture on a dedicated worker thread. Handle negative `read()` results, permission revocation, and devices that disappear.
- Stream PCM to a WAV file in app-private cache and fix up the RIFF/data lengths on stop. Never hold the whole recording in memory. Never send raw PCM to JS.
- Compute RMS and peak from normalized PCM, clamp to −60..0 dBFS, and emit level events at about 10–15 Hz.
- Run start, stop, and discard one at a time. `stop` must be idempotent, and the 60 s auto-stop must not race a manual stop. Time with a monotonic clock.
- Release the recorder, thread, stream, and listeners on completion, on error, and on module teardown.
- Every recording event carries a session ID so stale events can be dropped. Errors have stable codes plus readable messages.
- Bluetooth is best effort. No forced SCO, no communication-mode changes, no `setCommunicationDevice`.

## Honesty rules (UI and diagnostics)
- Always show the **preferred** input and the **actual routed** input separately. Before capture, the actual input is "Not verified". A `null` route is "Unknown", not success. Show a warning when the route differs from the request.
- If the selected device disconnects, reset to system default and show a notice. Never present a fallback as the selected device.
- Silence does not prove a hardware fault. Seeing a USB Audio Class device does not prove there is a usable mic. Flag "output-only" only as a *possible* configuration.
- Don't invent a USB-device-to-audio-endpoint mapping unless reliable identifiers support it.
- Never show fabricated or mock device data in production code.
- Copied diagnostic reports exclude serial numbers and other sensitive identifiers. Nothing is ever transmitted over the network.

## Recording behavior
- Ask for microphone permission when the user starts a test. Handle denied and permanently denied, with a link to Settings.
- Recordings stop at 60 s. Stop playback before recording starts. Stop capture when the app goes to the background, the selected device disconnects, or a fatal error occurs, and keep a valid partial recording when possible.
- Keep only one temporary WAV, and replace it only after a new recording has started successfully. Delete it on discard, and clean up stale test files at startup.
- Lock device selection while recording and say why.

## Permissions
- Declare `RECORD_AUDIO` through Expo config or the module manifest. Add Bluetooth permissions only if an implemented API actually needs them, gated by Android version. No USB permission request.

## Design
Linear-inspired look without copying its branding: monochrome surfaces, subtle borders, a muted indigo accent, compact type, minimal shadows. Light and dark follow the system. Use shared semantic theme tokens in `src/theme/`, an 8-point spacing scale, 12 px card radius, touch targets of at least 48 dp, and accessible contrast. No gradients, illustrations, onboarding, or piles of cards. Every async view needs loading, empty, error, and permission-denied states. English only.

## Git workflow (features, chores, bug fixes)
Every feature, chore, or bug fix is done in its own git worktree and then pushed to `dev` automatically, without asking first.

1. **Sync:** `git fetch origin`. If `dev` doesn't exist yet, create it from the default branch and push it with `git push -u origin dev`.
2. **Create the worktree** from the latest `dev`, using a branch prefix that matches the type of work (`feat/`, `chore/`, `fix/`):
   ```bash
   git worktree add ../miccheck-<type>-<slug> -b <type>/<slug> origin/dev
   ```
   Do all the work inside that worktree. Never edit the main checkout directly.
3. **Commit** in small, focused commits using Conventional Commit messages (`feat: …`, `fix: …`, `chore: …`).
4. **Verify** before pushing: run the type check, lint, and tests listed under Working rules. Do not push a branch that fails them.
5. **Bring in the latest dev:** `git fetch origin && git rebase origin/dev`.
   - **If there are conflicts, resolve them yourself.** Keep the intent of both sides, follow the rules in this file, then re-run the checks. Only stop and ask if the two sides truly contradict each other on product behavior.
6. **Push to dev:** `git push origin HEAD:dev`. If the push is rejected because `dev` moved, go back to step 5. Never force-push `dev`.
7. **Clean up** after a successful push: `git worktree remove ../miccheck-<type>-<slug>` and `git branch -d <type>/<slug>`.
8. **Sync the main checkout:** after every git activity (push, rebase, merge, worktree cleanup, branch changes), bring the main checkout (the repo root directory, not a worktree) up to date with `dev`:
   ```bash
   git -C <main-checkout> fetch origin
   git -C <main-checkout> switch dev
   git -C <main-checkout> pull --ff-only origin dev
   ```
   The main checkout always stays on `dev` and matches `origin/dev`. If it has uncommitted changes or can't fast-forward, stop and report instead of discarding anything.
9. Never commit secrets, keystores, `.env` files, or build output (`android/build`, `node_modules`, `.expo`).

## Working rules
- Look at the repo before changing it. Build complete features; leave no scaffolding, placeholder screens, mock devices, or TODO stubs in core paths.
- Before calling work done, run the TypeScript check (`npx tsc --noEmit`), lint, relevant tests, and an Android build (`npx expo run:android`) when the toolchain is available. Fix failures you caused.
- Unit test the pure logic: device mapping, RMS/dBFS conversion, query-key helpers, diagnostic formatting, and WAV header writing.
- Report results honestly: actual command output, what wasn't verified (especially behavior that needs real hardware), and blockers. Emulators cannot prove USB mic compatibility.
- Keep `README.md` current: setup, exact install and build commands, permission behavior, architecture, and limitations.
