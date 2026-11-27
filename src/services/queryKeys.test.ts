import { queryKeys } from './queryKeys';

function startsWith(key: readonly unknown[], prefix: readonly unknown[]) {
  return prefix.every((part, i) => key[i] === part);
}

describe('queryKeys', () => {
  it('is stable across calls', () => {
    expect(queryKeys.recording()).toEqual(queryKeys.recording());
    expect(queryKeys.inputDevices()).toEqual(['microphone', 'devices', 'inputs']);
  });

  it('nests input and output lists under devices so one invalidation refreshes both', () => {
    expect(startsWith(queryKeys.inputDevices(), queryKeys.devices())).toBe(true);
    expect(startsWith(queryKeys.outputDevices(), queryKeys.devices())).toBe(true);
  });

  it('keeps client-only state out of the native-mirrored namespace', () => {
    expect(startsWith(queryKeys.notice(), queryKeys.all)).toBe(false);
    expect(startsWith(queryKeys.recordingError(), queryKeys.all)).toBe(false);
  });

  it('has no two keys that collide', () => {
    const keys = [
      queryKeys.inputDevices(),
      queryKeys.outputDevices(),
      queryKeys.preferredDevice(),
      queryKeys.recording(),
      queryKeys.lastRecording(),
      queryKeys.permission(),
      queryKeys.diagnostics(),
      queryKeys.notice(),
      queryKeys.recordingError(),
    ].map((k) => JSON.stringify(k));
    expect(new Set(keys).size).toBe(keys.length);
  });
});
