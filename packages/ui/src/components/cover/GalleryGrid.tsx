import {
  ActivityIndicator,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';

import type { GalleryPanel } from '@manhwa/api/endpoints/gallery';
import { GalleryCard } from '@manhwa/ui/components/domain/GalleryCard';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Skeleton } from '@manhwa/ui/components/feedback/Skeleton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface GalleryGridProps {
  panels: GalleryPanel[];
  onPressPanel?: (panel: GalleryPanel) => void;
  onLongPressPanel?: (panel: GalleryPanel) => void;
  onToggleFavoritePanel?: (panel: GalleryPanel) => void;
  onSavePanel?: (panel: GalleryPanel) => void;
  favoriteIds?: Set<number>;
  selectionMode?: boolean;
  selectedIds?: Set<number>;
  onEndReached?: () => void;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  isPending?: boolean;
  isFetchingNextPage?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function GalleryGrid({
  panels,
  onPressPanel,
  onLongPressPanel,
  onToggleFavoritePanel,
  onSavePanel,
  favoriteIds,
  selectionMode = false,
  selectedIds,
  onEndReached,
  onScroll,
  isPending,
  isFetchingNextPage,
  refreshing,
  onRefresh,
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'Try another search or pull down to refresh.',
}: GalleryGridProps) {
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const numColumns = width >= 900 ? 4 : width >= 600 ? 3 : 2;

  return (
    <FlashList
      data={panels}
      numColumns={numColumns}
      masonry
      optimizeItemArrangement
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => (
        <View style={{ paddingHorizontal: 5, paddingBottom: 14 }}>
          <GalleryCard
            panel={item}
            isFavorite={favoriteIds?.has(item.id)}
            selectionMode={selectionMode}
            selected={selectedIds?.has(item.id)}
            onPress={onPressPanel ? () => onPressPanel(item) : undefined}
            onLongPress={onLongPressPanel ? () => onLongPressPanel(item) : undefined}
            onToggleFavorite={onToggleFavoritePanel ? () => onToggleFavoritePanel(item) : undefined}
            onSave={onSavePanel ? () => onSavePanel(item) : undefined}
          />
        </View>
      )}
      contentContainerStyle={{
        paddingHorizontal: 7,
        paddingTop: 8,
        paddingBottom: selectionMode ? 96 : 28,
      }}
      ListEmptyComponent={
        isPending ? (
          <View className="flex-row flex-wrap">
            {Array.from({ length: numColumns * 3 }).map((_, index) => (
              <View key={index} style={{ width: `${100 / numColumns}%` }} className="p-1.5">
                <Skeleton
                  className={
                    index % 3 === 0
                      ? 'aspect-[2/3] w-full rounded-xl'
                      : index % 2 === 0
                        ? 'aspect-[4/5] w-full rounded-xl'
                        : 'aspect-[3/4] w-full rounded-xl'
                  }
                />
              </View>
            ))}
          </View>
        ) : (
          <View className="py-2xl">
            <EmptyState title={emptyTitle} description={emptyDescription} />
          </View>
        )
      }
      ListFooterComponent={
        isFetchingNextPage ? (
          <View className="items-center py-lg">
            <ActivityIndicator color={colors.foreground} />
          </View>
        ) : null
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      onScroll={onScroll}
      scrollEventThrottle={16}
      refreshing={refreshing}
      onRefresh={onRefresh}
      showsVerticalScrollIndicator={false}
    />
  );
}
