import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useUserReviews } from '@manhwa/logic/hooks/useProfile';
import { RatingStars } from '@manhwa/ui/components/domain/RatingStars';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { MessageSquare } from '@manhwa/ui/icons';

import { LoadMoreButton, TabSkeleton } from './TabStates';

export function ProfileReviewsTab({ uid }: { uid: string }) {
  const router = useRouter();
  const { reviews, isPending, hasNextPage, fetchNextPage } = useUserReviews(uid);

  return (
    <View className="gap-md">
      {isPending && reviews.length === 0 ? (
        <TabSkeleton />
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No reviews"
          description="This user hasn't written any reviews yet."
        />
      ) : (
        <>
          {reviews.map((rev) => (
            <Pressable
              key={rev.id}
              accessibilityRole="button"
              accessibilityLabel={`Review of ${rev.title}`}
              onPress={() => router.push(`/series/${rev.slug}`)}
              className="gap-sm rounded-md border border-border bg-card p-md active:bg-elevated"
            >
              <View className="flex-row items-center justify-between gap-sm">
                <Text
                  className="flex-1 text-body font-inter-semibold text-foreground"
                  numberOfLines={1}
                >
                  {rev.title}
                </Text>
                {rev.rating ? <RatingStars rating={rev.rating} /> : null}
              </View>
              <Text className="text-body text-muted">{rev.reviewText}</Text>
              {rev.createdAt ? (
                <Text className="text-caption text-muted">
                  {new Date(rev.createdAt).toLocaleDateString()}
                </Text>
              ) : null}
            </Pressable>
          ))}
          <LoadMoreButton hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} />
        </>
      )}
    </View>
  );
}
