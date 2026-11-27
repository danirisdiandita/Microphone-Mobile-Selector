import { findOutputOnlyUsb, formatDiagnosticsReport, formatUsbId, usbClassName, USB_AUDIO_CLASS_CAVEAT } from './diagnostics';
import { builtin, device, report, snapshot, usbDac, usbMic } from './fixtures.test-utils';

const app = { appVersion: '1.0.0', generatedAt: new Date('2026-11-27T10:00:00Z') };

describe('findOutputOnlyUsb', () => {
  it('flags a USB output with no USB input exposed', () => {
    expect(findOutputOnlyUsb([builtin], [usbDac])).toEqual([usbDac]);
  });

  it('does not flag a USB output whose input is exposed', () => {
    const yetiOut = device({ id: 10, name: 'Blue Yeti', kind: 'usb', isSource: false, isSink: true });
    expect(findOutputOnlyUsb([builtin, usbMic], [yetiOut])).toEqual([]);
  });

  it('flags only the USB device that lacks an input', () => {
    const yetiOut = device({ id: 10, name: 'Blue Yeti', kind: 'usb', isSink: true, isSource: false });
    expect(findOutputOnlyUsb([usbMic], [yetiOut, usbDac])).toEqual([usbDac]);
  });

  it('ignores non-USB outputs', () => {
    const speaker = device({ id: 2, name: 'Speaker', kind: 'builtin', isSink: true, isSource: false });
    expect(findOutputOnlyUsb([], [speaker])).toEqual([]);
  });
});

describe('formatDiagnosticsReport', () => {
  const full = report({
    inputs: [builtin, usbMic],
    outputs: [usbDac],
    usbDevices: [
      { name: 'Apple USB-C Adapter', vendorId: 0x05ac, productId: 0x110a, interfaceClasses: [1, 3], hasAudioClass: true },
      { name: null, vendorId: 0x1234, productId: 0xab, interfaceClasses: [], hasAudioClass: false },
    ],
    recording: snapshot({ preferredDeviceId: 7, preferredDeviceAccepted: true, routedDevice: builtin, routeSettled: true }),
    lastError: { code: 'E_READ_FAILED', message: 'read returned -3', atMs: 1 },
  });
  const text = formatDiagnosticsReport(full, app);

  it('includes the facts a support reader needs', () => {
    expect(text).toContain('Android: 15 (API 35)');
    expect(text).toContain('Preferred input: Blue Yeti');
    expect(text).toContain('Actual input: Pixel mic');
    expect(text).toContain('Sample rate: 48 kHz');
    expect(text).toContain('Last native error: E_READ_FAILED: read returned -3');
    expect(text).toContain('vendor 0x05AC product 0x110A; classes: Audio (0x01), HID (0x03); USB Audio Class');
    expect(text).toContain('Unnamed USB device vendor 0x1234 product 0x00AB; classes: not accessible');
    expect(text).toContain('Possible output-only USB configuration: Apple USB-C Adapter');
    expect(text).toContain(USB_AUDIO_CLASS_CAVEAT);
  });

  it('keeps input and output endpoints in separate sections', () => {
    const inputs = text.slice(text.indexOf('Input endpoints'), text.indexOf('Output endpoints'));
    expect(inputs).toContain('Blue Yeti');
    expect(inputs).not.toContain('Apple USB-C Adapter');
  });

  it('carries no fields beyond the allowlisted report fields', () => {
    const tainted = report({
      usbDevices: [
        Object.assign(
          { name: 'Mic', vendorId: 1, productId: 2, interfaceClasses: [1], hasAudioClass: true },
          { serialNumber: 'SERIAL-XYZ-123', deviceName: '/dev/bus/usb/001/002' },
        ),
      ],
    });
    const out = formatDiagnosticsReport(tainted, app);
    expect(out).not.toContain('SERIAL-XYZ-123');
    expect(out).not.toContain('/dev/bus/usb');
  });

  it('says none rather than omitting empty sections, and reports not verified when idle', () => {
    const out = formatDiagnosticsReport(report({ inputs: [] }), app);
    expect(out).toContain('Input endpoints (0):\n- none');
    expect(out).toContain('Actual input: Not verified');
    expect(out).toContain('Last native error: none');
    expect(out).not.toContain('output-only');
  });
});

describe('usb formatting', () => {
  it('formats ids and class codes', () => {
    expect(formatUsbId(0x46d)).toBe('0x046D');
    expect(usbClassName(0xff)).toBe('Vendor specific (0xFF)');
    expect(usbClassName(0x42)).toBe('0x42');
  });
});
