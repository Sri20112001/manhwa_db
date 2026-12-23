import { type ComponentProps, useEffect, useState } from 'react';
import { Keyboard, Pressable, Text, View } from 'react-native';
import type { Tabs } from 'expo-router';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { hapticSelection } from '@manhwa/shared/lib/haptics';
import {
  TAB_BAR_HEIGHT,
  useSetTabBarVisible,
  useTabBarOffset,
  useTabBarVisible,
} from '@manhwa/ui/components/layout/TabBarVisibility';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

interface FloatingTabBarProps extends TabBarProps {
  /** Route names to show, in order. Other routes stay reachable but get no label. */
  tabs: { name: string; title: string; dot?: boolean }[];
}

function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
}

/** Text-only tab bar that floats over the page and slides away while scrolling down. */
export function FloatingTabBar({ state, emitter, navigateToTab, tabs }: FloatingTabBarProps) {
  const offset = useTabBarOffset();
  const scrolledIn = useTabBarVisible();
  const setVisible = useSetTabBarVisible();
  const keyboardOpen = useKeyboardOpen();
  const reducedMotion = useReducedMotion();
  const visible = scrolledIn && !keyboardOpen;
  const progress = useSharedValue(1);

  useEffect(() => {
    const target = visible ? 1 : 0;
    progress.set(reducedMotion ? target : withTiming(target, { duration: 200 }));
  }, [progress, reducedMotion, visible]);

  // A newly opened tab starts with the bar in view.
  useEffect(() => {
    setVisible?.(true);
  }, [setVisible, state.index]);

  const hiddenDistance = TAB_BAR_HEIGHT + offset + 8;
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * hiddenDistance }],
  }));

  return (
    <Animated.View
      accessibilityRole="tablist"
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      pointerEvents={visible ? 'box-none' : 'none'}
      className="absolute left-0 right-0 items-center px-md"
      style={[{ bottom: offset }, animatedStyle]}
    >
      <View
        className="w-full max-w-[480px] flex-row items-center rounded-pill border border-border bg-elevated px-xs"
        style={{ height: TAB_BAR_HEIGHT }}
      >
        {tabs.map(({ name, title, dot }) => {
          const index = state.routes.findIndex((route) => route.name === name);
          const route = state.routes[index];
          if (!route) return null;
          const focused = state.index === index;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={dot ? `${title}, new chapters` : title}
              accessibilityState={{ selected: focused }}
              hitSlop={{ top: 6, bottom: 6 }}
              onPress={() => {
                hapticSelection();
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              className={`h-10 flex-grow items-center justify-center rounded-pill px-1.5 ${
                focused ? 'bg-cta-bg' : 'active:opacity-60'
              }`}
            >
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
                className={`font-inter-medium text-callout ${focused ? 'text-cta-text' : 'text-muted'}`}
              >
                {title}
              </Text>
              {dot && !focused ? (
                <View className="absolute right-0.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}
