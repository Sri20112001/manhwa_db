import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useRouter, useScrollToTop } from 'expo-router';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import {
  ArrowUpDown,
  Bookmark,
  BookMarked as EmptyBookMarked,
  LayoutGrid,
  List as ListIcon,
  Search,
} from '@manhwa/ui/icons';

import { useBookmarks } from '@manhwa/logic/hooks/useBookmarks';
import { useLibrary, useLibraryCounts } from '@manhwa/logic/hooks/useLibrary';
import { useTrackingMutations } from '@manhwa/logic/hooks/useTrackingMutations';
import { useRootStore } from '@manhwa/logic/store';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import type { LibrarySort, LibraryStatusTab } from '@manhwa/shared/types/filters';
import { CoverCard } from '@manhwa/ui/components/cover/CoverCard';
import { TrackingRow } from '@manhwa/ui/components/domain/TrackingRow';
import { ChapterProgressSheet } from '@manhwa/ui/components/domain/ChapterProgressSheet';
import type { TrackingEntry } from '@manhwa/shared/types/models';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { useTabBarScroll } from '@manhwa/ui/components/layout/TabBarVisibility';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const STATUS_FILTERS: { id: LibraryStatusTab; label: string }[] = [
  { id: 'reading', label: 'Reading' },
  { id: 'plan_to_read', label: 'Plan' },
  { id: 'completed', label: 'Completed' },
  { id: 'on_hold', label: 'On Hold' },
  { id: 'dropped', label: 'Dropped' },
  { id: 're_reading', label: 'Re-reading' },
];

const SORTS: { label: string; value: LibrarySort }[] = [
  { label: 'Updated', value: 'updated' },
  { label: 'Title', value: 'title' },
  { label: 'Priority', value: 'priority' },
  { label: 'Rating', value: 'rating' },
];

