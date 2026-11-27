import { QueryClient } from '@tanstack/react-query';

import { ERROR_GUIDANCE, parseMicrophoneError } from '@/domain/errors';
import { queryKeys } from '@/services/queryKeys';

export function createQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5_000,
        retry: (failureCount, error) => failureCount < 1 && ERROR_GUIDANCE[parseMicrophoneError(error).code].retryable,
      },
      mutations: { retry: false },
    },
  });
  client.setQueryDefaults(queryKeys.local, { staleTime: Infinity, gcTime: Infinity });
  return client;
}
