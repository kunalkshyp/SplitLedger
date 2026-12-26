import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

interface CrtWarpBackgroundProps {
  height?: number;
  children?: React.ReactNode;
}

/**
 * React Bits-inspired CRT Warp background in #10B981 emerald.
 * Uses SVG barrel-warped grid lines + phosphor radial glow + subtle scanline drift,
 * with automatic static fallback when reduced motion is enabled.
 */
export function CrtWarpBackground({ height = 220, children }: CrtWarpBackgroundProps) {
  const reducedMotion = useReducedMotion();
  const scanOffset = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    scanOffset.value = withRepeat(
      withTiming(1, { duration: 4800, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [reducedMotion, scanOffset]);

  const scanStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanOffset.value * 16 - 8 }],
    opacity: 0.14 + scanOffset.value * 0.08,
  }));

  // Barrel-warped horizontal & vertical grid curves inside a 400x220 viewBox
  const warpedPaths = [
    'M 0 36 Q 200 18 400 36',
    'M 0 74 Q 200 62 400 74',
    'M 0 112 Q 200 112 400 112',
    'M 0 150 Q 200 162 400 150',
    'M 0 188 Q 200 206 400 188',
    'M 60 0 Q 38 110 60 220',
    'M 130 0 Q 118 110 130 220',
    'M 200 0 Q 200 110 200 220',
    'M 270 0 Q 282 110 270 220',
    'M 340 0 Q 362 110 340 220',
  ];

  return (
    <View style={[styles.container, { minHeight: height }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="crtGlow" cx="50%" cy="45%" rx="65%" ry="60%">
              <Stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
              <Stop offset="55%" stopColor="#0D1F18" stopOpacity="0.92" />
              <Stop offset="100%" stopColor="#071510" stopOpacity="1" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="220" fill="url(#crtGlow)" />
          {warpedPaths.map((d, idx) => (
            <Path
              key={idx}
              d={d}
              stroke="#10B981"
              strokeOpacity={idx === 2 || idx === 7 ? 0.24 : 0.12}
              strokeWidth={1}
              fill="none"
            />
          ))}
        </Svg>
        {!reducedMotion && <Animated.View style={[styles.scanBand, scanStyle]} />}
      </View>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#071510',
    overflow: 'hidden',
    position: 'relative',
  },
  scanBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '35%',
    height: 44,
    backgroundColor: '#10B981',
    opacity: 0.12,
  },
  content: {
    zIndex: 1,
  },
});
