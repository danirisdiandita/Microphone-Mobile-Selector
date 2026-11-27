import { ERROR_GUIDANCE, MicrophoneError, parseMicrophoneError } from './errors';
import { isStaleSession } from './session';
import { toPermissionState } from './permission';

describe('parseMicrophoneError', () => {
  it('keeps a known native code and message', () => {
    const err = parseMicrophoneError({ code: 'E_DEVICE_NOT_FOUND', message: 'Device 7 is gone' });
    expect(err).toBeInstanceOf(MicrophoneError);
    expect(err.code).toBe('E_DEVICE_NOT_FOUND');
    expect(err.message).toBe('Device 7 is gone');
  });

  it('maps unknown codes and non-objects to the fallback', () => {
    expect(parseMicrophoneError({ code: 'ERR_SOMETHING', message: 'x' }).code).toBe('E_UNKNOWN');
    expect(parseMicrophoneError('boom')).toMatchObject({ code: 'E_UNKNOWN', message: 'boom' });
    expect(parseMicrophoneError(new Error('nope'), 'E_PLAYBACK_FAILED').code).toBe('E_PLAYBACK_FAILED');
  });

  it('passes typed errors through unchanged', () => {
    const err = new MicrophoneError('E_BUSY', 'busy');
    expect(parseMicrophoneError(err)).toBe(err);
  });

  it('has actionable guidance for every code', () => {
    for (const g of Object.values(ERROR_GUIDANCE)) {
      expect(g.title.length).toBeGreaterThan(0);
      expect(g.action.length).toBeGreaterThan(0);
    }
  });
});

describe('isStaleSession', () => {
  it('rejects events from older sessions only', () => {
    expect(isStaleSession(2, 3)).toBe(true);
    expect(isStaleSession(3, 3)).toBe(false);
    expect(isStaleSession(4, 3)).toBe(false);
    expect(isStaleSession(2, null)).toBe(false);
    expect(isStaleSession(null, 3)).toBe(false);
  });
});

describe('toPermissionState', () => {
  it('distinguishes undetermined, denied and blocked', () => {
    expect(toPermissionState({ granted: true, canAskAgain: true, status: 'granted' })).toBe('granted');
    expect(toPermissionState({ granted: false, canAskAgain: true, status: 'undetermined' })).toBe('undetermined');
    expect(toPermissionState({ granted: false, canAskAgain: true, status: 'denied' })).toBe('denied');
    expect(toPermissionState({ granted: false, canAskAgain: false, status: 'denied' })).toBe('blocked');
  });
});
