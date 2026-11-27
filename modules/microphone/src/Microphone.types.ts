export type DeviceKind = 'builtin' | 'usb' | 'wired' | 'bluetooth' | 'other';

export type AudioDevice = {
  id: number;
  name: string;
  type: number;
  typeLabel: string;
  kind: DeviceKind;
  isSource: boolean;
  isSink: boolean;
};

export type RecordingStatus = 'idle' | 'starting' | 'recording' | 'stopping';

/**
 * Native truth about the single recording session.
 * `routedDevice` is only populated while capturing, after Android reports a route.
 * `routeSettled` turns true once the initial route-establishment window has elapsed,
 * so a null `routedDevice` before that means "still establishing", after it means "unknown".
 */
export type RecordingSnapshot = {
  sessionId: number | null;
  status: RecordingStatus;
  preferredDeviceId: number | null;
  preferredDeviceAccepted: boolean | null;
  routedDevice: AudioDevice | null;
  routeSettled: boolean;
  sampleRate: number | null;
  elapsedMs: number;
  maxDurationMs: number;
};

export type RecordingResult = {
  sessionId: number;
  uri: string;
  durationMs: number;
  sampleRate: number;
  bytes: number;
  stopReason: StopReason;
};

export type StopReason =
  | 'user'
  | 'max-duration'
  | 'background'
  | 'device-disconnected'
  | 'error';

export type MicrophoneErrorCode =
  | 'E_PERMISSION_DENIED'
  | 'E_DEVICE_NOT_FOUND'
  | 'E_PREFERRED_ROUTE_REJECTED'
  | 'E_RECORDER_INIT_FAILED'
  | 'E_READ_FAILED'
  | 'E_FILE_IO'
  | 'E_ALREADY_RECORDING'
  | 'E_BUSY'
  | 'E_UNSUPPORTED_PLATFORM';

export type NativeError = {
  code: MicrophoneErrorCode;
  message: string;
  atMs: number;
};

export type UsbDeviceInfo = {
  name: string | null;
  vendorId: number;
  productId: number;
  interfaceClasses: number[];
  hasAudioClass: boolean;
};

export type DiagnosticsReport = {
  androidRelease: string;
  sdkInt: number;
  manufacturer: string;
  model: string;
  microphonePermission: 'granted' | 'denied';
  hasUsbHostFeature: boolean;
  hasMicrophoneFeature: boolean;
  recording: RecordingSnapshot;
  inputs: AudioDevice[];
  outputs: AudioDevice[];
  usbDevices: UsbDeviceInfo[];
  lastError: NativeError | null;
};

export type DevicesChangedEvent = { inputs: AudioDevice[]; outputs: AudioDevice[] };
export type PreferenceResetEvent = { previousDevice: AudioDevice | null };
export type RouteChangedEvent = { sessionId: number; routedDevice: AudioDevice | null; routeSettled: boolean };
export type AudioLevelEvent = { sessionId: number; rmsDbfs: number; peakDbfs: number; elapsedMs: number };
export type RecordingStateChangedEvent = { snapshot: RecordingSnapshot };
export type RecordingFinishedEvent = { result: RecordingResult };
export type RecordingErrorEvent = { sessionId: number | null; error: NativeError };

export type MicrophoneModuleEvents = {
  onDevicesChanged: (event: DevicesChangedEvent) => void;
  onPreferenceReset: (event: PreferenceResetEvent) => void;
  onRouteChanged: (event: RouteChangedEvent) => void;
  onAudioLevel: (event: AudioLevelEvent) => void;
  onRecordingStateChanged: (event: RecordingStateChangedEvent) => void;
  onRecordingFinished: (event: RecordingFinishedEvent) => void;
  onRecordingError: (event: RecordingErrorEvent) => void;
};
