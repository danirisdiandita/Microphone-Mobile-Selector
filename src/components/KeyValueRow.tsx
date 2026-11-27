import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = { label: string; value: string; valueColor?: 'primary' | 'success' | 'warning' | 'danger' | 'secondary' };

export function KeyValueRow({ label, value, valueColor = 'primary' }: Props) {
  const { spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.xs }}>
      <AppText color="secondary" style={{ flexShrink: 0 }}>
        {label}
      </AppText>
      <AppText color={valueColor} style={{ flexShrink: 1, textAlign: 'right', fontWeight: '500' }}>
        {value}
      </AppText>
    </View>
  );
}
