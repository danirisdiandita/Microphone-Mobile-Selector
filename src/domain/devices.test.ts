import { DEVICE_KINDS, preferredInputLabel, sortDevices } from './devices';
import { builtin, device, usbMic } from './fixtures.test-utils';

describe('sortDevices', () => {
  it('orders built-in, usb, wired, bluetooth, other, then by name', () => {
    const bt = device({ id: 4, name: 'AirPods', kind: 'bluetooth' });
    const wired = device({ id: 5, name: 'Headset', kind: 'wired' });
    const other = device({ id: 6, name: 'Telephony', kind: 'other' });
    const usbA = device({ id: 8, name: 'AT2020USB', kind: 'usb' });
    const input = [other, bt, usbMic, wired, builtin, usbA];
    expect(sortDevices(input).map((d) => d.id)).toEqual([1, 8, 7, 5, 4, 6]);
    expect(input[0]).toBe(other);
  });
});

describe('device presentation', () => {
  it('has a label for every kind', () => {
    for (const kind of ['builtin', 'usb', 'wired', 'bluetooth', 'other'] as const) {
      expect(DEVICE_KINDS[kind].label.length).toBeGreaterThan(0);
    }
  });

  it('labels the preferred input, including a vanished one', () => {
    expect(preferredInputLabel([builtin], null)).toBe('System default');
    expect(preferredInputLabel([builtin], 1)).toBe('Pixel mic');
    expect(preferredInputLabel([builtin], 99)).toBe('Unavailable input (id 99)');
  });
});
