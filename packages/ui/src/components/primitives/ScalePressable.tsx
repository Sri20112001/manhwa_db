import { cssInterop } from 'nativewind';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
cssInterop(AnimatedPressable, { className: 'style' });

interface ScalePressableProps extends Omit<PressableProps, 'style'> {
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

const SPRING_CONFIG = { damping: 20, stiffness: 380, mass: 0.6 };

/**
 * Tactile pressable with interruptible Reanimated spring scale feedback,
 * respecting system reduced-motion settings.
 */
export function ScalePressable({
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  disabled,
  style,
  children,
  ...rest
}: ScalePressableProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(event) => {
        if (!reducedMotion && !disabled) {
          scale.set(withSpring(scaleTo, SPRING_CONFIG));
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reducedMotion) {
          scale.set(withSpring(1, SPRING_CONFIG));
        }
        onPressOut?.(event);
      }}
      style={[animatedStyle, style]}
    >
      {children}
    </AnimatedPressable>
  );
}
