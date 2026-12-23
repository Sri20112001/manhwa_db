import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { ArrowLeft, Layers } from '@manhwa/ui/icons';

import { useChaptersByTag } from '@manhwa/logic/hooks/useChapters';
import { ChapterHitRow } from '@manhwa/ui/components/domain/ChapterHitRow';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';

/** Every chapter carrying one tag (GET /chapters/tag/{tag}). */
export function ChapterTagScreen({ tag }: { tag: string }) {
  const router = useRouter();
  const result = useChaptersByTag(tag);

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />}
        title={tag}
      />
      {result.isPending && result.hits.length === 0 ? (
        <View className="gap-md p-lg">
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
        </View>
      ) : result.isError && result.hits.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={result.error}
            title="Could not load chapters"
            description="Check your connection and try again."
            onRetry={result.refetch}
          />
        </View>
      ) : (
        <FlashList
          data={result.hits}
          keyExtractor={(hit) => String(hit.chapter.id)}
          refreshing={result.isRefetching}
          onRefresh={result.refetch}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <EmptyState icon={Layers} title="No chapters" description={`No chapters are tagged ${tag}.`} />
          }
          renderItem={({ item }) => (
            <ChapterHitRow hit={item} onPress={() => router.push(`/chapter/${item.chapter.id}`)} />
          )}
          onEndReached={() => {
            if (result.hasNextPage && !result.isFetchingNextPage) result.fetchNextPage();
          }}
        />
      )}
    </Screen>
  );
}
