export const METER_FLOOR_DBFS = -60;
export const PEAK_HOLD_MS = 1000;
export const PEAK_DECAY_DB_PER_S = 20;

const MINUS = '−';

export function clampDbfs(dbfs: number): number {
  if (!Number.isFinite(dbfs)) return METER_FLOOR_DBFS;
  return Math.min(0, Math.max(METER_FLOOR_DBFS, dbfs));
}

export function dbfsToFraction(dbfs: number): number {
  return (clampDbfs(dbfs) - METER_FLOOR_DBFS) / -METER_FLOOR_DBFS;
}

export function formatDbfs(dbfs: number): string {
  const value = clampDbfs(dbfs);
  if (value <= METER_FLOOR_DBFS) return `≤ ${MINUS}60.0 dBFS`;
  const abs = Math.abs(value).toFixed(1);
  return abs === '0.0' ? '0.0 dBFS' : `${MINUS}${abs} dBFS`;
}

export function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatSampleRate(hz: number | null): string {
  if (hz === null) return 'Not known yet';
  const khz = hz / 1000;
  return `${Number.isInteger(khz) ? khz.toFixed(0) : khz.toFixed(1)} kHz`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

export type PeakHold = { dbfs: number; heldAtMs: number };

export const EMPTY_PEAK_HOLD: PeakHold = { dbfs: METER_FLOOR_DBFS, heldAtMs: 0 };

/** Holds the highest peak for PEAK_HOLD_MS, then lets it fall at a fixed rate. Clocked by native elapsed time. */
export function nextPeakHold(prev: PeakHold, peakDbfs: number, nowMs: number): PeakHold {
  const peak = clampDbfs(peakDbfs);
  const heldFor = nowMs - prev.heldAtMs;
  const decayed =
    heldFor <= PEAK_HOLD_MS
      ? prev.dbfs
      : clampDbfs(prev.dbfs - ((heldFor - PEAK_HOLD_MS) / 1000) * PEAK_DECAY_DB_PER_S);
  if (peak >= decayed) return { dbfs: peak, heldAtMs: nowMs };
  return { dbfs: decayed, heldAtMs: heldFor <= PEAK_HOLD_MS ? prev.heldAtMs : nowMs - PEAK_HOLD_MS };
}
