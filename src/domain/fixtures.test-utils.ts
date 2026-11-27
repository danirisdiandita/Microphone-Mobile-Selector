import type { AudioDevice, DiagnosticsReport, RecordingSnapshot } from '../../modules/microphone';

export function device(overrides: Partial<AudioDevice> & Pick<AudioDevice, 'id' | 'name'>): AudioDevice {
  return { type: 15, typeLabel: 'Built-in microphone', kind: 'builtin', isSource: true, isSink: false, ...overrides };
}

export const builtin = device({ id: 1, name: 'Pixel mic' });
export const usbMic = device({ id: 7, name: 'Blue Yeti', kind: 'usb', type: 11, typeLabel: 'USB device' });
export const usbDac = device({ id: 9, name: 'Apple USB-C Adapter', kind: 'usb', type: 11, typeLabel: 'USB device', isSource: false, isSink: true });

export function snapshot(overrides: Partial<RecordingSnapshot> = {}): RecordingSnapshot {
  return {
    sessionId: 3,
    status: 'recording',
    preferredDeviceId: null,
    preferredDeviceAccepted: null,
    routedDevice: null,
    routeSettled: false,
    sampleRate: 48000,
    elapsedMs: 1200,
    maxDurationMs: 60000,
    ...overrides,
  };
}

export function report(overrides: Partial<DiagnosticsReport> = {}): DiagnosticsReport {
  return {
    androidRelease: '15',
    sdkInt: 35,
    manufacturer: 'Google',
    model: 'Pixel 8',
    microphonePermission: 'granted',
    hasUsbHostFeature: true,
    hasMicrophoneFeature: true,
    recording: snapshot({ status: 'idle', sessionId: null, sampleRate: null }),
    inputs: [builtin],
    outputs: [],
    usbDevices: [],
    lastError: null,
    ...overrides,
  };
}
