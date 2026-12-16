import { Children, Fragment, isValidElement } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { ChevronRight } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface ListSectionProps {
  title?: string;
  /** Small print under the card, e.g. what a setting does. */
  footer?: string;
  children: React.ReactNode;
  className?: string;
}

/** A titled, rounded card that stacks its children with hairline dividers. */
export function ListSection({ title, footer, children, className }: ListSectionProps) {
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View className={cn('gap-sm', className)}>
      {title ? (
        <Text className="px-xs text-overline font-inter-semibold text-muted">{title.toUpperCase()}</Text>
      ) : null}
      <View className="overflow-hidden rounded-lg border border-border bg-card">
        {items.map((child, index) => (
          <Fragment key={child.key ?? index}>
            {index > 0 ? <View className="ml-lg h-px bg-border" /> : null}
            {child}
          </Fragment>
        ))}
      </View>
      {footer ? <Text className="px-xs text-caption text-muted">{footer}</Text> : null}
    </View>
  );
}

type Tone = 'primary' | 'destructive' | 'muted';

interface ListItemProps {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  tone?: Tone;
  /** Anything shown on the right: a switch, a value, a small action. */
  trailing?: React.ReactNode;
  /** Shows a chevron; defaults to true when the row is pressable and has no trailing content. */
  chevron?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'link';
}

/** One row inside a ListSection: tinted icon tile, title, subtitle and trailing content. */
export function ListItem({
  title,
  subtitle,
  icon: Icon,
  tone = 'primary',
  trailing,
  chevron,
  onPress,
  disabled,
  accessibilityLabel,
  accessibilityRole = 'button',
}: ListItemProps) {
  const colors = useThemeColors();
  const pressable = Boolean(onPress) && !disabled;
  const showChevron = chevron ?? (pressable && !trailing);
  const iconColor =
    tone === 'destructive' ? colors.destructive : tone === 'muted' ? colors.muted : colors.primary;

  return (
    <Pressable
      accessibilityRole={pressable ? accessibilityRole : undefined}
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)}
      onPress={onPress}
      disabled={!pressable}
      className={cn('min-h-[56px] flex-row items-center gap-md px-lg py-md', pressable && 'active:bg-elevated')}
    >
      {Icon ? (
        <View
          className={cn(
            'h-9 w-9 items-center justify-center rounded-md',
            tone === 'destructive' ? 'bg-destructive/10' : tone === 'muted' ? 'bg-elevated' : 'bg-primary-soft',
          )}
        >
          <Icon size={18} strokeWidth={2} color={iconColor} />
        </View>
      ) : null}
      <View className="flex-1 gap-0.5">
        <Text
          className={cn(
            'text-body font-inter-medium',
            tone === 'destructive' ? 'text-destructive' : 'text-foreground',
          )}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text className="text-caption text-muted" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {showChevron ? <ChevronRight size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

/** Small text action for the trailing slot of a ListItem ("Clear", "Change"). */
export function ListAction({
  label,
  onPress,
  tone = 'primary',
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'destructive';
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={10}
      className={cn(
        'rounded-pill px-md py-xs active:opacity-70',
        tone === 'destructive' ? 'bg-destructive/10' : 'bg-primary-soft',
      )}
    >
      <Text
        className={cn(
          'text-caption font-inter-semibold',
          tone === 'destructive' ? 'text-destructive' : 'text-primary',
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}
