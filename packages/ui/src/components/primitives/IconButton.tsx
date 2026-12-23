import { cssInterop } from 'nativewind';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { LucideIcon } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

interface IconButtonProps {
  icon: LucideIcon;
  accessibilityLabel: string;
  onPress?: () => void;
  size?: number;
  strokeWidth?: number;
  variant?: 'plain' | 'surface' | 'primary-soft' | 'primary';
  fill?: string;
  /** Overrides the icon colour, for icons that sit on cover art. */
  color?: string;
  badge?: number | string;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
// NativeWind ignores className on custom animated components until they are registered.
cssInterop(AnimatedPressable, { className: 'style' });

export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  size = iconTokens.size.action,
  strokeWidth = iconTokens.stroke,
  variant = 'plain',
  fill,
  color,
  badge,
  disabled,
  loading,
  className,
}: IconButtonProps) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const pressScale = useSharedValue(1);
  const badgeScale = useSharedValue(1);

  useEffect(() => {
    if (badge == null || reducedMotion) return;
    badgeScale.value = withSequence(
      withTiming(1.24, { duration: 110 }),
      withSpring(1, { damping: 10, stiffness: 280 }),
    );
  }, [badge, badgeScale, reducedMotion]);

  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
  }));

  const iconColor = color ?? (variant === 'primary' ? colors.ctaText : colors.foreground);

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled || loading) }}
      disabled={disabled || loading}
      hitSlop={8}
      onPressIn={() => {
        if (reducedMotion || disabled || loading) return;
        pressScale.set(withTiming(0.9, { duration: 80 }));
      }}
      onPressOut={() => {
        if (reducedMotion) return;
        pressScale.set(withSpring(1, { damping: 14, stiffness: 320 }));
      }}
      onPress={onPress}
      style={pressStyle}
      className={cn(
        'relative h-11 w-11 items-center justify-center rounded-full',
        variant === 'surface' && 'border border-border bg-elevated',
        variant === 'primary-soft' && 'bg-elevated',
        variant === 'primary' && 'bg-cta-bg',
        (disabled || loading) && 'opacity-40',
        className,
      )}
    >
      {loading ? (
        <ActivityIndicator size="small" color={iconColor} />
      ) : (
        <Icon
          size={size}
          strokeWidth={strokeWidth}
          color={iconColor}
          fill={fill ?? 'none'}
        />
      )}
      {badge != null && (
        <Animated.View
          style={badgeStyle}
          className="absolute right-0.5 top-0.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-primary px-1"
        >
          <Animated.Text className="font-inter-bold text-micro text-on-primary">
            {typeof badge === 'number' && badge > 99 ? '99+' : badge}
          </Animated.Text>
        </Animated.View>
      )}
    </AnimatedPressable>
  );
}
