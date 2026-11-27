import { useColorScheme } from 'react-native';

import { darkColors, lightColors, radius, spacing, touchTarget, typography, type ColorTokens } from './tokens';

export { toneColors, type ColorTokens, type Tone } from './tokens';

export type Theme = {
  scheme: 'light' | 'dark';
  colors: ColorTokens;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  touchTarget: number;
};

const themes: Record<Theme['scheme'], Theme> = {
  light: { scheme: 'light', colors: lightColors, spacing, radius, typography, touchTarget },
  dark: { scheme: 'dark', colors: darkColors, spacing, radius, typography, touchTarget },
};

export function useTheme(): Theme {
  return themes[useColorScheme() === 'dark' ? 'dark' : 'light'];
}
