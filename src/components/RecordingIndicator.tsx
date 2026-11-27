import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

export function RecordingIndicator({ label }: { label: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger }} />
      <AppText variant="label" color="danger">
        {label}
      </AppText>
    </View>
  );
}
