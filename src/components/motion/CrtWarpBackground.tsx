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
import Svg, { Defs, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

interface CrtWarpBackgroundProps {
  height?: number;
  children?: React.ReactNode;
}

const WARPED_PATHS = [
  'M 0 36 Q 200 16 400 36',
  'M 0 74 Q 200 60 400 74',
  'M 0 112 Q 200 112 400 112',
  'M 0 150 Q 200 164 400 150',
  'M 0 188 Q 200 208 400 188',
  'M 56 0 Q 32 110 56 220',
  'M 128 0 Q 114 110 128 220',
  'M 200 0 Q 200 110 200 220',
  'M 272 0 Q 286 110 272 220',
  'M 344 0 Q 368 110 344 220',
];

const SCANLINE_YS = Array.from({ length: 28 }, (_, i) => i * 8);

/**
 * React Bits-inspired CRT Warp background in #10B981 emerald.
 * Renders a barrel-warped CRT grid, fine horizontal scanlines, and an ambient
 * phosphor sweep via Reanimated, with a static fallback when reduced motion is enabled.
 */
export function CrtWarpBackground({ height = 220, children }: CrtWarpBackgroundProps) {
  const reducedMotion = useReducedMotion();
  const scanOffset = useSharedValue(0);
  const pulse = useSharedValue(0.22);

  useEffect(() => {
    if (reducedMotion) return;
    scanOffset.value = withRepeat(
      withTiming(1, { duration: 4600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    pulse.value = withRepeat(
      withTiming(0.34, { duration: 3200, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [pulse, reducedMotion, scanOffset]);

  const scanStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanOffset.value * 24 - 12 }],
    opacity: 0.1 + scanOffset.value * 0.08,
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <View style={[styles.container, { minHeight: height }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="crtGlow" cx="50%" cy="45%" rx="68%" ry="62%">
              <Stop offset="0%" stopColor="#10B981" stopOpacity="0.26" />
              <Stop offset="55%" stopColor="#0D1F18" stopOpacity="0.94" />
              <Stop offset="100%" stopColor="#071510" stopOpacity="1" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="220" fill="url(#crtGlow)" />
          {SCANLINE_YS.map((y) => (
            <Line
              key={`sl-${y}`}
              x1="0"
              y1={y}
              x2="400"
              y2={y}
              stroke="#10B981"
              strokeOpacity="0.045"
              strokeWidth={1}
            />
          ))}
          {WARPED_PATHS.map((d, idx) => (
            <Path
              key={`wp-${idx}`}
              d={d}
              stroke="#10B981"
              strokeOpacity={idx === 2 || idx === 7 ? 0.25 : 0.12}
              strokeWidth={1}
              fill="none"
            />
          ))}
        </Svg>
        {!reducedMotion ? (
          <>
            <Animated.View style={[styles.ambientGlow, glowStyle]} />
            <Animated.View style={[styles.scanBand, scanStyle]} />
          </>
        ) : null}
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
  ambientGlow: {
    position: 'absolute',
    top: -40,
    left: '15%',
    right: '15%',
    height: 140,
    borderRadius: 999,
    backgroundColor: '#10B981',
  },
  scanBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '35%',
    height: 46,
    backgroundColor: '#10B981',
    opacity: 0.12,
  },
  content: {
    zIndex: 1,
  },
});
