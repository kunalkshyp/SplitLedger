import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';

export interface WheelOption<T extends string> {
  value: T;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

interface OptionWheelProps<T extends string> {
  options: WheelOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
  title?: string;
}

/**
 * Radial Option Wheel with smooth spring expansion, haptic feedback,
 * and an always-accessible segmented bar alternative.
 */
export function OptionWheel<T extends string>({
  options,
  selected,
  onSelect,
  title = 'Split Method',
}: OptionWheelProps<T>) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(false);

  const handleSelect = (val: T) => {
    Haptics.selectionAsync().catch(() => {});
    onSelect(val);
    setExpanded(false);
  };

  const arcStyle = useAnimatedStyle(() => ({
    opacity: reducedMotion ? (expanded ? 1 : 0) : withSpring(expanded ? 1 : 0),
    transform: [
      {
        scale: reducedMotion ? 1 : withSpring(expanded ? 1 : 0.85, { damping: 15 }),
      },
    ],
  }));

  const current = options.find((o) => o.value === selected) ?? options[0];

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[theme.typography.captionMedium, { color: theme.colors.textSecondary }]}>
          {title}
        </Text>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setExpanded((e) => !e);
          }}
          accessibilityRole="button"
          accessibilityLabel="Toggle radial option wheel"
          style={[
            styles.wheelToggle,
            { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accent },
          ]}
        >
          <Ionicons name="aperture-outline" size={14} color={theme.colors.accent} />
          <Text style={[theme.typography.captionMedium, { color: theme.colors.accent }]}>
            {expanded ? 'Close Wheel' : `Wheel: ${current?.label ?? ''}`}
          </Text>
        </Pressable>
      </View>

      {expanded ? (
        <Animated.View
          style={[
            styles.radialArc,
            arcStyle,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: theme.colors.glassBorder,
            },
          ]}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === selected;
            const offsetY = idx === 1 ? -10 : 6;
            return (
              <Pressable
                key={opt.value}
                onPress={() => handleSelect(opt.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.radialNode,
                  {
                    transform: [{ translateY: offsetY }],
                    backgroundColor: isSelected
                      ? theme.colors.accent
                      : theme.colors.glassSurface,
                    borderColor: isSelected
                      ? theme.colors.accent
                      : theme.colors.glassBorder,
                  },
                ]}
              >
                <Ionicons
                  name={opt.icon}
                  size={18}
                  color={isSelected ? theme.colors.accentText : theme.colors.textPrimary}
                />
                <Text
                  style={[
                    theme.typography.captionMedium,
                    {
                      color: isSelected
                        ? theme.colors.accentText
                        : theme.colors.textPrimary,
                    },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </Animated.View>
      ) : null}

      {/* Accessible segmented bar alternative */}
      <View
        style={[
          styles.segmentedBar,
          { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
        ]}
      >
        {options.map((opt) => {
          const isSelected = opt.value === selected;
          return (
            <Pressable
              key={opt.value}
              onPress={() => handleSelect(opt.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              style={[
                styles.segmentItem,
                isSelected && {
                  backgroundColor: theme.colors.accent,
                },
              ]}
            >
              <Ionicons
                name={opt.icon}
                size={15}
                color={isSelected ? theme.colors.accentText : theme.colors.textSecondary}
              />
              <Text
                style={[
                  theme.typography.captionMedium,
                  {
                    color: isSelected
                      ? theme.colors.accentText
                      : theme.colors.textSecondary,
                  },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wheelToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  radialArc: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  radialNode: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 84,
    height: 70,
    borderRadius: 22,
    borderWidth: 1,
    gap: 4,
  },
  segmentedBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 9,
    gap: 5,
  },
});
