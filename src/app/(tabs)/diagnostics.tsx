import { View } from 'react-native';

import { ActionButton } from '@/components/ActionButton';
import { AppText } from '@/components/AppText';
import { Badge } from '@/components/Badge';
import { Banner } from '@/components/Banner';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { ErrorBanner } from '@/components/ErrorBanner';
import { KeyValueRow } from '@/components/KeyValueRow';
import { QueryState } from '@/components/QueryState';
import { Screen } from '@/components/Screen';
import { Section } from '@/components/Section';
import { useDiagnostics } from '@/hooks/useDiagnostics';
import { useTheme } from '@/theme';

export default function DiagnosticsScreen() {
  const { spacing } = useTheme();
  const diagnostics = useDiagnostics();
  const details = diagnostics.details;

  return (
    <Screen
      title="Diagnostics"
      subtitle="What Android exposes right now"
      action={
        <ActionButton
          label={diagnostics.isRefreshing ? 'Refreshing…' : 'Refresh'}
          variant="text"
          onPress={diagnostics.refresh}
          disabled={diagnostics.isRefreshing}
        />
      }
    >
      <QueryState view={diagnostics.view} loadingLabel="Reading audio and USB state…" onRetry={diagnostics.refresh}>
        {() =>
          details ? (
            <>
              <Section title="System">
                <Card style={{ gap: 0 }}>
                  {details.summary.map((row) => (
                    <KeyValueRow key={row.label} label={row.label} value={row.value} />
                  ))}
                  <KeyValueRow
                    label="Last native error"
                    value={details.lastError ? details.lastError.code : 'None'}
                    valueColor={details.lastError ? 'danger' : 'secondary'}
                  />
                  {details.lastError ? (
                    <AppText variant="caption" color="tertiary">
                      {details.lastError.message}
                    </AppText>
                  ) : null}
                </Card>
              </Section>

              {details.outputOnly.length > 0 ? (
                <Banner
                  tone="warning"
                  title={`Possible output-only configuration: ${details.outputOnly.map((d) => d.name).join(', ')}`}
                  message={diagnostics.outputOnlyNote}
                />
              ) : null}

              <Section title={`Input endpoints (${details.inputs.length})`}>
                <EndpointList items={details.inputs} empty="No audio inputs exposed." />
              </Section>

              <Section title={`Output endpoints (${details.outputs.length})`}>
                <EndpointList items={details.outputs} empty="No audio outputs exposed." />
              </Section>

              <Section title={`Attached USB devices (${details.usbDevices.length})`}>
                <Card style={{ gap: spacing.sm }}>
                  {details.usbDevices.length === 0 ? (
                    <AppText color="secondary">No USB devices attached.</AppText>
                  ) : (
                    details.usbDevices.map((usb, index) => (
                      <View key={usb.key} style={{ gap: spacing.xs }}>
                        {index > 0 ? <Divider /> : null}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                          <AppText variant="heading" style={{ flex: 1 }}>
                            {usb.name}
                          </AppText>
                          {usb.hasAudioClass ? <Badge label="USB Audio Class" tone="accent" /> : null}
                        </View>
                        <AppText variant="mono" color="secondary">
                          {usb.ids}
                        </AppText>
                        <AppText variant="caption" color="tertiary">
                          Interfaces: {usb.classes}
                        </AppText>
                      </View>
                    ))
                  )}
                  <Divider />
                  <AppText variant="caption" color="tertiary">
                    {diagnostics.usbAudioClassCaveat}
                  </AppText>
                </Card>
              </Section>

              <Section title="Report">
                {diagnostics.copyError ? <ErrorBanner error={diagnostics.copyError} onRetry={diagnostics.copy} /> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <ActionButton
                    label={diagnostics.isCopying ? 'Copying…' : 'Copy report'}
                    variant="tonal"
                    onPress={diagnostics.copy}
                    disabled={diagnostics.isCopying}
                  />
                  {diagnostics.copied ? (
                    <AppText color="success" accessibilityLiveRegion="polite">
                      Copied to clipboard
                    </AppText>
                  ) : null}
                </View>
                <AppText variant="caption" color="tertiary">
                  The report stays on your phone until you paste it. It leaves out serial numbers and other hardware
                  identifiers.
                </AppText>
              </Section>
            </>
          ) : null
        }
      </QueryState>
    </Screen>
  );
}

function EndpointList({ items, empty }: { items: { id: number; name: string; typeLabel: string }[]; empty: string }) {
  const { spacing } = useTheme();
  return (
    <Card style={{ gap: 0 }}>
      {items.length === 0 ? (
        <AppText color="secondary">{empty}</AppText>
      ) : (
        items.map((item, index) => (
          <View key={item.id}>
            {index > 0 ? <Divider /> : null}
            <View style={{ paddingVertical: spacing.sm, gap: 2 }}>
              <AppText>{item.name}</AppText>
              <AppText variant="caption" color="tertiary">
                {item.typeLabel}
              </AppText>
            </View>
          </View>
        ))
      )}
    </Card>
  );
}
