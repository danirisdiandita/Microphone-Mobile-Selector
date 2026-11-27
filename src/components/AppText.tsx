import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/theme';

type Variant = 'title' | 'heading' | 'body' | 'label' | 'caption' | 'mono';
type Color = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'success' | 'warning' | 'danger';

type Props = TextProps & { variant?: Variant; color?: Color };

export function AppText({ variant = 'body', color = 'primary', style, ...rest }: Props) {
  const { colors, typography } = useTheme();
  const palette: Record<Color, string> = {
    primary: colors.textPrimary,
    secondary: colors.textSecondary,
    tertiary: colors.textTertiary,
    accent: colors.accent,
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
  };
  return (
    <Text
      {...rest}
      style={[typography[variant], { color: palette[color] }, variant === 'label' && { textTransform: 'uppercase' }, style]}
    />
  );
}
