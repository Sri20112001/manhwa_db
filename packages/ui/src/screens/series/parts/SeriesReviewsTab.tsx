import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useSeriesReviews } from '@manhwa/logic/hooks/useSeries';
import { RatingStars } from '@manhwa/ui/components/domain/RatingStars';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { MessageSquare } from '@manhwa/ui/icons';

export function SeriesReviewsTab({ slug }: { slug: string }) {
  const router = useRouter();
  const { items, isPending } = useSeriesReviews(slug, true);

  return (
    <View className="gap-md">
      <Button
        label="Write a review"
        onPress={() => router.push(`/review/${slug}`)}
        variant="outline"
        fullWidth
      />
      {items.length === 0 && !isPending ? (
        <EmptyState
          icon={MessageSquare}
          title="No reviews yet"
          description="Be the first to review this series."
        />
      ) : (
        items.map((rev) => (
          <View key={rev.id} className="gap-sm rounded-md border border-border bg-card p-md">
            <View className="flex-row items-center justify-between">
              <Text className="text-body font-inter-semibold text-foreground">{rev.userDisplayName}</Text>
              {rev.userRating ? <RatingStars rating={rev.userRating} /> : null}
            </View>
            <Text className="text-body text-muted">{rev.reviewText}</Text>
            {rev.createdAt ? (
              <Text className="text-micro text-muted">{new Date(rev.createdAt).toLocaleDateString()}</Text>
            ) : null}
          </View>
        ))
      )}
    </View>
  );
}
