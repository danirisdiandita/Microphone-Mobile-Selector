import { useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/services/queryKeys';

import type { DisconnectNotice } from './cache';
import { useLocalQueryState } from './useLocalQueryState';

export function useDisconnectNotice() {
  const client = useQueryClient();
  const notice = useLocalQueryState<DisconnectNotice>(queryKeys.notice());
  return {
    notice,
    dismiss: () => client.setQueryData(queryKeys.notice(), null),
  };
}
