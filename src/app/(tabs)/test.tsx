import { View } from 'react-native';

import { ActionButton } from '@/components/ActionButton';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Card } from '@/components/Card';
import { ErrorBanner } from '@/components/ErrorBanner';
import { KeyValueRow } from '@/components/KeyValueRow';
import { LevelMeter } from '@/components/LevelMeter';
import { QueryState } from '@/components/QueryState';
import { RecordingIndicator } from '@/components/RecordingIndicator';
import { RouteSummary } from '@/components/RouteSummary';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { useAudioLevel } from '@/hooks/useAudioLevel';
import { useDisconnectNotice } from '@/hooks/useDisconnectNotice';
import { useMicrophonePermission } from '@/hooks/useMicrophonePermission';
import { usePlayback } from '@/hooks/usePlayback';
import { usePreferredMicrophone } from '@/hooks/usePreferredMicrophone';
import { useRecording } from '@/hooks/useRecording';
import { useTheme } from '@/theme';

export default function TestScreen() {
  const { spacing } = useTheme();
  const recording = useRecording();
  const level = useAudioLevel();
  const permission = useMicrophonePermission();
  const preferred = usePreferredMicrophone();
  const playback = usePlayback(recording.lastRecording?.uri ?? null);
  const { notice, dismiss } = useDisconnectNotice();
  const route = recording.route;
  const showRouteWarning = recording.isActive && (route.tone === 'warning' || route.tone === 'danger');

  return (
    <Screen title="Test" subtitle="Record up to 60 seconds and check the real route">
      {notice ? (
        <Banner tone="warning" title={notice.message}>
          <ActionButton label="Dismiss" variant="text" onPress={dismiss} />
        </Banner>
      ) : null}

      <QueryState view={recording.view} loadingLabel="Checking recorder…" onRetry={recording.refresh}>
        {() => (
          <>
            <Section title="Route">
              <RouteSummary preferredLabel={preferred.preferredLabel} route={route} />
              {showRouteWarning ? <Banner tone={route.tone} title={route.headline} message={route.detail} /> : null}
            </Section>

            {permission.state === 'blocked' ? (
              <Banner
                tone="danger"
                title="Microphone access is blocked"
                message="Android will not ask again. Open Settings, allow Microphone for MicCheck, then come back."
              >
                <ActionButton label="Open Settings" variant="tonal" onPress={permission.openSettings} />
              </Banner>
            ) : permission.state === 'denied' || recording.permissionDenied ? (
              <Banner
                tone="warning"
                title="Microphone access needed"
                message="MicCheck records a short local clip to measure levels and check routing. Nothing leaves your phone."
              >
                <ActionButton label="Allow and start" variant="tonal" onPress={recording.start} />
              </Banner>
            ) : null}

            {recording.error ? (
              <ErrorBanner
                error={recording.error}
                onRetry={recording.isActive ? undefined : recording.start}
                onDismiss={recording.dismissError}
              />
            ) : null}

            <Section
              title="Live input"
              trailing={recording.isActive ? <RecordingIndicator label={recording.isStopping ? 'Stopping' : 'Recording'} /> : null}
            >
              <Card style={{ gap: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                  <AppText variant="title" style={{ fontVariant: ['tabular-nums'] }}>
                    {level.elapsedLabel}
                    <AppText color="tertiary"> / {recording.limitLabel}</AppText>
                  </AppText>
                  <AppText variant="caption" color="secondary">
                    {recording.sampleRateLabel}
                  </AppText>
                </View>
                <LevelMeter level={level.rmsFraction} peakHold={level.peakHoldFraction} active={recording.isActive} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <AppText variant="mono" color="secondary">
                    RMS {level.rmsLabel}
                  </AppText>
                  <AppText variant="mono" color="secondary">
                    Peak {level.peakLabel}
                  </AppText>
                </View>
                <AppText variant="caption" color="tertiary">
                  Silence is not proof of a hardware fault. A quiet meter can mean a muted or unpowered device, or that
                  Android routed a different input.
                </AppText>
                {recording.isActive ? (
                  <ActionButton
                    label={recording.isStopping ? 'Stopping…' : 'Stop'}
                    variant="danger"
                    onPress={recording.stop}
                    disabled={recording.isStopping}
                  />
                ) : (
                  <ActionButton
                    label={recording.isStarting ? 'Starting…' : 'Start test'}
                    onPress={recording.start}
                    disabled={recording.isStarting || permission.state === 'blocked'}
                  />
                )}
              </Card>
            </Section>

            {recording.lastRecording && !recording.isActive ? (
              <Section title="Last recording">
                <Card>
                  <KeyValueRow label="Duration" value={recording.lastRecording.durationLabel} />
                  <KeyValueRow label="Size" value={recording.lastRecording.sizeLabel} />
                  <KeyValueRow label="Sample rate" value={`${recording.lastRecording.sampleRateLabel}, mono, 16-bit`} />
                  <KeyValueRow
                    label="Stopped"
                    value={recording.lastRecording.stopReasonLabel}
                    valueColor={recording.lastRecording.stoppedByProblem ? 'warning' : 'primary'}
                  />
                  {playback.error ? <ErrorBanner error={playback.error} onRetry={playback.play} /> : null}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
                    {playback.isPlaying ? (
                      <ActionButton label="Stop playback" variant="tonal" onPress={playback.stop} />
                    ) : (
                      <ActionButton
                        label={playback.isLoading ? 'Loading…' : 'Play'}
                        variant="tonal"
                        onPress={playback.play}
                        disabled={playback.isLoading}
                      />
                    )}
                    <ActionButton
                      label={recording.isDiscarding ? 'Discarding…' : 'Discard'}
                      variant="outlined"
                      onPress={recording.discard}
                      disabled={recording.isDiscarding}
                    />
                  </View>
                </Card>
              </Section>
            ) : null}
          </>
        )}
      </QueryState>
    </Screen>
  );
}
