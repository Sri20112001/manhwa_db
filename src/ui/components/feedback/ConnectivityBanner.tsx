import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';

import { useConnectivity } from '@/logic/hooks/useConnectivity';
import { CloudOff, RefreshCcw, WifiOff } from '@/ui/icons';
import { useThemeColors } from '@/ui/theme/ThemeProvider';
import { iconTokens } from '@/ui/theme/tokens';

/**
 * A small floating notice when the device is offline or the PornhwaDB site
 * stops answering. Cached data stays on screen underneath it.
 */
export function ConnectivityBanner({ hidden }: { hidden?: boolean }) {
  const colors = useThemeColors();
  const queryClient = useQueryClient();
  const { isOnline, api } = useConnectivity();
  const [retrying, setRetrying] = useState(false);

  if (hidden) return null;
  if (isOnline && api === 'ok') return null;

  const offline = !isOnline;
  const Icon = offline ? WifiOff : CloudOff;
  const message = offline
    ? "You're offline. Showing saved data."
    : "PornhwaDB isn't responding. Showing saved data.";

  const retry = async () => {
    setRetrying(true);
    try {
      await queryClient.refetchQueries({ type: 'active' });
    } finally {
      setRetrying(false);
    }
  };

  return (
    <View pointerEvents="box-none" className="absolute bottom-[88px] left-lg right-lg items-center">
      <View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        className="w-full max-w-md flex-row items-center gap-sm rounded-pill border border-border bg-elevated py-sm pl-md pr-xs"
        style={{
          shadowColor: 'black',
          shadowOpacity: 0.25,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        }}
      >
        <Icon size={iconTokens.size.inline} color={colors.warning} strokeWidth={2} />
        <Text className="flex-1 text-caption font-inter-medium text-foreground" numberOfLines={2}>
          {message}
        </Text>
        {offline ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry connecting to PornhwaDB"
            onPress={() => void retry()}
            disabled={retrying}
            hitSlop={8}
            className="flex-row items-center gap-xs rounded-pill px-sm py-xs active:opacity-70"
          >
            <RefreshCcw size={14} color={colors.primary} strokeWidth={2} />
            <Text className="text-caption font-inter-semibold text-primary">
              {retrying ? 'Retrying' : 'Retry'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
