import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { useMyFavorites } from '@manhwa/logic/hooks/useProfile';
import { CoverCard } from '@manhwa/ui/components/cover/CoverCard';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Heart } from '@manhwa/ui/icons';

import { LoadMoreButton, TabSkeleton } from './TabStates';

/** Your favourite series (GET /me/favorites, filled in with GET /pornhwa/batch). */
export function ProfileFavoritesTab() {
  const router = useRouter();
  const { favorites, isPending, hasNextPage, fetchNextPage } = useMyFavorites();

  if (isPending && favorites.length === 0) return <TabSkeleton />;
  if (favorites.length === 0) {
    return (
      <EmptyState
        icon={Heart}
        title="No favourites"
        description="Tap the heart on a series to add it here."
      />
    );
  }

  return (
    <View className="gap-md">
      <View className="flex-row flex-wrap">
        {favorites.map((series) => (
          <View key={series.id} className="w-1/3 px-xs pb-md">
            <CoverCard
              series={series}
              showTags={false}
              onPress={() => router.push(`/series/${series.slug}`)}
            />
          </View>
        ))}
      </View>
      <LoadMoreButton hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} />
    </View>
  );
}
