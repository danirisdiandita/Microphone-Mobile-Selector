import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import type { RecordingSnapshot } from '../../modules/microphone';

import { isStaleSession } from '@/domain/session';
import { addMicrophoneListener } from '@/services/microphone';
import { queryKeys } from '@/services/queryKeys';

import { currentSessionId, writeSnapshot, type DisconnectNotice, type RecordingErrorEntry } from './cache';

/** App-wide bridge from native events to the query cache. Mount exactly once, in the root layout. */
export function useDeviceEvents(): void {
  const client = useQueryClient();

  useEffect(() => {
    const invalidate = (...keys: (readonly unknown[])[]) => {
      for (const queryKey of keys) void client.invalidateQueries({ queryKey });
    };
    let noticeId = 0;

    const subscriptions = [
      addMicrophoneListener('onDevicesChanged', ({ inputs, outputs }) => {
        client.setQueryData(queryKeys.inputDevices(), inputs);
        client.setQueryData(queryKeys.outputDevices(), outputs);
        invalidate(queryKeys.preferredDevice(), queryKeys.diagnostics());
      }),

      addMicrophoneListener('onPreferenceReset', ({ previousDevice }) => {
        client.setQueryData(queryKeys.preferredDevice(), null);
        const name = previousDevice?.name ?? 'Selected input';
        noticeId += 1;
        client.setQueryData<DisconnectNotice>(queryKeys.notice(), {
          id: noticeId,
          message: `${name} disconnected — switched to System default`,
        });
        invalidate(queryKeys.devices(), queryKeys.recording(), queryKeys.diagnostics());
      }),

      addMicrophoneListener('onRouteChanged', ({ sessionId, routedDevice, routeSettled }) => {
        if (isStaleSession(sessionId, currentSessionId(client))) return;
        const prev = client.getQueryData<RecordingSnapshot>(queryKeys.recording());
        if (prev && prev.sessionId === sessionId) {
          client.setQueryData<RecordingSnapshot>(queryKeys.recording(), { ...prev, routedDevice, routeSettled });
        } else {
          invalidate(queryKeys.recording());
        }
        invalidate(queryKeys.diagnostics());
      }),

      addMicrophoneListener('onRecordingStateChanged', ({ snapshot }) => {
        writeSnapshot(client, snapshot);
        if (snapshot.status === 'idle') invalidate(queryKeys.lastRecording());
        invalidate(queryKeys.diagnostics());
      }),

      addMicrophoneListener('onRecordingFinished', ({ result }) => {
        if (isStaleSession(result.sessionId, currentSessionId(client))) return;
        client.setQueryData(queryKeys.lastRecording(), result);
        invalidate(queryKeys.recording(), queryKeys.diagnostics());
      }),

      addMicrophoneListener('onRecordingError', ({ sessionId, error }) => {
        if (isStaleSession(sessionId, currentSessionId(client))) return;
        client.setQueryData<RecordingErrorEntry>(queryKeys.recordingError(), { sessionId, error });
        invalidate(queryKeys.recording(), queryKeys.lastRecording(), queryKeys.diagnostics());
      }),
    ];

    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      invalidate(
        queryKeys.devices(),
        queryKeys.preferredDevice(),
        queryKeys.permission(),
        queryKeys.recording(),
        queryKeys.lastRecording(),
        queryKeys.diagnostics(),
      );
    });

    return () => {
      for (const s of subscriptions) s.remove();
      appState.remove();
    };
  }, [client]);
}
