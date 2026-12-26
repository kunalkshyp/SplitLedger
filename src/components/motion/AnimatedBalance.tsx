import React, { useEffect, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { formatINR } from '@/utils/money';

interface AnimatedBalanceProps {
  amountMinor: number;
  showSign?: boolean;
  omitZeroDecimals?: boolean;
  style?: StyleProp<TextStyle>;
}

/**
 * Smoothly animates displayed balance numbers in integer paise without
 * ever mutating or storing floating-point values.
 */
export function AnimatedBalance({
  amountMinor,
  showSign = false,
  omitZeroDecimals = false,
  style,
}: AnimatedBalanceProps) {
  const reducedMotion = useReducedMotion();
  const [animatedMinor, setAnimatedMinor] = useState(amountMinor);

  useEffect(() => {
    if (reducedMotion || animatedMinor === amountMinor) {
      return;
    }

    const startVal = animatedMinor;
    const diff = amountMinor - startVal;
    const duration = 260;
    const startTime = Date.now();
    let frameId: number;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimatedMinor(Math.round(startVal + diff * eased));
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amountMinor, reducedMotion]);

  const valueToDisplay = reducedMotion ? amountMinor : animatedMinor;

  return (
    <Text style={style}>
      {formatINR(valueToDisplay, { showSign, omitZeroDecimals })}
    </Text>
  );
}
