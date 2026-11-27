import type { QueryClient } from '@tanstack/react-query';

import type { NativeError, RecordingSnapshot } from '../../modules/microphone';

import { isStaleSession } from '@/domain/session';
import { queryKeys } from '@/services/queryKeys';

export type DisconnectNotice = { id: number; message: string };
export type RecordingErrorEntry = { sessionId: number | null; error: NativeError };

export function writeSnapshot(client: QueryClient, next: RecordingSnapshot): void {
  client.setQueryData<RecordingSnapshot>(queryKeys.recording(), (prev) =>
    prev && isStaleSession(next.sessionId, prev.sessionId) ? prev : next,
  );
}

export function currentSessionId(client: QueryClient): number | null {
  return client.getQueryData<RecordingSnapshot>(queryKeys.recording())?.sessionId ?? null;
}
