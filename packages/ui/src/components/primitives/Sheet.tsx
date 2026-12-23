import { useEffect } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cn } from '@manhwa/shared/lib/cn';
import { hapticLight } from '@manhwa/shared/lib/haptics';

interface SheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  accessibilityLabel: string;
}

export function Sheet({ visible, onClose, children, className, accessibilityLabel }: SheetProps) {
  const reducedMotion = useReducedMotion();
  const translateY = useSharedValue(0);

  const dismiss = () => {
    hapticLight();
    onClose();
  };

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY > 0) {
        translateY.set(e.translationY);
      }
    })
    .onEnd((e) => {
      if (e.translationY > 90 || e.velocityY > 600) {
        translateY.set(reducedMotion ? 0 : withTiming(400, { duration: 160 }));
        runOnJS(dismiss)();
      } else {
        translateY.set(reducedMotion ? 0 : withSpring(0, { damping: 22, stiffness: 260 }));
      }
    });

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      translateY.set(0);
      return;
    }
    translateY.set(80);
    translateY.set(withSpring(0, { damping: 16, stiffness: 240, mass: 0.9 }));
  }, [reducedMotion, translateY, visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'slide'}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View className="flex-1 justify-end bg-black/60">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sheet"
            className="flex-1"
            onPress={onClose}
          />
          <Animated.View
            style={animatedStyle}
            accessibilityViewIsModal
            accessibilityLabel={accessibilityLabel}
            className={cn(
              'max-h-[88%] rounded-t-lg border border-border bg-elevated pb-lg',
              className,
            )}
          >
            <GestureDetector gesture={pan}>
              <View className="items-center pb-sm pt-md">
                <View className="h-1 w-10 rounded-pill bg-muted/40" />
              </View>
            </GestureDetector>
            <SafeAreaView edges={['bottom']} className="flex-shrink">
              {children}
            </SafeAreaView>
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
