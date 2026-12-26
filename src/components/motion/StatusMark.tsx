import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';

export type StatusType = 'success' | 'error' | 'warning' | 'info';

interface StatusMarkProps {
  type: StatusType;
  message: string;
}

const ICON_MAP: Record<StatusType, keyof typeof Ionicons.glyphMap> = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  warning: 'warning',
  info: 'information-circle',
};

const PREFIX_MAP: Record<StatusType, string> = {
  success: 'Confirmed',
  error: 'Error',
  warning: 'Notice',
  info: 'Info',
};

export function StatusMark({ type, message }: StatusMarkProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(reducedMotion ? 1 : 0.75);

  useEffect(() => {
    if (reducedMotion) {
      scale.value = 1;
      return;
    }
    scale.value = 0.75;
    scale.value = withSpring(1, { damping: 14, stiffness: 180 });
  }, [message, reducedMotion, scale, type]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const palette = {
    success: { fg: theme.colors.positive, bg: theme.colors.positiveSoft },
    error: { fg: theme.colors.negative, bg: theme.colors.negativeSoft },
    warning: { fg: theme.colors.warning, bg: theme.colors.warningSoft },
    info: { fg: theme.colors.accent, bg: theme.colors.accentSoft },
  }[type];

  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.container,
        { backgroundColor: palette.bg, borderColor: palette.fg },
      ]}
    >
      <Animated.View style={iconStyle}>
        <Ionicons name={ICON_MAP[type]} size={20} color={palette.fg} />
      </Animated.View>
      <View style={styles.textWrap}>
        <Text style={[theme.typography.label, { color: palette.fg }]}>
          {PREFIX_MAP[type].toUpperCase()}
        </Text>
        <Text style={[theme.typography.captionMedium, { color: theme.colors.textPrimary }]}>
          {message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
});
