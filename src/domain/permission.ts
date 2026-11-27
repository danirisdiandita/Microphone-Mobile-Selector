export type PermissionState = 'granted' | 'undetermined' | 'denied' | 'blocked';

type PermissionLike = { granted: boolean; canAskAgain: boolean; status: string };

export function toPermissionState(response: PermissionLike): PermissionState {
  if (response.granted) return 'granted';
  if (!response.canAskAgain) return 'blocked';
  return response.status === 'undetermined' ? 'undetermined' : 'denied';
}

export const PERMISSION_LABEL: Record<PermissionState, string> = {
  granted: 'Granted',
  undetermined: 'Not requested yet',
  denied: 'Denied',
  blocked: 'Blocked in Settings',
};
