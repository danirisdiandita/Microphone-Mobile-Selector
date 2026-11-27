import type { UseQueryResult } from '@tanstack/react-query';

import { MicrophoneError, parseMicrophoneError } from '@/domain/errors';

export type ViewState<T> =
  | { state: 'loading' }
  | { state: 'unsupported'; error: MicrophoneError }
  | { state: 'error'; error: MicrophoneError }
  | { state: 'ready'; data: T };

export function toViewState<T>(query: UseQueryResult<T, Error>): ViewState<T> {
  if (query.data !== undefined) return { state: 'ready', data: query.data };
  if (query.error) {
    const error = parseMicrophoneError(query.error);
    return error.code === 'E_UNSUPPORTED_PLATFORM' ? { state: 'unsupported', error } : { state: 'error', error };
  }
  return { state: 'loading' };
}
