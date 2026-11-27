import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

type Props = { title: string; trailing?: ReactNode; children: ReactNode };

export function Section({ title, trailing, children }: Props) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 }}>
        <AppText variant="label" color="tertiary">
          {title}
        </AppText>
        {trailing}
      </View>
      {children}
    </View>
  );
}
