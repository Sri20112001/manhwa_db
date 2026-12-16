import { Pressable, Text, View } from 'react-native';
import { X, type LucideIcon } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

interface ChipProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  onRemove?: () => void;
  tone?: 'default' | 'soft' | 'outline' | 'primary';
  className?: string;
}

export function Chip({
  label,
  active,
  onPress,
  icon: Icon,
  onRemove,
  tone = 'default',
  className,
}: ChipProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(active) }}
      onPress={
        onPress
          ? () => {
              hapticSelection();
              onPress();
            }
          : undefined
      }
      disabled={!onPress}
      className={cn(
        'flex-row items-center gap-xs rounded-pill border px-md py-sm active:opacity-70',
        active
          ? 'border-primary bg-primary'
          : tone === 'soft'
            ? 'border-transparent bg-primary-soft'
            : tone === 'primary'
              ? 'border-primary/40 bg-primary/10'
              : 'border-border bg-card',
        className,
      )}
    >
      {Icon ? (
        <Icon
          size={iconTokens.size.inline}
          strokeWidth={iconTokens.stroke}
          color={
            active
              ? colors.onPrimary
              : tone === 'soft' || tone === 'primary'
                ? colors.primary
                : colors.muted
          }
        />
      ) : null}
      <Text
        className={cn(
          'text-caption',
          active
            ? 'font-inter-semibold text-on-primary'
            : tone === 'soft' || tone === 'primary'
              ? 'font-inter-medium text-primary'
              : 'font-inter-medium text-foreground/80',
        )}
      >
        {label}
      </Text>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
          hitSlop={6}
          onPress={onRemove}
        >
          <X size={14} strokeWidth={iconTokens.stroke} color={colors.muted} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

interface ChipRowProps {
  children: React.ReactNode;
}

export function ChipRow({ children }: ChipRowProps) {
  return <View className="flex-row flex-wrap gap-sm">{children}</View>;
}
