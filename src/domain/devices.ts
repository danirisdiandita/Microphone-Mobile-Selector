import type { AudioDevice, DeviceKind } from '../../modules/microphone';

type KindPresentation = { label: string; badge: string; order: number };

export const DEVICE_KINDS: Record<DeviceKind, KindPresentation> = {
  builtin: { label: 'Built-in', badge: 'BUILT-IN', order: 0 },
  usb: { label: 'USB', badge: 'USB', order: 1 },
  wired: { label: 'Wired headset', badge: 'WIRED', order: 2 },
  bluetooth: { label: 'Bluetooth', badge: 'BT', order: 3 },
  other: { label: 'Other', badge: 'OTHER', order: 4 },
};

export function sortDevices(devices: readonly AudioDevice[]): AudioDevice[] {
  return [...devices].sort(
    (a, b) =>
      DEVICE_KINDS[a.kind].order - DEVICE_KINDS[b.kind].order ||
      a.name.localeCompare(b.name) ||
      a.id - b.id,
  );
}

export function findDevice(devices: readonly AudioDevice[], id: number | null): AudioDevice | null {
  if (id === null) return null;
  return devices.find((d) => d.id === id) ?? null;
}

export function preferredInputLabel(devices: readonly AudioDevice[], id: number | null): string {
  if (id === null) return 'System default';
  return findDevice(devices, id)?.name ?? `Unavailable input (id ${id})`;
}
