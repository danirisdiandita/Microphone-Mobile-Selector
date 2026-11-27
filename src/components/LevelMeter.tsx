import { Host, LinearProgressIndicator } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, height } from '@expo/ui/jetpack-compose/modifiers';
import { View } from 'react-native';

import { useTheme } from '@/theme';

type Props = { level: number; peakHold: number; active: boolean };

const BAR_HEIGHT = 10;

export function LevelMeter({ level, peakHold, active }: Props) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(level * 100) }}
      style={{ height: BAR_HEIGHT + 4, justifyContent: 'center' }}
    >
      <Host style={{ height: BAR_HEIGHT }}>
        <LinearProgressIndicator
          progress={level}
          color={active ? colors.accent : colors.textTertiary}
          trackColor={colors.meterTrack}
          strokeCap="butt"
          gapSize={0}
          modifiers={[fillMaxWidth(), height(BAR_HEIGHT)]}
        />
      </Host>
      {active && peakHold > 0 ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: `${peakHold * 100}%`,
            top: 0,
            bottom: 0,
            width: 2,
            marginLeft: -1,
            backgroundColor: peakHold > 0.95 ? colors.danger : colors.textPrimary,
          }}
        />
      ) : null}
    </View>
  );
}
