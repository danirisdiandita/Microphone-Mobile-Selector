import { Host, RadioButton } from '@expo/ui/jetpack-compose';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Badge } from './Badge';

type Props = {
  title: string;
  subtitle: string;
  badge?: string;
  selected: boolean;
  pending?: boolean;
  disabled: boolean;
  onSelect: () => void;
};

export function DeviceOption({ title, subtitle, badge, selected, pending = false, disabled, onSelect }: Props) {
  const { colors, spacing, touchTarget } = useTheme();
  return (
    <Pressable
      onPress={onSelect}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={`${title}, ${subtitle}`}
      style={({ pressed }) => ({
        minHeight: touchTarget + spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.xs,
        opacity: disabled && !selected ? 0.55 : 1,
        backgroundColor: pressed ? colors.surfaceRaised : 'transparent',
      })}
    >
      <Host matchContents>
        <RadioButton
          selected={selected}
          enabled={!disabled}
          onClick={onSelect}
          colors={{
            selectedColor: colors.accent,
            unselectedColor: colors.borderStrong,
            disabledSelectedColor: colors.textTertiary,
            disabledUnselectedColor: colors.border,
          }}
        />
      </Host>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="heading" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="caption" color="secondary" numberOfLines={1}>
          {pending ? 'Applying…' : subtitle}
        </AppText>
      </View>
      {badge ? <Badge label={badge} /> : null}
    </Pressable>
  );
}
