import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { ArrowLeft, Layers, X } from '@manhwa/ui/icons';

import { useChapterSearch, useChapterTags } from '@manhwa/logic/hooks/useChapters';
import { ChapterHitRow } from '@manhwa/ui/components/domain/ChapterHitRow';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Segmented } from '@manhwa/ui/components/primitives/Segmented';

type SortOption = 'default' | 'tag-matches' | 'release-newest' | 'added-newest';

const SORTS: { label: string; value: SortOption }[] = [
  { label: 'Best', value: 'default' },
  { label: 'Matches', value: 'tag-matches' },
  { label: 'Newest', value: 'release-newest' },
  { label: 'Added', value: 'added-newest' },
];

/** Find chapters by their tags (GET /chapters/tags + GET /chapters/search). */
export function ChapterSearchScreen() {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [tagMode, setTagMode] = useState<'any' | 'all'>('any');
  const [sort, setSort] = useState<SortOption>('default');
  const tags = useChapterTags();

  const params = useMemo(
    () => ({
      ...(selected.length > 0 ? { tags: selected.join(','), tagMode } : {}),
      sort,
    }),
    [selected, tagMode, sort],
  );
  const search = useChapterSearch(params);

  const toggle = (tag: string) =>
    setSelected((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));

  const unselected = (tags.data ?? []).filter((tag) => !selected.includes(tag.name));

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />}
        title="Chapters"
        right={
          selected.length > 0 ? (
            <IconButton icon={X} accessibilityLabel="Clear tags" onPress={() => setSelected([])} />
          ) : null
        }
      />

      <View className="gap-sm border-b border-border py-sm">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-xs px-lg"
        >
          {selected.map((tag) => (
            <Chip key={tag} label={tag} active onPress={() => toggle(tag)} />
          ))}
          {tags.isPending && selected.length === 0 ? (
            <Text className="text-caption text-muted">Loading tags…</Text>
          ) : null}
          {unselected.slice(0, 60).map((tag) => (
            <Chip
              key={tag.name}
              label={tag.count > 0 ? `${tag.name} ${tag.count}` : tag.name}
              onPress={() => toggle(tag.name)}
            />
          ))}
        </ScrollView>
        <View className="flex-row gap-sm px-lg">
          <View className="w-28">
            <Segmented<'any' | 'all'>
              options={[
                { label: 'Any', value: 'any' },
                { label: 'All', value: 'all' },
              ]}
              value={tagMode}
              onChange={setTagMode}
            />
          </View>
          <View className="flex-1">
            <Segmented<SortOption> options={SORTS} value={sort} onChange={setSort} scrollable />
          </View>
        </View>
        {search.total != null ? (
          <Text className="px-lg text-micro text-muted">
            {search.total.toLocaleString()} {search.total === 1 ? 'chapter' : 'chapters'}
          </Text>
        ) : null}
      </View>

      {search.isPending && search.hits.length === 0 ? (
        <View className="gap-md p-lg">
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
        </View>
      ) : search.isError && search.hits.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={search.error}
            title="Could not search chapters"
            description="Check your connection and try again."
            onRetry={search.refetch}
          />
        </View>
      ) : (
        <FlashList
          data={search.hits}
          keyExtractor={(hit) => String(hit.chapter.id)}
          refreshing={search.isRefetching}
          onRefresh={search.refetch}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <EmptyState
              icon={Layers}
              title="No chapters found"
              description="Try fewer tags, or match any tag instead of all."
            />
          }
          renderItem={({ item }) => (
            <ChapterHitRow hit={item} onPress={() => router.push(`/chapter/${item.chapter.id}`)} />
          )}
          onEndReached={() => {
            if (search.hasNextPage && !search.isFetchingNextPage) search.fetchNextPage();
          }}
        />
      )}
    </Screen>
  );
}
