import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@manhwa/shared/lib/cn';

interface GlassHeaderProps {
  title?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
  transparent?: boolean;
  edge?: boolean;
  /** Hairline under the header. Off when cover art sits right below it. */
  divider?: boolean;
}

export function GlassHeader({
  title,
  left,
  right,
  className,
  transparent,
  edge = true,
  divider = true,
}: GlassHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      className={cn(
        divider && 'border-b border-border',
        !transparent && 'bg-background/95',
        className,
      )}
      style={edge ? { paddingTop: insets.top } : undefined}
    >
      <View className="h-14 flex-row items-center gap-sm px-lg">
        {left ? <View className="flex-row items-center">{left}</View> : null}
        {title ? (
          <Text
            className={cn('flex-1 text-h2 font-inter-bold text-foreground', Boolean(left) && 'pl-xs')}
            numberOfLines={1}
          >
            {title}
          </Text>
        ) : (
          <View className="flex-1" />
        )}
        {right ? <View className="flex-row items-center gap-xs">{right}</View> : null}
      </View>
    </View>
  );
}
