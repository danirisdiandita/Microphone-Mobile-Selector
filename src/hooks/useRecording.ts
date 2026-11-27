import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { StopReason } from '../../modules/microphone';

import { MicrophoneError, parseMicrophoneError, toMicrophoneError } from '@/domain/errors';
import { formatBytes, formatDuration, formatElapsed, formatSampleRate } from '@/domain/meter';
import { describeRouteStatus, deriveRouteStatus } from '@/domain/routeStatus';
import { microphone } from '@/services/microphone';
import { ensureRecordingPermission } from '@/services/permission';
import { unloadPlayback } from '@/services/playback';
import { queryKeys } from '@/services/queryKeys';

import { writeSnapshot, type RecordingErrorEntry } from './cache';
import { useLocalQueryState } from './useLocalQueryState';
import { useInputDevicesQuery } from './useMicrophoneDevices';
import { toViewState } from './viewState';

const STOP_REASON_LABEL: Record<StopReason, string> = {
  user: 'Stopped by you',
  'max-duration': 'Reached the 60 second limit',
  background: 'App moved to the background',
  'device-disconnected': 'Input disconnected',
  error: 'Stopped by a capture error',
};

export function useRecordingSnapshotQuery() {
  return useQuery({ queryKey: queryKeys.recording(), queryFn: microphone.getRecordingState });
}

export function useRecording() {
  const client = useQueryClient();
  const snapshotQuery = useRecordingSnapshotQuery();
  const lastQuery = useQuery({ queryKey: queryKeys.lastRecording(), queryFn: microphone.getLastRecording });
  const inputs = useInputDevicesQuery().data ?? [];
  const nativeError = useLocalQueryState<RecordingErrorEntry>(queryKeys.recordingError());

  const invalidateSession = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.recording() }),
      client.invalidateQueries({ queryKey: queryKeys.lastRecording() }),
      client.invalidateQueries({ queryKey: queryKeys.diagnostics() }),
    ]);

  const start = useMutation({
    retry: false,
    mutationFn: async () => {
      unloadPlayback();
      const permission = await ensureRecordingPermission().catch((error: unknown) => {
        throw parseMicrophoneError(error);
      });
      client.setQueryData(queryKeys.permission(), permission);
      if (permission !== 'granted') {
        throw new MicrophoneError('E_PERMISSION_DENIED', 'Microphone permission was not granted.');
      }
      return microphone.startRecording();
    },
    onMutate: () => client.setQueryData(queryKeys.recordingError(), null),
    onSuccess: (snapshot) => writeSnapshot(client, snapshot),
    onSettled: invalidateSession,
  });

  const stop = useMutation({
    retry: false,
    mutationFn: microphone.stopRecording,
    onSuccess: (result) => {
      if (result) client.setQueryData(queryKeys.lastRecording(), result);
    },
    onSettled: invalidateSession,
  });

  const discard = useMutation({
    retry: false,
    mutationFn: () => {
      unloadPlayback();
      return microphone.discardRecording();
    },
    onSuccess: () => client.setQueryData(queryKeys.lastRecording(), null),
    onSettled: invalidateSession,
  });

  const snapshot = snapshotQuery.data;
  const status = snapshot?.status ?? 'idle';
  const isActive = status !== 'idle';
  const routeStatus = deriveRouteStatus(snapshot, inputs);
  const last = lastQuery.data ?? null;
  const startError = toMicrophoneError(start.error);

  return {
    view: toViewState(snapshotQuery),
    status,
    isActive,
    isStarting: start.isPending || status === 'starting',
    isStopping: stop.isPending || status === 'stopping',
    sessionId: snapshot?.sessionId ?? null,
    sampleRateLabel: formatSampleRate(snapshot?.sampleRate ?? null),
    limitLabel: formatElapsed(snapshot?.maxDurationMs ?? 60_000),
    route: { status: routeStatus, ...describeRouteStatus(routeStatus) },
    lastRecording: last && {
      uri: last.uri,
      durationLabel: formatDuration(last.durationMs),
      sizeLabel: formatBytes(last.bytes),
      sampleRateLabel: formatSampleRate(last.sampleRate),
      stopReasonLabel: STOP_REASON_LABEL[last.stopReason],
      stoppedByProblem: last.stopReason === 'device-disconnected' || last.stopReason === 'error',
    },
    permissionDenied: startError?.code === 'E_PERMISSION_DENIED',
    error:
      (startError?.code === 'E_PERMISSION_DENIED' ? null : startError) ??
      toMicrophoneError(stop.error) ??
      toMicrophoneError(discard.error) ??
      (nativeError ? parseMicrophoneError(nativeError.error) : null),
    isDiscarding: discard.isPending,
    refresh: () => {
      void snapshotQuery.refetch();
    },
    start: () => {
      if (isActive || start.isPending) return;
      start.mutate();
    },
    stop: () => {
      if (stop.isPending) return;
      stop.mutate();
    },
    discard: () => {
      if (isActive || discard.isPending) return;
      discard.mutate();
    },
    dismissError: () => {
      start.reset();
      stop.reset();
      discard.reset();
      client.setQueryData(queryKeys.recordingError(), null);
    },
  };
}
