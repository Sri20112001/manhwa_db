import { View } from 'react-native';

import { cn } from '@manhwa/shared/lib/cn';

export function Divider({ className }: { className?: string }) {
  return <View className={cn('h-px w-full bg-border', className)} />;
}
