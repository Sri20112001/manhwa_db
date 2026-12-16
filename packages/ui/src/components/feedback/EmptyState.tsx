import { Text, View } from 'react-native';
import { ImageOff, type LucideIcon } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title?: string;
  description?: string;
  caption?: string;
  /** Optional call to action shown under the message. */
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon: Icon = ImageOff,
  title,
  description,
  caption,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  const colors = useThemeColors();
  const subtext = description ?? caption;

  return (
    <View className={cn('items-center justify-center px-xl py-2xl', className)}>
      <View className="mb-lg h-16 w-16 items-center justify-center rounded-full border border-border bg-card">
        <Icon size={28} strokeWidth={1.5} color={colors.muted} />
      </View>
      {title ? (
        <Text className="text-center text-h3 font-inter-semibold text-foreground">{title}</Text>
      ) : null}
      {subtext ? (
        <Text className="mt-xs max-w-[300px] text-center text-callout text-muted">{subtext}</Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} variant="secondary" size="sm" onPress={onAction} className="mt-lg" />
      ) : null}
    </View>
  );
}
