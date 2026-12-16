import { ActivityIndicator, Pressable, Text, View } from 'react-native';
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
  badge?: number | string;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}

export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  size = iconTokens.size.action,
  strokeWidth = iconTokens.stroke,
  variant = 'plain',
  fill,
  badge,
  disabled,
  loading,
  className,
}: IconButtonProps) {
  const colors = useThemeColors();

  const iconColor =
    variant === 'primary'
      ? colors.onPrimary
      : variant === 'primary-soft'
        ? colors.primary
        : colors.foreground;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled || loading) }}
      disabled={disabled || loading}
      hitSlop={8}
      onPress={onPress}
      className={cn(
        'relative h-11 w-11 items-center justify-center rounded-full active:opacity-70',
        variant === 'surface' && 'bg-card border border-border',
        variant === 'primary-soft' && 'bg-primary-soft',
        variant === 'primary' && 'bg-primary',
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
        <View className="absolute right-0.5 top-0.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-background bg-primary px-1">
          <Text className="text-micro font-inter-bold text-on-primary">
            {typeof badge === 'number' && badge > 99 ? '99+' : badge}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
