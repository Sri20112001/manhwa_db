import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { ArrowLeft, ChevronRight, Search, Users } from '@manhwa/ui/icons';

import { useCreatorSearch } from '@manhwa/logic/hooks/useCreators';
import type { CreatorSummary } from '@manhwa/shared/types/models';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Input } from '@manhwa/ui/components/primitives/Input';
import { Segmented } from '@manhwa/ui/components/primitives/Segmented';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

type RoleFilter = 'all' | 'author' | 'artist';
type SortField = 'works' | 'name';

function roleLabel(creator: CreatorSummary): string {
  return creator.roles.map((role) => (role === 'author' ? 'Author' : 'Artist')).join(' · ');
}

/** Search and browse authors and artists (GET /creators). */
export function CreatorsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const [input, setInput] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<RoleFilter>('all');
  const [sort, setSort] = useState<SortField>('works');

  const {
    creators,
    isPending,
    isError,
    error,
    isRefetching,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    refetch,
  } = useCreatorSearch({
    ...(name ? { name } : {}),
    type,
    sort,
    order: sort === 'name' ? 'asc' : 'desc',
  });

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />}
        title="Creators"
      />

      <View className="gap-sm border-b border-border px-lg py-sm">
        <Input
          leadingIcon={Search}
          placeholder="Search authors and artists"
          value={input}
          onChangeText={(text) => {
            setInput(text);
            if (text.trim().length === 0) setName('');
          }}
          onSubmitEditing={() => setName(input.trim())}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View className="flex-row gap-sm">
          <View className="flex-1">
            <Segmented<RoleFilter>
              options={[
                { label: 'All', value: 'all' },
                { label: 'Authors', value: 'author' },
                { label: 'Artists', value: 'artist' },
              ]}
              value={type}
              onChange={setType}
            />
          </View>
          <View className="w-36">
            <Segmented<SortField>
              options={[
                { label: 'Works', value: 'works' },
                { label: 'A–Z', value: 'name' },
              ]}
              value={sort}
              onChange={setSort}
            />
          </View>
        </View>
      </View>

      {isPending && creators.length === 0 ? (
        <View className="gap-md p-lg">
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
        </View>
      ) : isError && creators.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={error}
            title="Could not load creators"
            description="Check your connection and try again."
            onRetry={refetch}
          />
        </View>
      ) : (
        <FlashList
          data={creators}
          keyExtractor={(item) => `${item.id}-${item.roles.join('')}`}
          refreshing={isRefetching}
          onRefresh={refetch}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <EmptyState
              icon={Users}
              title="No creators found"
              description={name ? `Nothing matches "${name}".` : 'No creators to show.'}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.name}
              onPress={() => router.push(`/creators/${item.id}`)}
              className="flex-row items-center gap-md border-b border-border px-lg py-md active:bg-elevated"
            >
              <View className="flex-1">
                <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
                  {item.name}
                </Text>
                <Text className="text-caption text-muted" numberOfLines={1}>
                  {[
                    roleLabel(item),
                    item.totalWorks != null
                      ? `${item.totalWorks} ${item.totalWorks === 1 ? 'work' : 'works'}`
                      : null,
                    item.matchedAlias ? `aka ${item.matchedAlias}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <ChevronRight size={16} color={colors.muted} />
            </Pressable>
          )}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
        />
      )}
    </Screen>
  );
}
