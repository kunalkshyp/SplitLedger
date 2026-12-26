import { Platform, TextStyle } from 'react-native';

export const fontFamilies = {
  jakartaSemiBold: 'PlusJakartaSans_600SemiBold',
  jakartaBold: 'PlusJakartaSans_700Bold',
  interRegular: 'Inter_400Regular',
  interMedium: 'Inter_500Medium',
  interSemiBold: 'Inter_600SemiBold',
  interBold: 'Inter_700Bold',
} as const;

const SYSTEM_FALLBACK = Platform.select({
  android: 'sans-serif',
  ios: 'System',
  default: 'System',
});

export interface TypographyScale {
  display: TextStyle;
  brand: TextStyle;
  screenHeading: TextStyle;
  sectionHeading: TextStyle;
  /** Alias for screenHeading */
  title: TextStyle;
  /** Alias for sectionHeading */
  subtitle: TextStyle;
  button: TextStyle;
  body: TextStyle;
  bodyMedium: TextStyle;
  navigation: TextStyle;
  supporting: TextStyle;
  /** Alias for supporting */
  caption: TextStyle;
  captionMedium: TextStyle;
  label: TextStyle;
  amountHero: TextStyle;
  amountLarge: TextStyle;
  amountMedium: TextStyle;
  amountSmall: TextStyle;
}

export function createTypography(fontsLoaded = false): TypographyScale {
  const f = (custom: string, fallbackWeight: TextStyle['fontWeight']): TextStyle =>
    fontsLoaded
      ? { fontFamily: custom }
      : { fontFamily: SYSTEM_FALLBACK, fontWeight: fallbackWeight };

  const screenHeading: TextStyle = {
    ...f(fontFamilies.jakartaSemiBold, '600'),
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.35,
  };

  const sectionHeading: TextStyle = {
    ...f(fontFamilies.jakartaSemiBold, '600'),
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
  };

  const supporting: TextStyle = {
    ...f(fontFamilies.interRegular, '400'),
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0,
  };

  return {
    display: {
      ...f(fontFamilies.jakartaBold, '700'),
      fontSize: 34,
      lineHeight: 40,
      letterSpacing: -0.6,
    },
    brand: {
      ...f(fontFamilies.jakartaBold, '700'),
      fontSize: 26,
      lineHeight: 32,
      letterSpacing: -0.4,
    },
    screenHeading,
    sectionHeading,
    title: screenHeading,
    subtitle: sectionHeading,
    button: {
      ...f(fontFamilies.jakartaSemiBold, '600'),
      fontSize: 15,
      lineHeight: 20,
      letterSpacing: 0.1,
    },
    body: {
      ...f(fontFamilies.interRegular, '400'),
      fontSize: 15,
      lineHeight: 22,
      letterSpacing: 0,
    },
    bodyMedium: {
      ...f(fontFamilies.interMedium, '500'),
      fontSize: 15,
      lineHeight: 22,
      letterSpacing: 0,
    },
    navigation: {
      ...f(fontFamilies.interMedium, '500'),
      fontSize: 12,
      lineHeight: 16,
      letterSpacing: 0.1,
    },
    supporting,
    caption: supporting,
    captionMedium: {
      ...f(fontFamilies.interMedium, '500'),
      fontSize: 13,
      lineHeight: 18,
      letterSpacing: 0,
    },
    label: {
      ...f(fontFamilies.interSemiBold, '600'),
      fontSize: 11,
      lineHeight: 14,
      letterSpacing: 0.7,
    },
    amountHero: {
      ...f(fontFamilies.interBold, '700'),
      fontSize: 30,
      lineHeight: 36,
      letterSpacing: -0.4,
      fontVariant: ['tabular-nums'],
    },
    amountLarge: {
      ...f(fontFamilies.interBold, '700'),
      fontSize: 24,
      lineHeight: 30,
      letterSpacing: -0.3,
      fontVariant: ['tabular-nums'],
    },
    amountMedium: {
      ...f(fontFamilies.interSemiBold, '600'),
      fontSize: 16,
      lineHeight: 22,
      letterSpacing: 0,
      fontVariant: ['tabular-nums'],
    },
    amountSmall: {
      ...f(fontFamilies.interSemiBold, '600'),
      fontSize: 13,
      lineHeight: 18,
      letterSpacing: 0,
      fontVariant: ['tabular-nums'],
    },
  };
}

export const typography = createTypography(false);
