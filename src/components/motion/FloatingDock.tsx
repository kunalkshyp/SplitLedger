import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';

interface DockItem {
  route: '/' | '/import' | '/settings';
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}

const DOCK_ITEMS: DockItem[] = [
  { route: '/', label: 'Groups', icon: 'layers-outline', activeIcon: 'layers' },
  { route: '/import', label: 'Import', icon: 'qr-code-outline', activeIcon: 'qr-code' },
  { route: '/settings', label: 'Settings', icon: 'settings-outline', activeIcon: 'settings' },
];

export function FloatingDock() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  const handleNavigate = (route: DockItem['route']) => {
    if (pathname === route) return;
    Haptics.selectionAsync().catch(() => {});
    router.replace(route);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: Math.max(insets.bottom, 12) + 6 }]}
    >
      <BlurView
        intensity={theme.mode === 'dark' ? 40 : 55}
        tint={theme.mode === 'dark' ? 'dark' : 'light'}
        style={[
          styles.dock,
          {
            backgroundColor: theme.colors.glassSurface,
            borderColor: theme.colors.glassBorder,
          },
        ]}
      >
        {DOCK_ITEMS.map((item) => {
          const isActive =
            item.route === '/'
              ? pathname === '/' || pathname === '/index'
              : pathname === item.route;

          return (
            <Pressable
              key={item.route}
              onPress={() => handleNavigate(item.route)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
              style={({ pressed }) => [
                styles.item,
                isActive && { backgroundColor: theme.colors.accentSoft },
                pressed && { opacity: 0.78 },
              ]}
            >
              <Ionicons
                name={isActive ? item.activeIcon : item.icon}
                size={20}
                color={isActive ? theme.colors.accent : theme.colors.textSecondary}
              />
              <Text
                style={[
                  theme.typography.captionMedium,
                  {
                    fontSize: 11,
                    color: isActive ? theme.colors.accent : theme.colors.textSecondary,
                  },
                ]}
              >
                {item.label}
              </Text>
              {isActive ? (
                <View style={[styles.dot, { backgroundColor: theme.colors.accent }]} />
              ) : null}
            </Pressable>
          );
        })}
      </BlurView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 50,
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    maxWidth: 360,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 16,
    gap: 3,
  },
  dot: {
    width: 14,
    height: 2.5,
    borderRadius: 2,
    marginTop: 1,
  },
});
