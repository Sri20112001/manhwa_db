import { Text, View } from 'react-native';
import { AlertCircle, CheckCircle, Info } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { useRootStore } from '@manhwa/logic/store';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

export function ToastHost() {
  const toasts = useRootStore((state) => state.toasts);

  if (toasts.length === 0) return null;

  return (
    <View pointerEvents="none" className="absolute bottom-24 left-lg right-lg gap-sm">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} message={toast.message} variant={toast.variant} />
      ))}
    </View>
  );
}

function ToastItem({ message, variant }: { message: string; variant: 'info' | 'success' | 'error' }) {
  const colors = useThemeColors();
  const Icon = variant === 'success' ? CheckCircle : variant === 'error' ? AlertCircle : Info;
  const tint = variant === 'success' ? colors.success : variant === 'error' ? colors.destructive : colors.info;

  return (
    <View
      accessibilityRole="alert"
      className={cn('flex-row items-center gap-md rounded-lg border border-border bg-elevated px-lg py-md')}
      style={{
        shadowColor: 'black',
        shadowOpacity: 0.3,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      }}
    >
      <Icon size={iconTokens.size.inline} strokeWidth={2} color={tint} />
      <Text className="flex-1 text-callout font-inter-medium text-foreground">{message}</Text>
    </View>
  );
}
