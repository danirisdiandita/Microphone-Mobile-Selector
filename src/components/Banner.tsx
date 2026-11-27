import type { ReactNode } from 'react';
import { View } from 'react-native';

import { toneColors, useTheme, type Tone } from '@/theme';

import { AppText } from './AppText';

type Props = { tone: Tone; title: string; message?: string; children?: ReactNode };

export function Banner({ tone, title, message, children }: Props) {
  const theme = useTheme();
  const { fg, bg } = toneColors(theme.colors, tone);
  return (
    <View
      accessibilityRole={tone === 'danger' || tone === 'warning' ? 'alert' : undefined}
      style={{
        backgroundColor: bg,
        borderRadius: theme.radius.card,
        borderLeftWidth: 3,
        borderLeftColor: fg,
        padding: theme.spacing.md,
        gap: theme.spacing.xs,
      }}
    >
      <AppText variant="heading" style={{ color: fg }}>
        {title}
      </AppText>
      {message ? <AppText color="secondary">{message}</AppText> : null}
      {children ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: theme.spacing.xs }}>
          {children}
        </View>
      ) : null}
    </View>
  );
}
