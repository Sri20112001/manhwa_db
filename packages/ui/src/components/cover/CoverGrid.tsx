import { useWindowDimensions, View } from 'react-native';
import { useRef } from 'react';
import { useScrollToTop } from 'expo-router';
import { FlashList, type FlashListRef } from '@shopify/flash-list';

import { CoverCard } from './CoverCard';
import type { Series } from '@manhwa/shared/types/models';
import { useTabBarScroll } from '@manhwa/ui/components/layout/TabBarVisibility';
import { SkeletonCard } from '@manhwa/ui/components/feedback/Skeleton';

interface CoverGridProps {
  items: Series[];
  onPressItem?: (series: Series) => void;
  onEndReached?: () => void;
  showSkeletons?: boolean;
  ListHeaderComponent?: React.ReactElement | null;
  ListEmptyComponent?: React.ReactElement | null;
  refreshing?: boolean;
  onRefresh?: () => void;
  className?: string;
}

export function CoverGrid({
  items,
  onPressItem,
  onEndReached,
  showSkeletons,
  ListHeaderComponent,
  ListEmptyComponent,
  refreshing,
  onRefresh,
}: CoverGridProps) {
  const listRef = useRef<FlashListRef<Series>>(null);
  useScrollToTop(listRef);
  const tabBar = useTabBarScroll();
  const { width } = useWindowDimensions();
  // 3 columns for phones (<600px), 4 for tablets/foldables (<900px), 5 for large web screens
  const numColumns = width >= 900 ? 5 : width >= 600 ? 4 : 3;

  return (
    <FlashList
      ref={listRef}
      onScroll={tabBar.onScroll}
      scrollEventThrottle={16}
      data={items}
      numColumns={numColumns}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => (
        <View className="flex-1 px-xs pb-md">
          <CoverCard
            series={item}
            showTags={false}
            onPress={onPressItem ? () => onPressItem(item) : undefined}
          />
        </View>
      )}
      contentContainerStyle={{ paddingHorizontal: 10, paddingTop: 10, paddingBottom: 24 + tabBar.bottomSpace }}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={ListEmptyComponent}
      ListFooterComponent={
        showSkeletons ? (
          <View className="flex-row gap-xl px-md pb-xl">
            <View className="flex-1">
              <SkeletonCard />
            </View>
            <View className="flex-1">
              <SkeletonCard />
            </View>
          </View>
        ) : null
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      refreshing={refreshing}
      onRefresh={onRefresh}
      showsVerticalScrollIndicator={false}
    />
  );
}
