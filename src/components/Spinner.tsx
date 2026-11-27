import { CircularProgressIndicator, Host } from '@expo/ui/jetpack-compose';
import { size } from '@expo/ui/jetpack-compose/modifiers';

import { useTheme } from '@/theme';

export function Spinner({ diameter = 24 }: { diameter?: number }) {
  const { colors } = useTheme();
  return (
    <Host matchContents>
      <CircularProgressIndicator color={colors.accent} trackColor="transparent" modifiers={[size(diameter, diameter)]} />
    </Host>
  );
}
