import React, { useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

interface ScrollRevealProps {
  index?: number;
  delayMs?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Staggered progressive entrance animation for headings, descriptions,
 * onboarding blocks, empty states, and overview cards.
 */
export function ScrollReveal({
  index = 0,
  delayMs = 55,
  style,
  children,
}: ScrollRevealProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(
      index * delayMs,
      withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) }),
    );
  }, [delayMs, index, progress, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 12 }],
  }));

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
}
