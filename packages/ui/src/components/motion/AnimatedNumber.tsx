import { useEffect, useState } from 'react';
import { Text, type TextProps } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { compactNumber } from '@manhwa/shared/lib/format';

interface AnimatedNumberProps extends TextProps {
  value: number;
  durationMs?: number;
  compact?: boolean;
  suffix?: string;
}

/**
 * Counts up smoothly to `value` on mount/change, respecting reduced-motion settings.
 */
export function AnimatedNumber({
  value,
  durationMs = 520,
  compact = false,
  suffix = '',
  ...rest
}: AnimatedNumberProps) {
  const reducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(reducedMotion ? value : 0);

  useEffect(() => {
    if (reducedMotion || value <= 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- snap directly when reduced-motion is enabled
      setDisplay(value);
      return;
    }

    const startVal = 0;
    const startTime = Date.now();
    let frameId = 0;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(startVal + (value - startVal) * eased));
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [durationMs, reducedMotion, value]);

  const formatted = compact ? compactNumber(display) : display.toLocaleString();
  return (
    <Text {...rest}>
      {formatted}
      {suffix}
    </Text>
  );
}
