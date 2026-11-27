import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { preferredInputLabel } from '@/domain/devices';
import { toMicrophoneError } from '@/domain/errors';
import { microphone } from '@/services/microphone';
import { queryKeys } from '@/services/queryKeys';

import { useInputDevicesQuery } from './useMicrophoneDevices';
import { useRecordingSnapshotQuery } from './useRecording';
import { toViewState } from './viewState';

export const SELECTION_LOCKED_REASON =
  'Input selection is locked while a test is recording. Android applies the choice when the next recording starts.';

export function usePreferredMicrophone() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: queryKeys.preferredDevice(), queryFn: microphone.getPreferredDevice });
  const inputs = useInputDevicesQuery().data ?? [];
  const snapshot = useRecordingSnapshotQuery().data;
  const locked = snapshot !== undefined && snapshot.status !== 'idle';

  const mutation = useMutation({
    mutationFn: (id: number | null) => microphone.setPreferredDevice(id),
    onSuccess: (_, id) => {
      client.setQueryData(queryKeys.preferredDevice(), id);
      client.setQueryData(queryKeys.notice(), null);
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.preferredDevice() }),
        client.invalidateQueries({ queryKey: queryKeys.recording() }),
        client.invalidateQueries({ queryKey: queryKeys.diagnostics() }),
      ]),
  });

  const preferredId = query.data ?? null;
  return {
    view: toViewState(query),
    preferredId,
    preferredLabel: preferredInputLabel(inputs, preferredId),
    pendingId: mutation.isPending ? mutation.variables : undefined,
    selectError: toMicrophoneError(mutation.error),
    lockedReason: locked ? SELECTION_LOCKED_REASON : null,
    select: (id: number | null) => {
      if (locked || mutation.isPending || id === preferredId) return;
      mutation.mutate(id);
    },
  };
}
