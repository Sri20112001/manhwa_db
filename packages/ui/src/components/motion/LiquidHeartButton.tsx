import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { Heart } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface LiquidHeartButtonProps {
  active: boolean;
  onPress: () => void;
  size?: number;
  accessibilityLabel: string;
}

/**
 * Heart button with a spring slosh animation when toggled on.
 */
export function LiquidHeartButton({
  active,
  onPress,
  size = 20,
  accessibilityLabel,
}: LiquidHeartButtonProps) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const rotate = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    if (active) {
      scale.value = withSequence(
        withTiming(1.32, { duration: 110 }),
        withSpring(1, { damping: 9, stiffness: 260 }),
      );
      rotate.value = withSequence(
        withTiming(-14, { duration: 75 }),
        withTiming(10, { duration: 85 }),
        withTiming(-5, { duration: 75 }),
        withSpring(0, { damping: 14, stiffness: 240 }),
      );
    } else {
      scale.value = withSequence(
        withTiming(0.86, { duration: 80 }),
        withSpring(1, { damping: 14, stiffness: 260 }),
      );
    }
  }, [active, reducedMotion, rotate, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rotate.value}deg` }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      hitSlop={8}
      onPress={() => {
        hapticSelection();
        onPress();
      }}
      className="h-10 w-10 items-center justify-center rounded-full active:opacity-80"
    >
      <Animated.View style={animatedStyle}>
        <Heart
          size={size}
          color={active ? colors.destructive : colors.muted}
          fill={active ? colors.destructive : 'none'}
        />
      </Animated.View>
    </Pressable>
  );
}
