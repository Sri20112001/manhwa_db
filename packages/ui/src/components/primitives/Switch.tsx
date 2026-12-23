import { useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface SwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
}

export function Switch({ value, onValueChange, accessibilityLabel, disabled }: SwitchProps) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const translateX = useSharedValue(value ? 20 : 2);
  const scaleX = useSharedValue(1);
  const scaleY = useSharedValue(1);

  useEffect(() => {
    const target = value ? 20 : 2;
    if (reducedMotion) {
      translateX.value = target;
      scaleX.value = 1;
      scaleY.value = 1;
      return;
    }
    translateX.value = withSpring(target, { damping: 16, stiffness: 280 });
    // Toggle squash: stretches horizontally mid-slide, then lands round.
    scaleX.value = withSequence(
      withTiming(1.26, { duration: 90 }),
      withSpring(1, { damping: 12, stiffness: 260 }),
    );
    scaleY.value = withSequence(
      withTiming(0.86, { duration: 90 }),
      withSpring(1, { damping: 12, stiffness: 260 }),
    );
  }, [reducedMotion, scaleX, scaleY, translateX, value]);

  const knobStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { scaleX: scaleX.value },
      { scaleY: scaleY.value },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={() => {
        hapticSelection();
        onValueChange(!value);
      }}
      style={{
        width: 46,
        height: 28,
        borderRadius: 999,
        justifyContent: 'center',
        backgroundColor: value ? colors.primary : colors.elevated,
        borderWidth: 1,
        borderColor: value ? colors.primary : colors.border,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Animated.View
        style={[
          {
            width: 22,
            height: 22,
            borderRadius: 999,
            backgroundColor: value ? colors.onPrimary : colors.foreground,
          },
          knobStyle,
        ]}
      />
    </Pressable>
  );
}
