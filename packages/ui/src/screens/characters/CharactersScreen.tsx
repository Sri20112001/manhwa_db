import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Users } from '@manhwa/ui/icons';

import { useBrowseCharacters } from '@manhwa/logic/hooks/useBrowseCharacters';
import { CharacterGrid } from '@manhwa/ui/components/cover/CharacterGrid';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';

export function CharactersScreen() {
  const router = useRouter();
  const {
    items: characters,
    isPending,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isRefetching,
  } = useBrowseCharacters(true);

  return (
    <Screen edges={['top']}>
      <GlassHeader edge={false} title="Characters" />

      {isError && characters.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={error}
            title="Could not load characters"
            description="Failed to retrieve character profiles."
            onRetry={refetch}
          />
        </View>
      ) : (
        <CharacterGrid
          items={characters}
          onPressItem={(c) => router.push(`/character/${c.id}`)}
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
                  icon={Users}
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
