import React from 'react';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

interface FoldSendProps {
  triggerKey: number;
  children: React.ReactNode;
}

/**
 * Non-blocking folding envelope animation for export/share/invite actions.
 * Runs purely visually alongside the immediate file/share operation.
 */
export function FoldSend({ triggerKey, children }: FoldSendProps) {
  const reducedMotion = useReducedMotion();
  const foldProgress = useSharedValue(0);

  React.useEffect(() => {
    if (triggerKey === 0 || reducedMotion) return;
    foldProgress.value = withSequence(
      withTiming(1, { duration: 160 }),
      withTiming(0, { duration: 220 }),
    );
  }, [foldProgress, reducedMotion, triggerKey]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { perspective: 800 },
      { rotateX: `${foldProgress.value * -14}deg` },
      { scale: 1 - foldProgress.value * 0.04 },
    ],
  }));

  return <Animated.View style={style}>{children}</Animated.View>;
}
