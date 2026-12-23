import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Compass } from '@manhwa/ui/icons';

import { useDiscoverFeed, type DiscoverFeed } from '@manhwa/logic/hooks/useDiscover';
import { CoverGrid } from '@manhwa/ui/components/cover/CoverGrid';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';

/** Every page of one Discover feed (trending, top rated, new, recently updated). */
export function DiscoverFeedScreen({ feed }: { feed: DiscoverFeed }) {
  const router = useRouter();
  const {
    title,
    series,
    isPending,
    isError,
    error,
    isRefetching,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useDiscoverFeed(feed);

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />}
        title={title}
      />
      {isError && series.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={error}
            title={`Could not load ${title.toLowerCase()}`}
            description="Check your connection and try again."
            onRetry={refetch}
          />
        </View>
      ) : (
        <CoverGrid
          items={series}
          onPressItem={(item) => router.push(`/series/${item.slug}`)}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          showSkeletons={isPending || isFetchingNextPage}
          refreshing={isRefetching}
          onRefresh={refetch}
          ListEmptyComponent={
            isPending ? null : (
              <EmptyState icon={Compass} title="Nothing here yet" description="This feed is empty." />
            )
          }
        />
      )}
    </Screen>
  );
}
