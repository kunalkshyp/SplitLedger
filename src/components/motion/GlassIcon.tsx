import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/theme/ThemeProvider';

interface GlassIconProps {
  name: keyof typeof Ionicons.glyphMap;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  accent?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}

const SIZE_MAP = {
  sm: { box: 36, icon: 18, radius: 10 },
  md: { box: 46, icon: 22, radius: 14 },
  lg: { box: 56, icon: 26, radius: 16 },
};

export function GlassIcon({
  name,
  label,
  size = 'md',
  accent = false,
  disabled = false,
  onPress,
}: GlassIconProps) {
  const theme = useTheme();
  const dims = SIZE_MAP[size];

  const handlePress = () => {
    if (disabled || !onPress) return;
    Haptics.selectionAsync().catch(() => {});
    onPress();
  };

  const inner = (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.glassBox,
          {
            width: dims.box,
            height: dims.box,
            borderRadius: dims.radius,
            backgroundColor: accent ? theme.colors.accentSoft : theme.colors.glassSurface,
            borderColor: accent ? theme.colors.accent : theme.colors.glassBorder,
            opacity: disabled ? 0.45 : 1,
          },
        ]}
      >
        <View
          style={[
            styles.highlightEdge,
            { backgroundColor: theme.colors.glassHighlight },
          ]}
        />
        <Ionicons
          name={name}
          size={dims.icon}
          color={accent ? theme.colors.accent : theme.colors.textPrimary}
        />
      </View>
      {label ? (
        <Text
          numberOfLines={1}
          style={[
            theme.typography.caption,
            styles.label,
            { color: disabled ? theme.colors.textMuted : theme.colors.textSecondary },
          ]}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );

  if (!onPress) {
    return inner;
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label ?? String(name)}
      style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.94 : 1 }] }]}
    >
      {inner}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 6,
  },
  glassBox: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'hidden',
  },
  highlightEdge: {
    position: 'absolute',
    top: 0,
    left: 6,
    right: 6,
    height: 1,
    opacity: 0.6,
  },
  label: {
    fontSize: 12,
    textAlign: 'center',
  },
});
