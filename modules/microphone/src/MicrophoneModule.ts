import { NativeModule, requireOptionalNativeModule } from 'expo';

import type {
  AudioDevice,
  DiagnosticsReport,
  MicrophoneModuleEvents,
  RecordingResult,
  RecordingSnapshot,
} from './Microphone.types';

declare class MicrophoneNativeModule extends NativeModule<MicrophoneModuleEvents> {
  getInputDevices(): Promise<AudioDevice[]>;
  getOutputDevices(): Promise<AudioDevice[]>;
  getPreferredDevice(): Promise<number | null>;
  setPreferredDevice(id: number | null): Promise<void>;
  getRecordingState(): Promise<RecordingSnapshot>;
  startRecording(): Promise<RecordingSnapshot>;
  stopRecording(): Promise<RecordingResult | null>;
  discardRecording(): Promise<void>;
  getLastRecording(): Promise<RecordingResult | null>;
  getDiagnostics(): Promise<DiagnosticsReport>;
}

/** Null on platforms without the native module (iOS, web, Expo Go). */
export const MicrophoneModule = requireOptionalNativeModule<MicrophoneNativeModule>('Microphone');
