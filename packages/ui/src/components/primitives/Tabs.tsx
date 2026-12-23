import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { cn } from '@manhwa/shared/lib/cn';

export interface TabItem<T extends string> {
  value?: T;
  id?: T;
  label: string;
}

export interface TabsProps<T extends string> {
  items?: TabItem<T>[];
  tabs?: TabItem<T>[];
  value?: T;
  activeTab?: T;
  onChange?: (value: T) => void;
  onChangeTab?: (value: T) => void;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  tabs,
  value,
  activeTab,
  onChange,
  onChangeTab,
  className,
}: TabsProps<T>) {
  const tabList = items ?? tabs ?? [];
  const current = value ?? activeTab ?? ('' as T);
  const handleChange = onChange ?? onChangeTab ?? (() => {});
  const reducedMotion = useReducedMotion();

  const layoutsRef = useRef<Record<string, { x: number; width: number }>>({});
  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);

  const moveIndicatorTo = (key: string, animate: boolean) => {
    const layout = layoutsRef.current[key];
    if (!layout) return;
    if (!animate || reducedMotion || indicatorW.value === 0) {
      indicatorX.value = layout.x;
      indicatorW.value = layout.width;
    } else {
      indicatorX.value = withSpring(layout.x, { damping: 20, stiffness: 280 });
      indicatorW.value = withSpring(layout.width, { damping: 20, stiffness: 280 });
    }
  };

  useEffect(() => {
    moveIndicatorTo(current, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- move indicator when active tab changes
  }, [current]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
    width: indicatorW.value,
    opacity: indicatorW.value > 0 ? 1 : 0,
  }));

  return (
    <View className={cn('border-b border-border', className)}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="relative flex-row gap-lg px-lg">
          {tabList.map((item) => {
            const itemKey = (item.value ?? item.id ?? '') as T;
            const active = itemKey === current;
            return (
              <Pressable
                key={itemKey}
                accessibilityRole="tab"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: active }}
                onPress={() => handleChange(itemKey)}
                onLayout={(e: LayoutChangeEvent) => {
                  const { x, width } = e.nativeEvent.layout;
                  layoutsRef.current[itemKey] = { x, width };
                  if (itemKey === current) {
                    moveIndicatorTo(itemKey, false);
                  }
                }}
                className="pb-sm pt-xs"
              >
                <Text
                  className={cn(
                    'text-h3',
                    active ? 'font-inter-bold text-foreground' : 'font-inter-medium text-muted',
                  )}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
          <Animated.View
            pointerEvents="none"
            style={indicatorStyle}
            className="absolute bottom-0 left-0 h-0.5 rounded-pill bg-foreground"
          />
        </View>
      </ScrollView>
    </View>
  );
}
