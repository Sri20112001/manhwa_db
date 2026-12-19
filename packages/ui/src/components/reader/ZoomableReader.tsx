import { useCallback, useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

export type ZoomMode = 'webtoon' | 'paged';

interface ZoomableReaderProps {
  children: ReactNode;
  /**
   * Webtoon: zooms from the top edge and pans sideways only, so the list keeps scrolling
   * vertically. Paged: zooms from the centre and pans in both directions.
   */
  mode: ZoomMode;
  width: number;
  height: number;
  /** A tap that was not part of a double tap, in screen coordinates. */
  onSingleTap: (x: number, y: number) => void;
  /**
   * Called when a zoom gesture settles, with the resulting scale (1 = not zoomed). Pass a stable
   * function (such as a state setter): a new function resets the zoom.
   */
  onZoomChange?: (scale: number) => void;
  /** Changing this value snaps back to 1x, for example on a new chapter or mode. */
  resetKey?: string;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2;
const ZOOMED = 1.02;

function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

/**
 * Pinch-to-zoom and double-tap zoom for the chapter readers. Single taps are reported through
 * `onSingleTap` so the reader can keep its tap zones and control toggling.
 */
export function ZoomableReader({
  children,
  mode,
  width,
  height,
  onSingleTap,
  onZoomChange,
  resetKey,
}: ZoomableReaderProps) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);
  const paged = mode === 'paged';

  const notifyZoom = useCallback((value: number) => onZoomChange?.(value), [onZoomChange]);

  // Snap back to 1x when the chapter or reading mode changes.
  useEffect(() => {
    scale.set(1);
    savedScale.set(1);
    tx.set(0);
    ty.set(0);
    savedTx.set(0);
    savedTy.set(0);
    notifyZoom(1);
  }, [mode, notifyZoom, resetKey, savedScale, savedTx, savedTy, scale, tx, ty]);

  const limitX = (s: number) => {
    'worklet';
    return (width * (s - 1)) / 2;
  };
  const limitY = (s: number) => {
    'worklet';
    return paged ? (height * (s - 1)) / 2 : 0;
  };

  const settle = (nextScale: number, nextX: number, nextY: number, animate: boolean) => {
    'worklet';
    const s = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    const x = s <= ZOOMED ? 0 : clamp(nextX, -limitX(s), limitX(s));
    const y = s <= ZOOMED ? 0 : clamp(nextY, -limitY(s), limitY(s));
    const finalScale = s <= ZOOMED ? 1 : s;
    if (animate) {
      scale.set(withTiming(finalScale, { duration: 180 }));
      tx.set(withTiming(x, { duration: 180 }));
      ty.set(withTiming(y, { duration: 180 }));
    } else {
      scale.set(finalScale);
      tx.set(x);
      ty.set(y);
    }
    savedScale.set(finalScale);
    savedTx.set(x);
    savedTy.set(y);
    runOnJS(notifyZoom)(finalScale);
  };

  // Webtoon zoom is anchored at the top centre; paged zoom at the centre.
  const originY = paged ? height / 2 : 0;

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      const next = clamp(savedScale.get() * event.scale, MIN_SCALE, MAX_SCALE);
      // Keep the point between the fingers still while zooming.
      const ratio = next / savedScale.get();
      const fx = event.focalX - width / 2;
      const fy = event.focalY - originY;
      tx.set(clamp(savedTx.get() * ratio + fx * (1 - ratio), -limitX(next), limitX(next)));
      ty.set(paged
        ? clamp(savedTy.get() * ratio + fy * (1 - ratio), -limitY(next), limitY(next))
        : 0);
      scale.set(next);
    })
    .onEnd(() => {
      settle(scale.get(), tx.get(), ty.get(), true);
    });

  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const pan = Gesture.Pan()
    .minPointers(1)
    .maxPointers(1)
    .manualActivation(true)
    .onTouchesDown((event) => {
      const touch = event.allTouches[0];
      if (!touch) return;
      startX.set(touch.absoluteX);
      startY.set(touch.absoluteY);
    })
    .onTouchesMove((event, manager) => {
      // At 1x the list scrolls as usual; the pan only takes over while zoomed in.
      const touch = event.allTouches[0];
      if (savedScale.get() <= ZOOMED || event.numberOfTouches !== 1 || !touch) {
        manager.fail();
        return;
      }
      if (paged) {
        manager.activate();
        return;
      }
      // A zoomed webtoon still scrolls vertically, so only claim sideways drags.
      const dx = Math.abs(touch.absoluteX - startX.get());
      const dy = Math.abs(touch.absoluteY - startY.get());
      if (dy > 12 && dy >= dx) manager.fail();
      else if (dx > 12) manager.activate();
    })
    .onUpdate((event) => {
      const s = scale.get();
      tx.set(clamp(savedTx.get() + event.translationX, -limitX(s), limitX(s)));
      if (paged) ty.set(clamp(savedTy.get() + event.translationY, -limitY(s), limitY(s)));
    })
    .onEnd(() => {
      savedTx.set(tx.get());
      savedTy.set(ty.get());
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDelay(260)
    .maxDistance(24)
    .onEnd((event, success) => {
      if (!success) return;
      if (savedScale.get() > ZOOMED) {
        settle(1, 0, 0, true);
        return;
      }
      // Zoom towards the tapped point.
      const fx = event.x - width / 2;
      const fy = event.y - originY;
      settle(
        DOUBLE_TAP_SCALE,
        fx * (1 - DOUBLE_TAP_SCALE),
        paged ? fy * (1 - DOUBLE_TAP_SCALE) : 0,
        true,
      );
    });

  const singleTap = Gesture.Tap()
    .numberOfTaps(1)
    .maxDistance(10)
    .onEnd((event, success) => {
      if (success) runOnJS(onSingleTap)(event.absoluteX, event.absoluteY);
    });

  const gesture = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, singleTap));

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: scale.get() }],
  }));

  return (
    // The detector sits on an untransformed view so gesture coordinates stay in screen space.
    <GestureDetector gesture={gesture}>
      <View collapsable={false} style={{ flex: 1, overflow: 'hidden' }}>
        <Animated.View
          style={[{ flex: 1, transformOrigin: paged ? 'center' : 'top' }, animatedStyle]}
        >
          {children}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
