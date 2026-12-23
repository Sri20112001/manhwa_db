import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { cn } from '@manhwa/shared/lib/cn';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.95, { duration: 700 }),
        withTiming(0.45, { duration: 700 }),
      ),
      -1,
      false,
    );
  }, [opacity, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return <Animated.View style={animatedStyle} className={cn('rounded-md bg-elevated', className)} />;
}

export function SkeletonCover({ className }: SkeletonProps) {
  return <Skeleton className={cn('aspect-[2/3] w-full', className)} />;
}

export function SkeletonCard({ className }: SkeletonProps) {
  return (
    <View className={cn('gap-sm', className)}>
      <SkeletonCover />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-3 w-1/2" />
    </View>
  );
}

export const SkeletonCoverCard = SkeletonCard;

export function SkeletonRow({ className }: SkeletonProps) {
  return (
    <View className={cn('flex-row items-center gap-md px-lg py-md', className)}>
      <Skeleton className="h-24 w-16" />
      <View className="flex-1 gap-sm">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-2 w-full" />
      </View>
    </View>
  );
}

export const SkeletonSeriesRow = SkeletonRow;

export function SkeletonSeriesDetail() {
  return (
    <View className="gap-lg p-lg">
      <Skeleton className="h-56 w-full" />
      <View className="flex-row items-end gap-md">
        <Skeleton className="h-36 w-24" />
        <View className="flex-1 gap-sm">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
        </View>
      </View>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-24 w-full" />
    </View>
  );
}

export function SkeletonFeaturedCard({ className }: SkeletonProps) {
  return (
    <View
      style={{ width: 276, height: 164 }}
      className={cn('flex-row overflow-hidden rounded-2xl border border-border bg-card', className)}
    >
      <Skeleton className="h-full w-28 rounded-none" />
      <View className="flex-1 justify-between p-md">
        <View className="gap-xs">
          <Skeleton className="h-4 w-16 rounded-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </View>
        <Skeleton className="h-5 w-16 rounded-full" />
      </View>
    </View>
  );
}

export function SkeletonRandomCard({ className }: SkeletonProps) {
  return (
    <View className={cn('gap-lg', className)}>
      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        <Skeleton className="h-80 w-full rounded-none" />
        <View className="gap-md p-lg">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <View className="flex-row gap-xs">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </View>
          <Skeleton className="h-12 w-full" />
        </View>
      </View>
      <View className="flex-row gap-md">
        <Skeleton className="h-11 flex-1 rounded-full" />
        <Skeleton className="h-11 flex-1 rounded-full" />
      </View>
    </View>
  );
}

export function SkeletonCharacterDetail() {
  return (
    <View className="gap-lg p-lg">
      <View className="gap-lg rounded-2xl border border-border bg-card p-lg">
        <View className="flex-row gap-md">
          <Skeleton className="w-36 rounded-xl" />
          <View className="flex-1 justify-between py-xs">
            <View className="gap-xs">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-7 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </View>
            <Skeleton className="h-7 w-24 rounded-full" />
          </View>
        </View>
        <View className="flex-row gap-sm">
          <Skeleton className="h-10 flex-1 rounded-full" />
          <Skeleton className="h-10 flex-1 rounded-full" />
        </View>
      </View>
      <Skeleton className="h-20 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </View>
  );
}
