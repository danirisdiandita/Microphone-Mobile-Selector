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
};
