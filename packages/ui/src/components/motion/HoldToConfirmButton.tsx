import { useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { LucideIcon } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { hapticLight, hapticWarning } from '@manhwa/shared/lib/haptics';
import { Trash2 } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface HoldToConfirmButtonProps {
  label: string;
  holdingLabel?: string;
  onConfirm: () => void;
  holdMs?: number;
  icon?: LucideIcon;
  disabled?: boolean;
  className?: string;
}

/**
 * Destructive action button that fills while held and drains back if released early.
 */
export function HoldToConfirmButton({
  label,
  holdingLabel = 'Hold to confirm…',
  onConfirm,
  holdMs = 850,
  icon: Icon = Trash2,
  disabled,
  className,
}: HoldToConfirmButtonProps) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const scale = useSharedValue(1);
  const holdingRef = useRef(false);

  useEffect(() => {
    return () => {
      cancelAnimation(progress);
    };
  }, [progress]);

  const finishHold = () => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    hapticWarning();
    progress.set(withTiming(0, { duration: 150 }));
    scale.set(withSpring(1, { damping: 14, stiffness: 300 }));
    onConfirm();
  };

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 100)}%`,
  }));

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={containerStyle}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. Press and hold to confirm`}
        disabled={disabled}
        onPressIn={() => {
          if (disabled) return;
          holdingRef.current = true;
          hapticLight();
          if (reducedMotion) {
            finishHold();
            return;
          }
          scale.set(withTiming(0.97, { duration: 90 }));
          progress.set(
            withTiming(1, { duration: holdMs }, (finished) => {
              if (finished) {
                runOnJS(finishHold)();
              }
            }),
          );
        }}
        onPressOut={() => {
          if (!holdingRef.current) return;
          holdingRef.current = false;
          cancelAnimation(progress);
          progress.set(withSpring(0, { damping: 18, stiffness: 260 }));
          scale.set(withSpring(1, { damping: 14, stiffness: 300 }));
        }}
        className={cn(
          'relative h-10 flex-row items-center justify-center gap-xs overflow-hidden rounded-full border border-destructive/50 bg-destructive/10 px-lg',
          disabled && 'opacity-50',
          className,
        )}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              backgroundColor: colors.destructive,
              opacity: 0.28,
            },
            fillStyle,
          ]}
        />
        <View className="flex-row items-center gap-xs">
          <Icon size={15} color={colors.destructive} />
          <Text className="font-inter-semibold text-callout text-destructive" numberOfLines={1}>
            {label}
          </Text>
        </View>
      </Pressable>
      {holdingLabel ? null : null}
    </Animated.View>
  );
}
