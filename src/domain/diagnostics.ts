import type { AudioDevice, DiagnosticsReport, RecordingSnapshot } from '../../modules/microphone';

import { preferredInputLabel } from './devices';
import { formatSampleRate } from './meter';
import { describeRouteStatus, deriveRouteStatus } from './routeStatus';

export const USB_AUDIO_CLASS = 0x01;

export const USB_AUDIO_CLASS_CAVEAT =
  'A USB Audio Class interface means the device speaks the USB audio protocol. It does not prove that Android exposes a usable microphone input.';

export const OUTPUT_ONLY_NOTE =
  'Android exposes a USB output but no matching USB input. This is a possible output-only configuration, not a hardware diagnosis. Some devices need a mode switch, a different cable or a powered hub before their microphone appears.';

const USB_CLASS_NAMES: Record<number, string> = {
  0x01: 'Audio',
  0x02: 'Communications',
  0x03: 'HID',
  0x05: 'Physical',
  0x06: 'Image',
  0x07: 'Printer',
  0x08: 'Mass storage',
  0x09: 'Hub',
  0x0a: 'CDC data',
  0x0b: 'Smart card',
  0x0e: 'Video',
  0x0f: 'Healthcare',
  0x10: 'Audio/Video',
  0xdc: 'Diagnostic',
  0xe0: 'Wireless',
  0xef: 'Miscellaneous',
  0xfe: 'Application specific',
  0xff: 'Vendor specific',
};

export function formatUsbId(id: number): string {
  return `0x${id.toString(16).toUpperCase().padStart(4, '0')}`;
}

export function usbClassName(code: number): string {
  const hex = `0x${code.toString(16).toUpperCase().padStart(2, '0')}`;
  const name = USB_CLASS_NAMES[code];
  return name ? `${name} (${hex})` : hex;
}

/**
 * USB output endpoints for which Android exposes no USB input with the same product name.
 * Product names come from the same USB descriptor for both directions, which is the only
 * pairing the platform reliably gives us.
 */
export function findOutputOnlyUsb(inputs: readonly AudioDevice[], outputs: readonly AudioDevice[]): AudioDevice[] {
  const usbInputNames = new Set(inputs.filter((d) => d.kind === 'usb').map((d) => d.name.trim().toLowerCase()));
  return outputs.filter((d) => d.kind === 'usb' && !usbInputNames.has(d.name.trim().toLowerCase()));
}

export function recordingStateLabel(snapshot: RecordingSnapshot): string {
  switch (snapshot.status) {
    case 'idle':
      return 'Idle';
    case 'starting':
      return 'Starting';
    case 'recording':
      return 'Recording';
    case 'stopping':
      return 'Stopping';
  }
}

export type AppInfo = { appVersion: string; generatedAt: Date };

function endpointLine(d: AudioDevice): string {
  return `- ${d.name} [${d.typeLabel}]`;
}

/** Plain-text report for the clipboard. Lists names, types and USB vendor/product ids only; no serials or other identifiers. */
export function formatDiagnosticsReport(report: DiagnosticsReport, app: AppInfo): string {
  const route = describeRouteStatus(deriveRouteStatus(report.recording, report.inputs));
  const outputOnly = findOutputOnlyUsb(report.inputs, report.outputs);
  const lines: string[] = [
    'MicCheck diagnostics',
    `Generated: ${app.generatedAt.toISOString()}`,
    `App version: ${app.appVersion}`,
    '',
    `Device: ${report.manufacturer} ${report.model}`,
    `Android: ${report.androidRelease} (API ${report.sdkInt})`,
    `Microphone permission: ${report.microphonePermission}`,
    `Microphone feature: ${report.hasMicrophoneFeature ? 'yes' : 'no'}`,
    `USB host feature: ${report.hasUsbHostFeature ? 'yes' : 'no'}`,
    `Recording state: ${recordingStateLabel(report.recording)}`,
    `Preferred input: ${preferredInputLabel(report.inputs, report.recording.preferredDeviceId)}`,
    `Actual input: ${route.actualLabel}`,
    `Sample rate: ${formatSampleRate(report.recording.sampleRate)}`,
    `Last native error: ${report.lastError ? `${report.lastError.code}: ${report.lastError.message}` : 'none'}`,
    '',
    `Input endpoints (${report.inputs.length}):`,
    ...(report.inputs.length ? report.inputs.map(endpointLine) : ['- none']),
    '',
    `Output endpoints (${report.outputs.length}):`,
    ...(report.outputs.length ? report.outputs.map(endpointLine) : ['- none']),
    '',
    `Attached USB devices (${report.usbDevices.length}):`,
    ...(report.usbDevices.length
      ? report.usbDevices.map(
          (u) =>
            `- ${u.name ?? 'Unnamed USB device'} vendor ${formatUsbId(u.vendorId)} product ${formatUsbId(u.productId)}; classes: ${
              u.interfaceClasses.length ? u.interfaceClasses.map(usbClassName).join(', ') : 'not accessible'
            }${u.hasAudioClass ? '; USB Audio Class' : ''}`,
        )
      : ['- none']),
  ];
  if (outputOnly.length > 0) {
    lines.push('', `Possible output-only USB configuration: ${outputOnly.map((d) => d.name).join(', ')}`, OUTPUT_ONLY_NOTE);
  }
  lines.push('', `Note: ${USB_AUDIO_CLASS_CAVEAT}`);
  return lines.join('\n');
}