export function LibraryScreen() {
  const router = useRouter();
  const listRef = useRef<FlashListRef<TrackingEntry>>(null);
  useScrollToTop(listRef);
  const tabBar = useTabBarScroll();
  const colors = useThemeColors();
  const { width } = useWindowDimensions();
  const gridColumns = width >= 768 ? 4 : width >= 540 ? 3 : 2;

  const activeStatusTab = useRootStore((state) => state.activeStatusTab);
  const librarySort = useRootStore((state) => state.librarySort);
  const libraryViewMode = useRootStore((state) => state.libraryViewMode);
  const setActiveStatusTab = useRootStore((state) => state.setActiveStatusTab);
  const setLibrarySort = useRootStore((state) => state.setLibrarySort);
  const setLibraryViewMode = useRootStore((state) => state.setLibraryViewMode);

  const sortIndex = Math.max(
    0,
    SORTS.findIndex((sort) => sort.value === librarySort),
  );

  const {
    entries,
    isPending,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isRefetching,
  } = useLibrary(activeStatusTab, librarySort);

  const { counts, total: libraryTotal } = useLibraryCounts();
  const { total: bookmarkTotal } = useBookmarks();
  const { incrementChapter, setProgress } = useTrackingMutations();
  const [progressEntry, setProgressEntry] = useState<TrackingEntry | null>(null);

  const handleCycleSort = () => {
    hapticSelection();
    const next = (sortIndex + 1) % SORTS.length;
    const selected = SORTS[next];
    if (selected) setLibrarySort(selected.value);
  };

  const handleToggleView = () => {
    hapticSelection();
    setLibraryViewMode(libraryViewMode === 'list' ? 'grid' : 'list');
  };

  const handleSelectStatus = (id: LibraryStatusTab) => {
    if (id === activeStatusTab) return;
    hapticSelection();
    setActiveStatusTab(id);
  };

  const headerSection = (
    <View className="gap-md pb-md pt-sm">
      {/* Pill Status Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-xs px-lg"
      >
        {STATUS_FILTERS.map((filter) => {
          const active = activeStatusTab === filter.id;
          const count = counts ? counts[filter.id as keyof typeof counts] : undefined;
          const label = count != null && count > 0 ? `${filter.label} · ${count}` : filter.label;
          return (
            <Chip
              key={filter.id}
              label={label}
              active={active}
              onPress={() => handleSelectStatus(filter.id)}
            />
          );
        })}
      </ScrollView>

      {/* Subtle Sort & Count Bar */}
      <View className="flex-row items-center justify-between px-lg">
        <Text className="text-caption text-muted">
          {libraryTotal > 0 ? `${entries.length} shown · ${libraryTotal} total` : 'Your tracked series'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sort by ${SORTS[sortIndex]?.label}`}
          onPress={handleCycleSort}
          className="flex-row items-center gap-1 rounded-full border border-border bg-card px-sm py-1 active:bg-elevated"
        >
          <ArrowUpDown size={12} color={colors.muted} />
          <Text className="font-inter-medium text-micro text-foreground">
            {SORTS[sortIndex]?.label}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        title="Library"
        right={
          <>
            <IconButton
              icon={Bookmark}
              accessibilityLabel={`Bookmarks${bookmarkTotal > 0 ? ` (${bookmarkTotal})` : ''}`}
              badge={bookmarkTotal > 0 ? bookmarkTotal : undefined}
              onPress={() => router.push('/bookmarks')}
            />
            <IconButton
              icon={Search}
              accessibilityLabel="Search library"
              onPress={() => router.push('/(tabs)/search')}
            />
            <IconButton
              icon={libraryViewMode === 'list' ? LayoutGrid : ListIcon}
              accessibilityLabel={`Switch to ${libraryViewMode === 'list' ? 'grid' : 'list'} view`}
              onPress={handleToggleView}
            />
          </>
        }
      />

      {isPending && entries.length === 0 ? (
        <View className="flex-1">
          {headerSection}
          <View className="gap-md px-lg">
            <SkeletonSeriesRow />
            <SkeletonSeriesRow />
            <SkeletonSeriesRow />
          </View>
        </View>
      ) : isError && entries.length === 0 ? (
        <View className="flex-1">
          {headerSection}
          <View className="flex-1 items-center justify-center p-xl">
            <ErrorState
              error={error}
              title="Could not load library"
              description="Failed to fetch your reading tracking."
              onRetry={refetch}
            />
          </View>
        </View>
      ) : entries.length === 0 ? (
        <View className="flex-1">
          {headerSection}
          <View className="flex-1 items-center justify-center p-xl">
            <EmptyState
              icon={EmptyBookMarked}
              title="Nothing here yet"
              description="Add a series from its page."
              actionLabel="Browse catalogue"
              onAction={() => router.push('/(tabs)/browse')}
            />
          </View>
        </View>
      ) : libraryViewMode === 'list' ? (
        <FlashList
          ref={listRef}
          onScroll={tabBar.onScroll}
          scrollEventThrottle={16}
          data={entries}
          keyExtractor={(item) => String(item.id)}
          refreshing={isRefetching}
          onRefresh={refetch}
          ListHeaderComponent={headerSection}
          contentContainerStyle={{ paddingBottom: 24 + tabBar.bottomSpace }}
          renderItem={({ item }) => (
            <TrackingRow
              entry={item}
              onPress={() => router.push(`/series/${item.series.slug}`)}
              onIncrement={() => incrementChapter(item.series.slug)}
              onRate={() => router.push(`/review/${item.series.slug}`)}
              onEditProgress={() => setProgressEntry(item)}
            />
          )}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) {
              fetchNextPage();
            }
          }}
        />
      ) : (
        <FlashList
          ref={listRef}
          onScroll={tabBar.onScroll}
          scrollEventThrottle={16}
          key={`grid-${gridColumns}`}
          data={entries}
          numColumns={gridColumns}
          keyExtractor={(item) => String(item.id)}
          refreshing={isRefetching}
          onRefresh={refetch}
          ListHeaderComponent={headerSection}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24 + tabBar.bottomSpace }}
          renderItem={({ item }) => (
            <View className="flex-1 px-xs pb-md">
              <CoverCard
                series={item.series}
                showTags={false}
                onPress={() => router.push(`/series/${item.series.slug}`)}
              />
            </View>
          )}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) {
              fetchNextPage();
            }
          }}
        />
      )}
      <ChapterProgressSheet
        visible={progressEntry != null}
        onClose={() => setProgressEntry(null)}
        seriesTitle={progressEntry?.series.title ?? ''}
        currentChapter={progressEntry?.currentChapter ?? null}
        totalChapters={progressEntry?.series.totalChapters ?? null}
        onSave={(chapter) => {
          if (progressEntry) setProgress(progressEntry.series.slug, progressEntry, chapter);
          setProgressEntry(null);
        }}
      />
    </Screen>
  );
}
