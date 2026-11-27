import { useMutation } from '@tanstack/react-query';
import { useAudioPlayerStatus } from 'expo-audio';

import { toMicrophoneError } from '@/domain/errors';
import { getPlayer, playRecording, stopPlayback } from '@/services/playback';

export function usePlayback(uri: string | null) {
  const status = useAudioPlayerStatus(getPlayer());

  const play = useMutation({ retry: false, mutationFn: (target: string) => playRecording(target) });
  const stop = useMutation({ retry: false, mutationFn: async () => stopPlayback() });

  return {
    isPlaying: uri !== null && status.playing,
    isLoading: play.isPending,
    error: toMicrophoneError(play.error ?? stop.error),
    play: () => {
      if (uri === null || play.isPending) return;
      stop.reset();
      play.mutate(uri);
    },
    stop: () => stop.mutate(),
  };
}
