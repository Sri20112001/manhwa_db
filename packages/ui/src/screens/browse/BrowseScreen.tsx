import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, Dices, Search as EmptySearch, SlidersHorizontal, Users as EmptyUsers } from '@manhwa/ui/icons';

import { useBrowse } from '@manhwa/logic/hooks/useBrowse';
import { useBrowseCharacters } from '@manhwa/logic/hooks/useBrowseCharacters';
import { useRandomSeries } from '@manhwa/logic/hooks/useRandomSeries';
import { useRootStore } from '@manhwa/logic/store';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import type { CatalogueSort, SeriesStatus } from '@manhwa/shared/types/filters';
import { CharacterGrid } from '@manhwa/ui/components/cover/CharacterGrid';
import { CoverGrid } from '@manhwa/ui/components/cover/CoverGrid';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { ScrollRow } from '@manhwa/ui/components/layout/ScrollRow';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const STATUS_FILTERS: { label: string; value: SeriesStatus }[] = [
  { label: 'On Going', value: 'On Going' },
  { label: 'Completed', value: 'Completed' },
  { label: 'Hiatus', value: 'Hiatus' },
];

const SORTS: { label: string; value: CatalogueSort }[] = [
  { label: 'Rating', value: 'average_rating' },
  { label: 'Total Ratings', value: 'total_ratings' },
  { label: 'Chapters', value: 'chapter_count' },
  { label: 'Updated', value: 'updated_at' },
  { label: 'Title', value: 'title' },
];

export function BrowseScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const searchParams = useLocalSearchParams<{ genre?: string }>();
  const filters = useRootStore((state) => state.browseFilters);
  const toggleStatus = useRootStore((state) => state.toggleStatus);
  const patchFilters = useRootStore((state) => state.patchFilters);
  const setSort = useRootStore((state) => state.setSort);
  const activeCount = useRootStore((state) => state.activeFilterCount());

  const [sortIndex, setSortIndex] = useState(0);
  const [segment, setSegment] = useState<'series' | 'characters'>('series');
  const { surpriseMe, isPickingRandom } = useRandomSeries();

  useEffect(() => {
    if (searchParams.genre && !filters.tags.includes(searchParams.genre)) {
      patchFilters({ tags: [searchParams.genre] });
    }
  }, [searchParams.genre, filters.tags, patchFilters]);

  const {
    items,
    isPending,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isRefetching,
  } = useBrowse(filters, segment === 'series');

  const {
    items: characters,
    isPending: isCharactersPending,
    isError: isCharactersError,
    refetch: refetchCharacters,
    fetchNextPage: fetchNextCharactersPage,
    hasNextPage: hasNextCharactersPage,
    isFetchingNextPage: isFetchingNextCharactersPage,
    isRefetching: isRefetchingCharacters,
  } = useBrowseCharacters(segment === 'characters');

  const handleNextSort = () => {
    const next = (sortIndex + 1) % SORTS.length;
    setSortIndex(next);
    const selected = SORTS[next]!;
    setSort(selected.value);
  };

  const handleToggleOrientation = (orient: 'yaoi' | 'yuri') => {
    if (filters.orientation === orient) {
      patchFilters({ orientation: 'any' });
    } else {
      patchFilters({ orientation: orient });
    }
  };

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        title="Explore"
        right={
          <View className="flex-row items-center gap-xs">
            <IconButton
              icon={Dices}
              accessibilityLabel="Pick random manhwa"
              onPress={() =>
                surpriseMe(
                  filters.orientation === 'yaoi' || filters.orientation === 'yuri'
                    ? filters.orientation
                    : undefined,
                )
              }
              loading={isPickingRandom}
              size={20}
            />
            {segment === 'series' ? (
              <IconButton
                icon={SlidersHorizontal}
                accessibilityLabel={`Filters (${activeCount} active)`}
                variant={activeCount > 0 ? 'primary-soft' : 'plain'}
                onPress={() => router.push('/filters')}
              />
            ) : null}
          </View>
        }
      />

      <View className="gap-xs pb-xs">
        <View className="flex-row items-center gap-xs px-lg pt-xs">
          <Chip
            label="Series"
            active={segment === 'series'}
            onPress={() => {
              if (segment === 'series') return;
              hapticSelection();
              setSegment('series');
            }}
          />
          <Chip
            label="Characters"
            active={segment === 'characters'}
            onPress={() => {
              if (segment === 'characters') return;
              hapticSelection();
              setSegment('characters');
            }}
          />
        </View>

        {segment === 'series' ? (
          <ScrollRow className="px-lg">
            {STATUS_FILTERS.map((s) => {
              const active = filters.status.includes(s.value);
              return (
                <Chip
                  key={s.value}
                  label={s.label}
                  active={active}
                  onPress={() => {
                    hapticSelection();
                    toggleStatus(s.value);
                  }}
                />
              );
            })}
            <Chip
              label="Yaoi"
              active={filters.orientation === 'yaoi'}
              onPress={() => {
                hapticSelection();
                handleToggleOrientation('yaoi');
              }}
            />
            <Chip
              label="Yuri"
              active={filters.orientation === 'yuri'}
              onPress={() => {
                hapticSelection();
                handleToggleOrientation('yuri');
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Sort: ${SORTS[sortIndex]?.label}`}
              onPress={() => {
                hapticSelection();
                handleNextSort();
              }}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-xs"
            >
              <Text className="font-inter-medium text-caption text-foreground">
                {SORTS[sortIndex]?.label}
              </Text>
              <ChevronDown size={14} color={colors.muted} />
            </Pressable>
          </ScrollRow>
        ) : null}
      </View>

      {segment === 'series' ? (
        isError && items.length === 0 ? (
          <View className="flex-1 items-center justify-center p-xl">
            <ErrorState
              title="Could not load catalogue"
              description="Failed to retrieve catalogue series."
              onRetry={refetch}
            />
          </View>
        ) : (
          <CoverGrid
            items={items}
            onPressItem={(s) => router.push(`/series/${s.slug}`)}
            onEndReached={() => {
              if (hasNextPage && !isFetchingNextPage) {
                fetchNextPage();
              }
            }}
            showSkeletons={isPending || isFetchingNextPage}
            refreshing={isRefetching}
            onRefresh={refetch}
            ListEmptyComponent={
              !isPending ? (
                <View className="py-2xl">
                  <EmptyState
                    icon={EmptySearch}
                    title="No series found"
                    description="Try adjusting your status, tags, or orientation filters."
                  />
                </View>
              ) : null
            }
          />
        )
      ) : isCharactersError && characters.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            title="Could not load characters"
            description="Failed to retrieve character profiles."
            onRetry={refetchCharacters}
          />
        </View>
      ) : (
        <CharacterGrid
          items={characters}
          onPressItem={(c) => router.push(`/character/${c.id}`)}
          onEndReached={() => {
            if (hasNextCharactersPage && !isFetchingNextCharactersPage) {
              fetchNextCharactersPage();
            }
          }}
          showSkeletons={isCharactersPending || isFetchingNextCharactersPage}
          refreshing={isRefetchingCharacters}
          onRefresh={refetchCharacters}
          ListEmptyComponent={
            !isCharactersPending ? (
              <View className="py-2xl">
                <EmptyState
                  icon={EmptyUsers}
                  title="No characters found"
                  description="Character profiles will appear here once they are documented."
                />
              </View>
            ) : null
          }
        />
      )}
    </Screen>
  );
}
