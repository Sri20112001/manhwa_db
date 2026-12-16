import { Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { compactNumber } from '@manhwa/shared/lib/format';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface StatTileProps {
  icon: LucideIcon;
  value: number | string;
  caption: string;
  className?: string;
}

export function StatTile({ icon: Icon, value, caption, className }: StatTileProps) {
  const colors = useThemeColors();
  const display = typeof value === 'number' ? compactNumber(value) : value;

  return (
    <View className={cn('flex-1 gap-xs rounded-lg border border-border bg-card p-lg', className)}>
      <View className="mb-xs h-9 w-9 items-center justify-center rounded-md bg-primary-soft">
        <Icon size={18} strokeWidth={1.75} color={colors.primary} />
      </View>
      <Text className="text-h1 font-inter-bold text-foreground">{display}</Text>
      <Text className="text-caption text-muted">{caption}</Text>
    </View>
  );
}
