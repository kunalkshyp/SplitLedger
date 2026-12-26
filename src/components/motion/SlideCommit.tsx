import React, { useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';

interface SlideCommitProps {
  label: string;
  confirmButtonLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  onCommit: () => void;
}

const THUMB_SIZE = 48;
const TRACK_PADDING = 4;

/**
 * Slide-to-confirm interaction for deliberate financial actions (settlements, reversals),
 * paired with an accessible one-tap confirmation button alternative.
 */
export function SlideCommit({
  label,
  confirmButtonLabel = 'Tap to Confirm Instead',
  disabled = false,
  loading = false,
  onCommit,
}: SlideCommitProps) {
  const theme = useTheme();
  const [trackWidth, setTrackWidth] = useState(280);
  const translateX = useSharedValue(0);
  const maxTravel = Math.max(0, trackWidth - THUMB_SIZE - TRACK_PADDING * 2);

  const handleLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const triggerCommit = () => {
    if (disabled || loading) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onCommit();
  };

  const panGesture = Gesture.Pan()
    .enabled(!disabled && !loading)
    .onUpdate((event) => {
      const clamped = Math.max(0, Math.min(maxTravel, event.translationX));
      translateX.value = clamped;
    })
    .onEnd(() => {
      if (maxTravel > 0 && translateX.value >= maxTravel * 0.85) {
        translateX.value = withSpring(0, { damping: 16 });
        runOnJS(triggerCommit)();
      } else {
        translateX.value = withSpring(0, { damping: 16 });
      }
    });

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View style={styles.container}>
      <View
        onLayout={handleLayout}
        style={[
          styles.track,
          {
            backgroundColor: theme.colors.surfaceMuted,
            borderColor: disabled ? theme.colors.border : theme.colors.accent,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <Text
          style={[
            theme.typography.captionMedium,
            styles.trackLabel,
            { color: theme.colors.textSecondary },
          ]}
        >
          {loading ? 'Processing...' : label}
        </Text>
        <GestureDetector gesture={panGesture}>
          <Animated.View
            style={[
              styles.thumb,
              thumbStyle,
              { backgroundColor: theme.colors.accent },
            ]}
          >
            <Ionicons name="chevron-forward" size={22} color={theme.colors.accentText} />
          </Animated.View>
        </GestureDetector>
      </View>

      <Pressable
        onPress={triggerCommit}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel={confirmButtonLabel}
        style={({ pressed }) => [
          styles.altButton,
          {
            borderColor: theme.colors.border,
            opacity: disabled || loading ? 0.45 : pressed ? 0.7 : 1,
          },
        ]}
      >
        <Text style={[theme.typography.captionMedium, { color: theme.colors.textSecondary }]}>
          {confirmButtonLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  track: {
    height: THUMB_SIZE + TRACK_PADDING * 2,
    borderRadius: 999,
    borderWidth: 1,
    padding: TRACK_PADDING,
    justifyContent: 'center',
    position: 'relative',
  },
  trackLabel: {
    textAlign: 'center',
    paddingHorizontal: 52,
  },
  thumb: {
    position: 'absolute',
    left: TRACK_PADDING,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  altButton: {
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
});
