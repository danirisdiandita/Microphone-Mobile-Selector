type Hex = `#${string}`;

export type ColorTokens = {
  background: Hex;
  surface: Hex;
  surfaceRaised: Hex;
  border: Hex;
  borderStrong: Hex;
  textPrimary: Hex;
  textSecondary: Hex;
  textTertiary: Hex;
  accent: Hex;
  accentText: Hex;
  accentMuted: Hex;
  success: Hex;
  successMuted: Hex;
  warning: Hex;
  warningMuted: Hex;
  danger: Hex;
  dangerMuted: Hex;
  meterTrack: Hex;
};

export const lightColors: ColorTokens = {
  background: '#F7F7F8',
  surface: '#FFFFFF',
  surfaceRaised: '#F1F1F3',
  border: '#E4E4E8',
  borderStrong: '#CFCFD6',
  textPrimary: '#16161A',
  textSecondary: '#55555F',
  textTertiary: '#7C7C88',
  accent: '#5E6AD2',
  accentText: '#FFFFFF',
  accentMuted: '#E8EAFA',
  success: '#2F7D4F',
  successMuted: '#E3F2E9',
  warning: '#9A6200',
  warningMuted: '#FBF0DC',
  danger: '#B3393B',
  dangerMuted: '#FBE6E6',
  meterTrack: '#E4E4E8',
};

export const darkColors: ColorTokens = {
  background: '#0E0E11',
  surface: '#16161A',
  surfaceRaised: '#1E1E23',
  border: '#26262C',
  borderStrong: '#36363E',
  textPrimary: '#EDEDF0',
  textSecondary: '#A3A3AE',
  textTertiary: '#7A7A86',
  accent: '#7C85E0',
  accentText: '#0E0E11',
  accentMuted: '#23264A',
  success: '#5BBF85',
  successMuted: '#173323',
  warning: '#E0A84A',
  warningMuted: '#3A2C12',
  danger: '#E06C6E',
  dangerMuted: '#3D1A1B',
  meterTrack: '#26262C',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { card: 12, control: 8, pill: 999 } as const;

export const touchTarget = 48;

export const typography = {
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600' },
  heading: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.4 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  mono: { fontSize: 13, lineHeight: 18, fontWeight: '500', fontVariant: ['tabular-nums'] },
} as const;

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export function toneColors(colors: ColorTokens, tone: Tone): { fg: string; bg: string } {
  switch (tone) {
    case 'neutral':
      return { fg: colors.textSecondary, bg: colors.surfaceRaised };
    case 'accent':
      return { fg: colors.accent, bg: colors.accentMuted };
    case 'success':
      return { fg: colors.success, bg: colors.successMuted };
    case 'warning':
      return { fg: colors.warning, bg: colors.warningMuted };
    case 'danger':
      return { fg: colors.danger, bg: colors.dangerMuted };
  }
}
