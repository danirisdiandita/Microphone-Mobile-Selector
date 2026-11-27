import type { AudioDevice, RecordingSnapshot } from '../../modules/microphone';

export type RequestedInput = { id: number; name: string };

export type RouteStatus =
  | { kind: 'not-verified' }
  | { kind: 'establishing' }
  | { kind: 'match'; device: AudioDevice }
  | { kind: 'mismatch'; requested: RequestedInput; actual: AudioDevice }
  | { kind: 'default-route'; actual: AudioDevice }
  | { kind: 'unknown' }
  | { kind: 'rejected'; requested: RequestedInput | null; actual: AudioDevice | null };

export type RouteTone = 'neutral' | 'success' | 'warning' | 'danger';

export type RouteDescription = {
  actualLabel: string;
  headline: string;
  detail: string;
  tone: RouteTone;
};

function resolveRequested(id: number | null, inputs: readonly AudioDevice[]): RequestedInput | null {
  if (id === null) return null;
  const device = inputs.find((d) => d.id === id);
  return { id, name: device?.name ?? `Unavailable input (id ${id})` };
}

export function deriveRouteStatus(
  snapshot: RecordingSnapshot | null | undefined,
  inputs: readonly AudioDevice[],
): RouteStatus {
  if (!snapshot || snapshot.status === 'idle') return { kind: 'not-verified' };

  const requested = resolveRequested(snapshot.preferredDeviceId, inputs);
  const actual = snapshot.routedDevice;

  if (snapshot.preferredDeviceAccepted === false) {
    return { kind: 'rejected', requested, actual };
  }
  if (actual === null) {
    return snapshot.routeSettled ? { kind: 'unknown' } : { kind: 'establishing' };
  }
  if (requested === null) return { kind: 'default-route', actual };
  if (actual.id === requested.id) return { kind: 'match', device: actual };
  return { kind: 'mismatch', requested, actual };
}

export function describeRouteStatus(status: RouteStatus): RouteDescription {
  switch (status.kind) {
    case 'not-verified':
      return {
        actualLabel: 'Not verified',
        headline: 'Actual input not verified',
        detail: 'Android only reports the input it used while a recording is running. Start a test to check.',
        tone: 'neutral',
      };
    case 'establishing':
      return {
        actualLabel: 'Checking…',
        headline: 'Waiting for Android to report the route',
        detail: 'The route is not confirmed yet. Keep the test running for a moment.',
        tone: 'neutral',
      };
    case 'match':
      return {
        actualLabel: status.device.name,
        headline: 'Android is using the selected input',
        detail: `${status.device.name} (${status.device.typeLabel}) is the routed input for this recording.`,
        tone: 'success',
      };
    case 'mismatch':
      return {
        actualLabel: status.actual.name,
        headline: 'Android used a different input',
        detail: `You selected ${status.requested.name}, but Android routed ${status.actual.name} (${status.actual.typeLabel}). The selected microphone was not used.`,
        tone: 'warning',
      };
    case 'default-route':
      return {
        actualLabel: status.actual.name,
        headline: 'System default route',
        detail: `No input was selected. Android chose ${status.actual.name} (${status.actual.typeLabel}).`,
        tone: 'neutral',
      };
    case 'unknown':
      return {
        actualLabel: 'Unknown',
        headline: 'Actual input unknown',
        detail: 'Android did not report which input it used. This does not confirm that the selected microphone works.',
        tone: 'warning',
      };
    case 'rejected':
      return {
        actualLabel: status.actual?.name ?? 'Unknown',
        headline: 'Android rejected the selected input',
        detail: status.actual
          ? `Android refused ${status.requested?.name ?? 'the selected input'} and recorded from ${status.actual.name} instead.`
          : `Android refused ${status.requested?.name ?? 'the selected input'} and did not report which input it used.`,
        tone: 'danger',
      };
  }
}
