import { builtin, snapshot, usbMic } from './fixtures.test-utils';
import { describeRouteStatus, deriveRouteStatus } from './routeStatus';

const inputs = [builtin, usbMic];

describe('deriveRouteStatus', () => {
  it('is not verified before any capture', () => {
    expect(deriveRouteStatus(undefined, inputs)).toEqual({ kind: 'not-verified' });
    expect(deriveRouteStatus(snapshot({ status: 'idle', routedDevice: builtin, routeSettled: true }), inputs)).toEqual({
      kind: 'not-verified',
    });
  });

  it('is establishing while recording before Android reports a route', () => {
    expect(deriveRouteStatus(snapshot({ routeSettled: false }), inputs)).toEqual({ kind: 'establishing' });
  });

  it('is unknown once the route window has elapsed without a route', () => {
    expect(deriveRouteStatus(snapshot({ routeSettled: true }), inputs)).toEqual({ kind: 'unknown' });
  });

  it('matches when the routed device is the preferred one', () => {
    const s = snapshot({ preferredDeviceId: 7, preferredDeviceAccepted: true, routedDevice: usbMic, routeSettled: true });
    expect(deriveRouteStatus(s, inputs)).toEqual({ kind: 'match', device: usbMic });
  });

  it('reports a mismatch with both requested and actual devices', () => {
    const s = snapshot({ preferredDeviceId: 7, preferredDeviceAccepted: true, routedDevice: builtin, routeSettled: true });
    expect(deriveRouteStatus(s, inputs)).toEqual({
      kind: 'mismatch',
      requested: { id: 7, name: 'Blue Yeti' },
      actual: builtin,
    });
  });

  it('names a requested device that is no longer listed instead of dropping it', () => {
    const s = snapshot({ preferredDeviceId: 42, preferredDeviceAccepted: true, routedDevice: builtin, routeSettled: true });
    const status = deriveRouteStatus(s, inputs);
    expect(status.kind).toBe('mismatch');
    expect(status.kind === 'mismatch' && status.requested.id).toBe(42);
  });

  it('reports the default route when nothing is preferred', () => {
    const s = snapshot({ routedDevice: builtin, routeSettled: true });
    expect(deriveRouteStatus(s, inputs)).toEqual({ kind: 'default-route', actual: builtin });
  });

  it('reports rejection even when a route exists, and even before the route settles', () => {
    const withRoute = snapshot({ preferredDeviceId: 7, preferredDeviceAccepted: false, routedDevice: builtin });
    expect(deriveRouteStatus(withRoute, inputs)).toEqual({
      kind: 'rejected',
      requested: { id: 7, name: 'Blue Yeti' },
      actual: builtin,
    });
    const noRoute = snapshot({ preferredDeviceId: 7, preferredDeviceAccepted: false });
    expect(deriveRouteStatus(noRoute, inputs)).toMatchObject({ kind: 'rejected', actual: null });
  });

  it('treats starting and stopping as an active session', () => {
    expect(deriveRouteStatus(snapshot({ status: 'starting' }), inputs).kind).toBe('establishing');
    expect(deriveRouteStatus(snapshot({ status: 'stopping', routedDevice: builtin }), inputs).kind).toBe('default-route');
  });
});

describe('describeRouteStatus', () => {
  it('never presents an unknown or unverified route as success', () => {
    expect(describeRouteStatus({ kind: 'unknown' })).toMatchObject({ actualLabel: 'Unknown', tone: 'warning' });
    expect(describeRouteStatus({ kind: 'not-verified' })).toMatchObject({ actualLabel: 'Not verified', tone: 'neutral' });
    expect(describeRouteStatus({ kind: 'establishing' }).tone).not.toBe('success');
  });

  it('only a confirmed match is success', () => {
    expect(describeRouteStatus({ kind: 'match', device: usbMic }).tone).toBe('success');
    expect(
      describeRouteStatus({ kind: 'mismatch', requested: { id: 7, name: 'Blue Yeti' }, actual: builtin }),
    ).toMatchObject({ tone: 'warning', actualLabel: 'Pixel mic' });
    expect(describeRouteStatus({ kind: 'rejected', requested: null, actual: null })).toMatchObject({
      tone: 'danger',
      actualLabel: 'Unknown',
    });
  });
});
