import { cssInterop } from 'nativewind';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { LucideIcon } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { hapticLight, hapticSelection } from '@manhwa/shared/lib/haptics';
import { Check } from '@manhwa/ui/icons';
import { iconTokens, scrim } from '@manhwa/ui/theme/tokens';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  trailingIcon?: LucideIcon;
  disabled?: boolean;
  loading?: boolean;
  /** When true, swaps the leading icon for an animated checkmark. */
  confirmed?: boolean;
  /** Optional 0..1 progress fill for button-to-progress transitions. */
  progress?: number;
  fullWidth?: boolean;
  accessibilityHint?: string;
  className?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
// NativeWind ignores className on custom animated components until they are registered.
cssInterop(AnimatedPressable, { className: 'style' });

const CONTAINER: Record<ButtonVariant, string> = {
  primary: 'bg-cta-bg',
  secondary: 'bg-elevated border border-border',
  outline: 'bg-transparent border border-border',
  ghost: 'bg-transparent',
  destructive: 'bg-destructive',
};

const LABEL: Record<ButtonVariant, string> = {
  primary: 'text-cta-text',
  secondary: 'text-foreground',
  outline: 'text-foreground',
  ghost: 'text-foreground',
  destructive: 'text-white',
};

const SIZE: Record<ButtonSize, string> = {
  sm: 'h-9 px-md',
  md: 'h-11 px-lg',
  lg: 'h-12 px-lg',
};

const TEXT_SIZE: Record<ButtonSize, string> = {
  sm: 'text-callout',
  md: 'text-body',
  lg: 'text-body',
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  trailingIcon: TrailingIcon,
  disabled,
  loading,
  confirmed,
  progress,
  fullWidth,
  accessibilityHint,
  className,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const iconColor =
    variant === 'primary'
      ? colors.ctaText
      : variant === 'destructive'
        ? scrim.text
        : colors.foreground;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const LeadingIcon = confirmed ? Check : Icon;
  const clampedProgress =
    progress !== undefined ? Math.max(0, Math.min(1, progress)) : undefined;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: Boolean(isDisabled), busy: Boolean(loading) }}
      disabled={isDisabled}
      onPressIn={() => {
        if (reducedMotion || isDisabled) return;
        scale.set(withTiming(0.96, { duration: 85 }));
      }}
      onPressOut={() => {
        if (reducedMotion) return;
        scale.set(withSpring(1, { damping: 14, stiffness: 320 }));
      }}
      onPress={() => {
        if (!onPress) return;
        if (variant === 'primary' || variant === 'destructive') hapticLight();
        else hapticSelection();
        onPress();
      }}
      style={animatedStyle}
      className={cn(
        'relative flex-row items-center justify-center gap-sm overflow-hidden rounded-md',
        CONTAINER[variant],
        SIZE[size],
        fullWidth && 'w-full',
        isDisabled && 'opacity-50',
        className,
      )}
    >
      {clampedProgress !== undefined ? (
        <View
          pointerEvents="none"
          className="absolute bottom-0 left-0 top-0 bg-primary/25"
          style={{ width: `${Math.round(clampedProgress * 100)}%` }}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator
          size="small"
          color={iconColor}
        />
      ) : LeadingIcon ? (
        <LeadingIcon size={iconTokens.size.inline} strokeWidth={iconTokens.stroke} color={iconColor} />
      ) : null}
      <Text className={cn('font-inter-semibold', LABEL[variant], TEXT_SIZE[size])} numberOfLines={1}>
        {label}
      </Text>
      {!loading && TrailingIcon ? (
        <TrailingIcon size={iconTokens.size.inline} strokeWidth={iconTokens.stroke} color={iconColor} />
      ) : null}
    </AnimatedPressable>
  );
}
