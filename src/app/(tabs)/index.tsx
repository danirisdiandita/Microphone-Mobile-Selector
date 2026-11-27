import { Fragment } from 'react';

import { ActionButton } from '@/components/ActionButton';
import { AppText } from '@/components/AppText';
import { Banner } from '@/components/Banner';
import { Card } from '@/components/Card';
import { DeviceOption } from '@/components/DeviceOption';
import { Divider } from '@/components/Divider';
import { ErrorBanner } from '@/components/ErrorBanner';
import { QueryState } from '@/components/QueryState';
import { RouteSummary } from '@/components/RouteSummary';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { useDisconnectNotice } from '@/hooks/useDisconnectNotice';
import { useMicrophoneDevices } from '@/hooks/useMicrophoneDevices';
import { usePreferredMicrophone } from '@/hooks/usePreferredMicrophone';
import { useRecording } from '@/hooks/useRecording';

export default function DevicesScreen() {
  const devices = useMicrophoneDevices();
  const preferred = usePreferredMicrophone();
  const recording = useRecording();
  const { notice, dismiss } = useDisconnectNotice();
  const locked = preferred.lockedReason !== null;

  return (
    <Screen
      title="MicCheck"
      subtitle="Choose the input Android should try first"
      action={
        <ActionButton
          label={devices.isRefreshing ? 'Refreshing…' : 'Refresh'}
          variant="text"
          onPress={devices.refresh}
          disabled={devices.isRefreshing}
        />
      }
    >
      {notice ? (
        <Banner tone="warning" title={notice.message} message="The next recording uses the system default input.">
          <ActionButton label="Dismiss" variant="text" onPress={dismiss} />
        </Banner>
      ) : null}

      <Section title="Route">
        <RouteSummary preferredLabel={preferred.preferredLabel} route={recording.route} />
      </Section>

      <Section title="Inputs">
        {preferred.lockedReason ? (
          <Banner tone="accent" title="Recording in progress" message={preferred.lockedReason} />
        ) : null}
        {preferred.selectError ? <ErrorBanner error={preferred.selectError} onRetry={devices.refresh} /> : null}
        <QueryState view={devices.view} loadingLabel="Scanning inputs…" onRetry={devices.refresh}>
          {() => (
            <Card style={{ gap: 0, paddingVertical: 4 }}>
              <DeviceOption
                title="System default"
                subtitle="Let Android choose the input"
                selected={preferred.preferredId === null}
                pending={preferred.pendingId === null}
                disabled={locked}
                onSelect={() => preferred.select(null)}
              />
              {devices.inputs.map((input) => (
                <Fragment key={input.id}>
                  <Divider />
                  <DeviceOption
                    title={input.name}
                    subtitle={input.typeLabel}
                    badge={input.kindLabel}
                    selected={preferred.preferredId === input.id}
                    pending={preferred.pendingId === input.id}
                    disabled={locked}
                    onSelect={() => preferred.select(input.id)}
                  />
                </Fragment>
              ))}
              {devices.inputs.length === 0 ? (
                <>
                  <Divider />
                  <AppText color="secondary" style={{ paddingVertical: 16 }}>
                    Android reports no microphone inputs. Connect a microphone, then refresh.
                  </AppText>
                </>
              ) : null}
            </Card>
          )}
        </QueryState>
        <AppText variant="caption" color="tertiary">
          Your choice applies only to MicCheck&apos;s own test recordings. It is a request: Android may still route a
          different input, which the Test tab reports.
        </AppText>
      </Section>
    </Screen>
  );
}
