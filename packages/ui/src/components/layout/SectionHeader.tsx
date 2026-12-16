import { Pressable, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';

import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface SectionHeaderProps {
  title: string;
  onPressMore?: () => void;
  onPress?: () => void;
  moreLabel?: string;
  accessibilityLabel?: string;
  trailing?: React.ReactNode;
  right?: React.ReactNode;
  icon?: LucideIcon;
  onPressIcon?: () => void;
  iconLabel?: string;
}

export function SectionHeader({
  title,
  onPressMore,
  onPress,
  moreLabel,
  accessibilityLabel,
  trailing,
  right,
  icon: Icon,
  onPressIcon,
  iconLabel,
}: SectionHeaderProps) {
  const colors = useThemeColors();
  const handleMore = onPress ?? onPressMore;
  const label = accessibilityLabel ?? moreLabel ?? `View all ${title}`;
  const rightContent = right ?? trailing;

  return (
    <View className="flex-row items-center justify-between gap-md px-lg pb-md pt-sm">
      <Text className="flex-1 text-h2 font-inter-bold text-foreground" numberOfLines={1}>
        {title}
      </Text>
      <View className="flex-row items-center gap-xs">
        {rightContent}
        {Icon ? <IconButton icon={Icon} accessibilityLabel={iconLabel ?? title} onPress={onPressIcon} /> : null}
        {handleMore ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={handleMore}
            hitSlop={10}
            className="flex-row items-center gap-0.5 rounded-pill py-xs pl-sm active:opacity-60"
          >
            <Text className="text-callout font-inter-semibold text-primary">See all</Text>
            <ChevronRight size={16} strokeWidth={2} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
