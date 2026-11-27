import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { openSettings } from 'expo-linking';

import { toMicrophoneError } from '@/domain/errors';
import { PERMISSION_LABEL } from '@/domain/permission';
import { ensureRecordingPermission, readRecordingPermission } from '@/services/permission';
import { queryKeys } from '@/services/queryKeys';

export function useMicrophonePermission() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: queryKeys.permission(), queryFn: readRecordingPermission });

  const request = useMutation({
    mutationFn: ensureRecordingPermission,
    onSuccess: (state) => client.setQueryData(queryKeys.permission(), state),
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.diagnostics() }),
  });

  const settings = useMutation({ mutationFn: openSettings });

  const state = query.data;
  return {
    state,
    label: state ? PERMISSION_LABEL[state] : 'Checking…',
    isRequesting: request.isPending,
    error: toMicrophoneError(query.error ?? request.error ?? settings.error),
    request: () => request.mutate(),
    openSettings: () => settings.mutate(),
  };
}
