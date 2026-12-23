import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { ArrowLeft, Heart, Layers, ListOrdered, RefreshCcw } from '@manhwa/ui/icons';

import { useTierLists } from '@manhwa/logic/hooks/useTierLists';
import type { TierListSummary } from '@manhwa/shared/types/models';
import { Collage } from '@manhwa/ui/components/cover/Collage';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

function TierListCard({
  list,
  onPress,
}: {
  list: TierListSummary;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const updated = list.updatedAt ? new Date(list.updatedAt) : null;
  const updatedLabel =
    updated && Number.isFinite(updated.getTime())
      ? `Updated ${updated.toLocaleDateString()}`
      : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={list.title}
      onPress={onPress}
      className="mb-md flex-row gap-md rounded-md border border-border bg-card p-md active:bg-elevated"
    >
      <Collage images={list.coverImages} size={96} />
      <View className="flex-1 justify-center gap-xs">
        <Text className="text-h3 font-inter-semibold text-foreground" numberOfLines={1}>
          {list.title}
        </Text>
        {list.description ? (
          <Text className="text-caption text-muted" numberOfLines={2}>
            {list.description}
          </Text>
        ) : null}
        <View className="flex-row items-center justify-between pt-xs">
          <View className="flex-row items-center gap-sm">
            <View className="flex-row items-center gap-xs">
              <Heart size={13} color={colors.primary} />
              <Text className="text-micro text-muted">{list.likeCount}</Text>
            </View>
            <View className="flex-row items-center gap-xs">
              <Layers size={13} color={colors.muted} />
              <Text className="text-micro text-muted">{list.itemCount} items</Text>
            </View>
          </View>
          <View className="flex-row items-center gap-xs">
            <Avatar uri={list.avatarImage} name={list.username} size={20} />
            <Text className="text-micro text-muted" numberOfLines={1}>
              {list.username}
            </Text>
          </View>
        </View>
        {updatedLabel ? <Text className="text-micro text-muted">{updatedLabel}</Text> : null}
      </View>
    </Pressable>
  );
}

export function TierListsScreen() {
  const router = useRouter();
  const {
    lists,
    total,
    isPending,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isRefetching,
  } = useTierLists();

  const loading = isPending && lists.length === 0;
  const failed = isError && lists.length === 0;

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={
          <IconButton
            icon={ArrowLeft}
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          />
        }
        title="Tier lists"
        right={
          <IconButton
            icon={RefreshCcw}
            accessibilityLabel="Refresh tier lists"
            onPress={refetch}
            loading={isRefetching}
          />
        }
      />

      {loading ? (
        <View className="gap-md p-lg">
          {[1, 2, 3, 4].map((key) => (
            <SkeletonSeriesRow key={key} />
          ))}
        </View>
      ) : failed ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={error}
            title="Could not load tier lists"
            description="Community tier lists could not be fetched. Check your connection and try again."
            onRetry={refetch}
          />
        </View>
      ) : lists.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <EmptyState
            icon={ListOrdered}
            title="No tier lists yet"
            description="Public community tier lists will appear here."
          />
        </View>
      ) : (
        <FlashList
          data={lists}
          keyExtractor={(item) => `${item.id}-${item.username}-${item.slug}`}
          contentContainerStyle={{ padding: 16 }}
          ListHeaderComponent={
            <View className="mb-md flex-row items-center justify-between">
              <Text className="text-caption text-muted">
                {total > 0 ? `${total} community tier lists` : 'Community tier lists'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TierListCard
              list={item}
              onPress={() =>
                router.push(
                  `/tier-lists/${encodeURIComponent(item.username)}/${encodeURIComponent(item.slug)}`,
                )
              }
            />
          )}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          onEndReachedThreshold={0.6}
          onRefresh={refetch}
          refreshing={isRefetching}
          showsVerticalScrollIndicator={false}
        />
      )}
    </Screen>
  );
}
