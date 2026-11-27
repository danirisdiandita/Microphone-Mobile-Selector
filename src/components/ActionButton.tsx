import { Button, FilledTonalButton, Host, OutlinedButton, Text, TextButton } from '@expo/ui/jetpack-compose';
import { defaultMinSize } from '@expo/ui/jetpack-compose/modifiers';

import { useTheme } from '@/theme';

type Variant = 'primary' | 'tonal' | 'outlined' | 'text' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
};

const COMPONENTS = {
  primary: Button,
  danger: Button,
  tonal: FilledTonalButton,
  outlined: OutlinedButton,
  text: TextButton,
} as const;

export function ActionButton({ label, onPress, variant = 'primary', disabled = false }: Props) {
  const { colors, scheme, touchTarget } = useTheme();
  const Component = COMPONENTS[variant];
  const palette = {
    primary: { containerColor: colors.accent, contentColor: colors.accentText },
    danger: { containerColor: colors.danger, contentColor: colors.surface },
    tonal: { containerColor: colors.accentMuted, contentColor: colors.accent },
    outlined: { containerColor: 'transparent', contentColor: colors.textPrimary },
    text: { containerColor: 'transparent', contentColor: colors.accent },
  }[variant];
  const content = disabled ? colors.textTertiary : palette.contentColor;
  return (
    <Host
      matchContents
      colorScheme={scheme}
      colorOverrides={{ primary: colors.accent, outline: colors.borderStrong }}
    >
      <Component
        onClick={onPress}
        enabled={!disabled}
        modifiers={[defaultMinSize({ minHeight: touchTarget })]}
        colors={{
          ...palette,
          disabledContainerColor: variant === 'outlined' || variant === 'text' ? 'transparent' : colors.surfaceRaised,
          disabledContentColor: colors.textTertiary,
        }}
      >
        <Text color={content} style={{ fontSize: 14, fontWeight: '600' }}>
          {label}
        </Text>
      </Component>
    </Host>
  );
}
