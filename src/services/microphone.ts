import { MicrophoneError, parseMicrophoneError } from '@/domain/errors';

import { MicrophoneModule, type MicrophoneModuleEvents } from '../../modules/microphone';

type NativeModule = NonNullable<typeof MicrophoneModule>;

export const isMicrophoneSupported = MicrophoneModule !== null;

async function call<T>(run: (module: NativeModule) => Promise<T>): Promise<T> {
  if (!MicrophoneModule) {
    throw new MicrophoneError(
      'E_UNSUPPORTED_PLATFORM',
      'The microphone module is not available. Use the Android development build.',
    );
  }
  try {
    return await run(MicrophoneModule);
  } catch (error) {
    throw parseMicrophoneError(error);
  }
}

export const microphone = {
  getInputDevices: () => call((m) => m.getInputDevices()),
  getOutputDevices: () => call((m) => m.getOutputDevices()),
  getPreferredDevice: () => call((m) => m.getPreferredDevice()),
  setPreferredDevice: (id: number | null) => call((m) => m.setPreferredDevice(id)),
  getRecordingState: () => call((m) => m.getRecordingState()),
  startRecording: () => call((m) => m.startRecording()),
  stopRecording: () => call((m) => m.stopRecording()),
  discardRecording: () => call((m) => m.discardRecording()),
  getLastRecording: () => call((m) => m.getLastRecording()),
  getDiagnostics: () => call((m) => m.getDiagnostics()),
};

export type Subscription = { remove(): void };

const noopSubscription: Subscription = { remove() {} };

export function addMicrophoneListener<E extends keyof MicrophoneModuleEvents>(
  event: E,
  listener: MicrophoneModuleEvents[E],
): Subscription {
  return MicrophoneModule ? MicrophoneModule.addListener(event, listener) : noopSubscription;
}
