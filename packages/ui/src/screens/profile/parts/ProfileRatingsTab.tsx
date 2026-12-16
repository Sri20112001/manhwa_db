import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useUserRatings } from '@manhwa/logic/hooks/useProfile';
import { RatingStars } from '@manhwa/ui/components/domain/RatingStars';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Star } from '@manhwa/ui/icons';

import { LoadMoreButton, TabSkeleton } from './TabStates';

export function ProfileRatingsTab({ uid }: { uid: string }) {
  const router = useRouter();
  const { ratings, isPending, hasNextPage, fetchNextPage } = useUserRatings(uid);

  return (
    <View className="gap-md">
      {isPending && ratings.length === 0 ? (
        <TabSkeleton />
      ) : ratings.length === 0 ? (
        <EmptyState icon={Star} title="No ratings" description="No series ratings found." />
      ) : (
        <>
          {ratings.map((r) => (
            <Pressable
              key={r.pornhwaId}
              accessibilityRole="button"
              accessibilityLabel={r.title}
              onPress={() => router.push(`/series/${r.slug}`)}
              className="flex-row items-center justify-between gap-md rounded-md border border-border bg-card p-md active:bg-elevated"
            >
              <Text className="flex-1 text-body font-inter-semibold text-foreground" numberOfLines={1}>
                {r.title}
              </Text>
              <RatingStars rating={r.rating} />
            </Pressable>
          ))}
          <LoadMoreButton hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} />
        </>
      )}
    </View>
  );
}
