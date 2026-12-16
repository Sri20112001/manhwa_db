import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { useUserTracking } from '@manhwa/logic/hooks/useProfile';
import { CoverCard } from '@manhwa/ui/components/cover/CoverCard';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { BookMarked } from '@manhwa/ui/icons';

import { LoadMoreButton, TabSkeleton } from './TabStates';

export function ProfileTrackingTab({ uid }: { uid: string }) {
  const router = useRouter();
  const { entries, isPending, hasNextPage, fetchNextPage } = useUserTracking(uid);

  return (
    <View className="gap-md">
      {isPending && entries.length === 0 ? (
        <TabSkeleton />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="No tracked series"
          description="No tracking records found for this user."
        />
      ) : (
        <>
          <View className="flex-row flex-wrap gap-md">
            {entries.map((entry) => (
              <View key={entry.series.id} className="w-[47%]">
                <CoverCard
                  series={entry.series}
                  onPress={() => router.push(`/series/${entry.series.slug}`)}
                />
              </View>
            ))}
          </View>
          <LoadMoreButton hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} />
        </>
      )}
    </View>
  );
}
