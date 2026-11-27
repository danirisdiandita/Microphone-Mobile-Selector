import { useEffect, useState } from 'react';

import {
  dbfsToFraction,
  EMPTY_PEAK_HOLD,
  formatDbfs,
  formatElapsed,
  METER_FLOOR_DBFS,
  nextPeakHold,
  type PeakHold,
} from '@/domain/meter';
import { addMicrophoneListener } from '@/services/microphone';

import { useRecordingSnapshotQuery } from './useRecording';

type Level = { sessionId: number | null; rmsDbfs: number; peakDbfs: number; elapsedMs: number; hold: PeakHold };

const IDLE: Level = {
  sessionId: null,
  rmsDbfs: METER_FLOOR_DBFS,
  peakDbfs: METER_FLOOR_DBFS,
  elapsedMs: 0,
  hold: EMPTY_PEAK_HOLD,
};

/** Live meter values. Kept in component state, never in the query cache: they change 10 to 15 times a second. */
export function useAudioLevel() {
  const snapshot = useRecordingSnapshotQuery().data;
  const active = snapshot !== undefined && snapshot.status !== 'idle';
  const sessionId = active ? snapshot.sessionId : null;
  const [level, setLevel] = useState<Level>(IDLE);

  useEffect(() => {
    if (sessionId === null) return;
    const subscription = addMicrophoneListener('onAudioLevel', (event) => {
      if (event.sessionId !== sessionId) return;
      setLevel((prev) => ({
        sessionId,
        rmsDbfs: event.rmsDbfs,
        peakDbfs: event.peakDbfs,
        elapsedMs: event.elapsedMs,
        hold: nextPeakHold(prev.sessionId === sessionId ? prev.hold : EMPTY_PEAK_HOLD, event.peakDbfs, event.elapsedMs),
      }));
    });
    return () => subscription.remove();
  }, [sessionId]);

  const current = sessionId !== null && level.sessionId === sessionId ? level : IDLE;
  return {
    rmsFraction: dbfsToFraction(current.rmsDbfs),
    peakHoldFraction: dbfsToFraction(current.hold.dbfs),
    rmsLabel: formatDbfs(current.rmsDbfs),
    peakLabel: formatDbfs(current.peakDbfs),
    elapsedLabel: formatElapsed(current.elapsedMs),
  };
}
