import type { MicrophoneErrorCode } from '../../modules/microphone';

export type AppErrorCode = MicrophoneErrorCode | 'E_PLAYBACK_FAILED' | 'E_CLIPBOARD_FAILED' | 'E_UNKNOWN';

export class MicrophoneError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message: string) {
    super(message);
    this.name = 'MicrophoneError';
    this.code = code;
  }
}

type ErrorGuidance = { title: string; action: string; retryable: boolean };

export const ERROR_GUIDANCE: Record<AppErrorCode, ErrorGuidance> = {
  E_PERMISSION_DENIED: {
    title: 'Microphone access is off',
    action: 'Allow microphone access for MicCheck, then start the test again.',
    retryable: true,
  },
  E_DEVICE_NOT_FOUND: {
    title: 'Input is no longer available',
    action: 'Reconnect the microphone or choose another input on the Devices tab.',
    retryable: true,
  },
  E_PREFERRED_ROUTE_REJECTED: {
    title: 'Android rejected the selected input',
    action: 'Try System default, or reconnect the device and refresh the list.',
    retryable: true,
  },
  E_RECORDER_INIT_FAILED: {
    title: 'Recorder could not start',
    action: 'Another app may be using the microphone. Close it and try again.',
    retryable: true,
  },
  E_READ_FAILED: {
    title: 'Audio capture failed',
    action: 'The input stopped delivering audio. Check the connection and try again.',
    retryable: true,
  },
  E_FILE_IO: {
    title: 'Could not write the test recording',
    action: 'Free up some storage space and try again.',
    retryable: true,
  },
  E_ALREADY_RECORDING: {
    title: 'A test is already running',
    action: 'Stop the current test before starting a new one.',
    retryable: false,
  },
  E_BUSY: {
    title: 'The recorder is busy',
    action: 'Wait a moment, then try again.',
    retryable: true,
  },
  E_UNSUPPORTED_PLATFORM: {
    title: 'Not available in this build',
    action: 'MicCheck needs the Android development build. Expo Go, iOS and web cannot access the microphone module.',
    retryable: false,
  },
  E_PLAYBACK_FAILED: {
    title: 'Playback failed',
    action: 'The test file could not be played. Record a new test and try again.',
    retryable: true,
  },
  E_CLIPBOARD_FAILED: {
    title: 'Could not copy the report',
    action: 'Try copying again.',
    retryable: true,
  },
  E_UNKNOWN: {
    title: 'Something went wrong',
    action: 'Try again. If it keeps happening, copy the diagnostics report.',
    retryable: true,
  },
};

function isAppErrorCode(value: unknown): value is AppErrorCode {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ERROR_GUIDANCE, value);
}

/** Parses anything thrown across the native or library boundary into a typed error. */
export function parseMicrophoneError(error: unknown, fallback: AppErrorCode = 'E_UNKNOWN'): MicrophoneError {
  if (error instanceof MicrophoneError) return error;
  const raw = (typeof error === 'object' && error !== null ? error : {}) as { code?: unknown; message?: unknown };
  const code = isAppErrorCode(raw.code) ? raw.code : fallback;
  const message =
    typeof raw.message === 'string' && raw.message.length > 0
      ? raw.message
      : typeof error === 'string'
        ? error
        : ERROR_GUIDANCE[code].title;
  return new MicrophoneError(code, message);
}

export function toMicrophoneError(error: unknown): MicrophoneError | null {
  return error == null ? null : parseMicrophoneError(error);
}
