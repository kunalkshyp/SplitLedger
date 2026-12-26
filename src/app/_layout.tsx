import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useUIStore } from '@/store/uiStore';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

function RootNavigator() {
  const theme = useTheme();
  const loadPreferences = useUIStore((s) => s.loadPreferences);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  return (
    <>
      <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTintColor: theme.colors.textPrimary,
          headerTitleStyle: theme.typography.sectionHeading,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="import" options={{ title: 'Import & Scan QR' }} />
        <Stack.Screen name="settings" options={{ title: 'App Settings' }} />
        <Stack.Screen name="groups/create" options={{ title: 'Create Group' }} />
        <Stack.Screen name="groups/[id]/index" options={{ title: 'Group Ledger' }} />
        <Stack.Screen name="groups/[id]/add-expense" options={{ title: 'Add Expense' }} />
        <Stack.Screen name="groups/[id]/balances" options={{ title: 'Balances' }} />
        <Stack.Screen name="groups/[id]/settlements" options={{ title: 'Settlements' }} />
        <Stack.Screen name="groups/[id]/settings" options={{ title: 'Group Settings' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const themePreference = useUIStore((s) => s.themePreference);
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider preference={themePreference} fontsLoaded={fontsLoaded}>
          <RootNavigator />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
