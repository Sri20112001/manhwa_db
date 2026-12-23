import { Text, View } from 'react-native';
import { RotateCw, TriangleAlert, WifiOff } from 'lucide-react-native';

import { ApiError, errorMessage, NetworkError } from '@manhwa/api/errors';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export interface ErrorStateProps {
  error?: unknown;
  title?: string;
  description?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({ error, title, description, message, onRetry }: ErrorStateProps) {
  const colors = useThemeColors();
  const text = description ?? message ?? (error ? errorMessage(error) : 'Check your connection and try again.');
  const isNetworkError =
    error instanceof NetworkError ||
    (error instanceof ApiError && error.status === 0);

  return (
    <View className="items-center justify-center px-xl py-2xl">
      <View className="mb-lg h-16 w-16 items-center justify-center rounded-full border border-border bg-card">
        {isNetworkError ? (
          <WifiOff size={28} strokeWidth={1.5} color={colors.muted} />
        ) : (
          <TriangleAlert size={28} strokeWidth={1.5} color={colors.muted} />
        )}
      </View>
      <Text className="text-center text-h3 font-inter-semibold text-foreground">
        {title ?? 'Something went wrong'}
      </Text>
      <Text className="mt-xs max-w-[300px] text-center text-callout text-muted">{text}</Text>
      {onRetry ? (
        <Button
          label="Try again"
          icon={RotateCw}
          variant="secondary"
          size="sm"
          onPress={onRetry}
          className="mt-lg"
        />
      ) : null}
    </View>
  );
}
