import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';

import { toPermissionState, type PermissionState } from '@/domain/permission';

export async function readRecordingPermission(): Promise<PermissionState> {
  return toPermissionState(await getRecordingPermissionsAsync());
}

/** Prompts only when Android still allows it; a blocked permission resolves without a dialog. */
export async function ensureRecordingPermission(): Promise<PermissionState> {
  const current = await readRecordingPermission();
  if (current === 'granted' || current === 'blocked') return current;
  return toPermissionState(await requestRecordingPermissionsAsync());
}
