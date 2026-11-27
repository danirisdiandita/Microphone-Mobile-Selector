export const queryKeys = {
  all: ['microphone'] as const,
  devices: () => [...queryKeys.all, 'devices'] as const,
  inputDevices: () => [...queryKeys.devices(), 'inputs'] as const,
  outputDevices: () => [...queryKeys.devices(), 'outputs'] as const,
  preferredDevice: () => [...queryKeys.all, 'preferred'] as const,
  recording: () => [...queryKeys.all, 'recording'] as const,
  lastRecording: () => [...queryKeys.all, 'last-recording'] as const,
  permission: () => [...queryKeys.all, 'permission'] as const,
  diagnostics: () => [...queryKeys.all, 'diagnostics'] as const,
  // Client-only state written by native events. Kept outside `all` so a broad
  // invalidation can never refetch (and wipe) it.
  local: ['app-local'] as const,
  notice: () => [...queryKeys.local, 'notice'] as const,
  recordingError: () => [...queryKeys.local, 'recording-error'] as const,
};
