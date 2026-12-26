export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  positive: string;
  positiveSoft: string;
  negative: string;
  negativeSoft: string;
  warning: string;
  warningSoft: string;
}

export const lightColors: ThemeColors = {
  background: '#F7F6F2',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EFECE6',
  border: '#E2DFD7',
  borderSubtle: '#ECEAE3',
  textPrimary: '#141B29',
  textSecondary: '#475569',
  textMuted: '#788296',
  accent: '#0F172A',
  accentText: '#FFFFFF',
  accentSoft: '#E2E8F0',
  positive: '#0D7A5F',
  positiveSoft: '#E6F5F0',
  negative: '#B9382C',
  negativeSoft: '#FCECEA',
  warning: '#9A6700',
  warningSoft: '#FEF5E0',
};

export const darkColors: ThemeColors = {
  background: '#0B111E',
  surface: '#131C2E',
  surfaceElevated: '#1A253B',
  surfaceMuted: '#192235',
  border: '#25324B',
  borderSubtle: '#1D283E',
  textPrimary: '#F1F5F9',
  textSecondary: '#A8B3C7',
  textMuted: '#707E99',
  accent: '#2DD4BF',
  accentText: '#08121E',
  accentSoft: '#12343A',
  positive: '#34D399',
  positiveSoft: '#0F2E26',
  negative: '#F87171',
  negativeSoft: '#35181C',
  warning: '#FBBF24',
  warningSoft: '#33260F',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' as const, letterSpacing: -0.3 },
  subtitle: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' as const },
  bodyMedium: { fontSize: 15, lineHeight: 21, fontWeight: '500' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  captionMedium: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
  label: { fontSize: 11, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.6 },
} as const;
