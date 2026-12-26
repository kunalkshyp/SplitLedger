export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  glassSurface: string;
  glassBorder: string;
  glassHighlight: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  crtDeep: string;
  crtSecondary: string;
  positive: string;
  positiveSoft: string;
  negative: string;
  negativeSoft: string;
  warning: string;
  warningSoft: string;
}

export const lightColors: ThemeColors = {
  background: '#F5F7F5',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EAF0ED',
  glassSurface: 'rgba(255, 255, 255, 0.78)',
  glassBorder: 'rgba(15, 23, 20, 0.10)',
  glassHighlight: 'rgba(255, 255, 255, 0.90)',
  border: '#DCE4E0',
  borderSubtle: '#E8EEEB',
  textPrimary: '#0E1513',
  textSecondary: '#445750',
  textMuted: '#6F827B',
  accent: '#10B981',
  accentText: '#041A12',
  accentSoft: 'rgba(16, 185, 129, 0.14)',
  crtDeep: '#071510',
  crtSecondary: '#0D1F18',
  positive: '#059669',
  positiveSoft: 'rgba(5, 150, 105, 0.12)',
  negative: '#DC2626',
  negativeSoft: 'rgba(220, 38, 38, 0.10)',
  warning: '#B45309',
  warningSoft: 'rgba(180, 83, 9, 0.12)',
};

export const darkColors: ThemeColors = {
  background: '#0B0F0E',
  surface: '#121816',
  surfaceElevated: '#18201D',
  surfaceMuted: '#151D1A',
  glassSurface: 'rgba(255, 255, 255, 0.06)',
  glassBorder: 'rgba(255, 255, 255, 0.12)',
  glassHighlight: 'rgba(255, 255, 255, 0.16)',
  border: '#232E2A',
  borderSubtle: '#1A2320',
  textPrimary: '#F5F7F5',
  textSecondary: '#9CAFA5',
  textMuted: '#677A71',
  accent: '#10B981',
  accentText: '#04150F',
  accentSoft: 'rgba(16, 185, 129, 0.16)',
  crtDeep: '#071510',
  crtSecondary: '#0D1F18',
  positive: '#10B981',
  positiveSoft: 'rgba(16, 185, 129, 0.15)',
  negative: '#F87171',
  negativeSoft: 'rgba(248, 113, 113, 0.15)',
  warning: '#FBBF24',
  warningSoft: 'rgba(251, 191, 36, 0.15)',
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
  xl: 22,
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
