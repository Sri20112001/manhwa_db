import { useEffect } from 'react';
import { Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { cn } from '@manhwa/shared/lib/cn';
import { compactNumber } from '@manhwa/shared/lib/format';

interface BadgeProps {
  count?: number;
  label?: string;
  tone?: 'primary' | 'neutral' | 'destructive';
  className?: string;
}

export function Badge({ count, label, tone = 'primary', className }: BadgeProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const text = label ?? (count != null ? compactNumber(count) : '');

  useEffect(() => {
    if (!text || reducedMotion) return;
    scale.value = withSequence(
      withTiming(1.18, { duration: 100 }),
      withSpring(1, { damping: 11, stiffness: 280 }),
    );
  }, [reducedMotion, scale, text]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (!text) return null;

  return (
    <Animated.View
      style={animatedStyle}
      className={cn(
        'min-w-[18px] items-center justify-center rounded-pill px-xs py-[1px]',
        tone === 'primary' && 'bg-primary',
        tone === 'neutral' && 'bg-elevated',
        tone === 'destructive' && 'bg-destructive',
        className,
      )}
      accessibilityRole="text"
      accessibilityLabel={label ?? `${count} items`}
    >
      <Text className="font-inter-bold text-micro text-on-primary">{text}</Text>
    </Animated.View>
  );
}
