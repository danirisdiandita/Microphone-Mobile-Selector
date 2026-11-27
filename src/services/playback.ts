import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

import { MicrophoneError } from '@/domain/errors';

const LOAD_TIMEOUT_MS = 4000;

let player: AudioPlayer | null = null;
let loadedUri: string | null = null;

/** One player for the app lifetime, shared by every screen, mirroring the single native recorder. */
export function getPlayer(): AudioPlayer {
  player ??= createAudioPlayer(null);
  return player;
}

function waitForLoad(p: AudioPlayer): Promise<void> {
  if (p.isLoaded) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      sub.remove();
      reject(new MicrophoneError('E_PLAYBACK_FAILED', 'The test recording could not be loaded for playback.'));
    }, LOAD_TIMEOUT_MS);
    const sub = p.addListener('playbackStatusUpdate', (status) => {
      if (!status.isLoaded) return;
      clearTimeout(timer);
      sub.remove();
      resolve();
    });
  });
}

export async function playRecording(uri: string): Promise<void> {
  const p = getPlayer();
  try {
    if (loadedUri !== uri) {
      p.replace({ uri });
      loadedUri = uri;
    }
    await waitForLoad(p);
    await p.seekTo(0);
    p.play();
  } catch (error) {
    loadedUri = null;
    if (error instanceof MicrophoneError) throw error;
    throw new MicrophoneError('E_PLAYBACK_FAILED', error instanceof Error ? error.message : 'Playback failed.');
  }
}

export function stopPlayback(): void {
  if (!player) return;
  player.pause();
}

/** Drops the reference to a file that is about to be deleted or replaced. */
export function unloadPlayback(): void {
  if (!player) return;
  player.pause();
  player.replace(null);
  loadedUri = null;
}
