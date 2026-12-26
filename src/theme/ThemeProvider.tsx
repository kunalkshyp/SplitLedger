import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import {
  createTypography,
  darkColors,
  lightColors,
  radii,
  spacing,
  ThemeColors,
  typography,
  TypographyScale,
} from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppTheme {
  mode: 'light' | 'dark';
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: TypographyScale;
}

const ThemeContext = createContext<AppTheme>({
  mode: 'light',
  colors: lightColors,
  spacing,
  radii,
  typography,
});

interface ThemeProviderProps {
  preference?: ThemePreference;
  fontsLoaded?: boolean;
  children: React.ReactNode;
}

export function ThemeProvider({
  preference = 'system',
  fontsLoaded = false,
  children,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const mode: 'light' | 'dark' =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;

  const value: AppTheme = {
    mode,
    colors: mode === 'dark' ? darkColors : lightColors,
    spacing,
    radii,
    typography: createTypography(fontsLoaded),
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  return useContext(ThemeContext);
}
