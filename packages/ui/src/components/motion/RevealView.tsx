import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { View } from 'react-native';

interface RevealViewProps {
  index?: number;
  children: React.ReactNode;
  className?: string;
}

/**
 * Staggered entrance that rises and fades in cleanly, or renders static when reduced motion is on.
 */
export function RevealView({ index = 0, children, className }: RevealViewProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <View className={className}>{children}</View>;
  }

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 8) * 45).duration(260)}
      className={className}
    >
      {children}
    </Animated.View>
  );
}
