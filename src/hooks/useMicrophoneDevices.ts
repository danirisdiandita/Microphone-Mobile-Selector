import { useQuery } from '@tanstack/react-query';

import { DEVICE_KINDS, sortDevices } from '@/domain/devices';
import { microphone } from '@/services/microphone';
import { queryKeys } from '@/services/queryKeys';

import { toViewState } from './viewState';

export function useInputDevicesQuery() {
  return useQuery({ queryKey: queryKeys.inputDevices(), queryFn: microphone.getInputDevices, select: sortDevices });
}

export function useMicrophoneDevices() {
  const query = useInputDevicesQuery();
  return {
    view: toViewState(query),
    inputs: (query.data ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      typeLabel: d.typeLabel,
      kindLabel: DEVICE_KINDS[d.kind].badge,
    })),
    isRefreshing: query.isFetching,
    refresh: () => {
      void query.refetch();
    },
  };
}
