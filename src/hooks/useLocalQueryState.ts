import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';

/** Reads client-only state that native events write into the cache. The query never refetches from anywhere else. */
export function useLocalQueryState<T>(key: QueryKey): T | null {
  const client = useQueryClient();
  const { data } = useQuery<T | null>({
    queryKey: key,
    queryFn: () => client.getQueryData<T>(key) ?? null,
    initialData: null,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data;
}
