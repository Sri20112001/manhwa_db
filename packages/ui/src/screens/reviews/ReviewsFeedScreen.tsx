import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { ArrowLeft, MessageSquare } from '@manhwa/ui/icons';

import { useReviewsFeed } from '@manhwa/logic/hooks/useReviewsFeed';
import type { FeedReview } from '@manhwa/shared/types/models';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { RatingStars } from '@manhwa/ui/components/domain/RatingStars';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
}

function ReviewCard({ review, onOpenSeries }: { review: FeedReview; onOpenSeries?: () => void }) {
  return (
    <View className="gap-sm border-b border-border px-lg py-md">
      {review.series ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${review.series.title}`}
          onPress={onOpenSeries}
          disabled={!onOpenSeries}
          className="flex-row items-center gap-sm active:opacity-75"
        >
          <CoverThumb uri={review.series.coverImage} width={32} height={44} />
          <Text className="flex-1 text-body font-inter-semibold text-foreground" numberOfLines={1}>
            {review.series.title}
          </Text>
        </Pressable>
      ) : null}
      <View className="flex-row items-center gap-sm">
        <Avatar uri={review.avatarImage} name={review.userDisplayName} size={24} />
        <Text className="flex-1 text-caption font-inter-medium text-foreground" numberOfLines={1}>
          {review.userDisplayName}
        </Text>
        {review.rating != null ? <RatingStars rating={review.rating} size={12} /> : null}
      </View>
      <Text className="text-body leading-6 text-muted" numberOfLines={8}>
        {review.reviewText}
      </Text>
      <Text className="text-micro text-muted">
        {formatDate(review.createdAt)}
        {review.isEdited ? ' · edited' : ''}
      </Text>
    </View>
  );
}

/** Newest reviews across the whole catalogue (GET /reviews). */
export function ReviewsFeedScreen() {
  const router = useRouter();
  const feed = useReviewsFeed();

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />}
        title="Community reviews"
      />
      {feed.isPending && feed.reviews.length === 0 ? (
        <View className="gap-md p-lg">
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
        </View>
      ) : feed.isError && feed.reviews.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={feed.error}
            title="Could not load reviews"
            description="Check your connection and try again."
            onRetry={feed.refetch}
          />
        </View>
      ) : (
        <FlashList
          data={feed.reviews}
          keyExtractor={(review) => String(review.id)}
          refreshing={feed.isRefetching}
          onRefresh={feed.refetch}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <EmptyState icon={MessageSquare} title="No reviews yet" description="Reviews will show up here." />
          }
          renderItem={({ item }) => (
            <ReviewCard
              review={item}
              onOpenSeries={
                item.series?.slug ? () => router.push(`/series/${item.series?.slug}`) : undefined
              }
            />
          )}
          onEndReached={() => {
            if (feed.hasNextPage && !feed.isFetchingNextPage) feed.fetchNextPage();
          }}
        />
      )}
    </Screen>
  );
}
