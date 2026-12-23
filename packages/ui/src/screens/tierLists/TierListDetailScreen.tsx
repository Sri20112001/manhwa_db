import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ArrowLeft, Heart, Layers, ListOrdered, RefreshCcw } from '@manhwa/ui/icons';

import { useTierListDetail } from '@manhwa/logic/hooks/useTierLists';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { TierListItem } from '@manhwa/shared/types/models';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { Skeleton } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const TIER_ORDER = ['s', 'a', 'b', 'c', 'd', 'unranked'] as const;

const TIER_LABEL: Record<string, string> = {
  s: 'S',
  a: 'A',
  b: 'B',
  c: 'C',
  d: 'D',
  unranked: 'Unranked',
};

function tierColor(tier: string, colors: ReturnType<typeof useThemeColors>): string {
  switch (tier) {
    case 's':
      return colors.warning;
    case 'a':
      return colors.primary;
    case 'b':
      return colors.info;
    case 'c':
      return colors.success;
    case 'd':
      return colors.destructive;
    default:
      return colors.muted;
  }
}

function TierItemCard({
  item,
  onPress,
}: {
  item: TierListItem;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.name}
      onPress={onPress}
      className="mb-md w-[31%] gap-xs active:opacity-80"
    >
      <View
        className="overflow-hidden rounded-md border border-border bg-card"
        style={{ aspectRatio: 3 / 4, width: '100%' }}
      >
        <Image
          {...remoteImage(item.image, 'portrait')}
          contentFit="cover"
          contentPosition="top"
          style={{ width: '100%', height: '100%' }}
          accessibilityIgnoresInvertColors
        />
      </View>
      <Text className="text-caption font-inter-semibold text-foreground" numberOfLines={2}>
        {item.name}
      </Text>
      {item.pornhwaTitle ? (
        <Text className="text-micro text-muted" numberOfLines={1}>
          {item.pornhwaTitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

interface TierListDetailScreenProps {
  username: string;
  slug: string;
}

export function TierListDetailScreen({ username, slug }: TierListDetailScreenProps) {
  const router = useRouter();
  const colors = useThemeColors();
  const { list, isPending, isError, error, refetch, isRefetching } = useTierListDetail(username, slug);

  const grouped = useMemo(() => {
    const map = new Map<string, TierListItem[]>();
    for (const item of list?.items ?? []) {
      const tier = item.tier || 'unranked';
      const bucket = map.get(tier) ?? [];
      bucket.push(item);
      map.set(tier, bucket);
    }
    const tiers: string[] = [...TIER_ORDER];
    for (const key of map.keys()) {
      if (!tiers.includes(key)) tiers.push(key);
    }
    return tiers
      .map((tier) => ({
        tier,
        items: (map.get(tier) ?? []).sort((a, b) => a.position - b.position),
      }))
      .filter((group) => group.items.length > 0);
  }, [list]);

  const loading = isPending && !list;
  const failed = isError && !list;

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={
          <IconButton
            icon={ArrowLeft}
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/tier-lists'))}
          />
        }
        title={list?.title ?? 'Tier List'}
        right={
          <IconButton
            icon={RefreshCcw}
            accessibilityLabel="Refresh tier list"
            onPress={refetch}
            loading={isRefetching}
          />
        }
      />

      {loading ? (
        <View className="gap-lg p-lg">
          <View className="flex-row items-center gap-md">
            <Skeleton className="h-12 w-12 rounded-full" />
            <View className="flex-1 gap-sm">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
            </View>
          </View>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </View>
      ) : failed ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={error}
            title="Could not load tier list"
            description="This tier list could not be fetched. Check your connection and try again."
            onRetry={refetch}
          />
        </View>
      ) : !list ? (
        <View className="flex-1 items-center justify-center p-xl">
          <EmptyState
            icon={ListOrdered}
            title="Tier list unavailable"
            description="This tier list could not be found."
          />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerClassName="gap-xl p-lg pb-3xl"
        >
          <View className="gap-md rounded-2xl border border-border bg-card p-lg">
            <View className="flex-row items-center gap-md">
              <Avatar uri={list.avatarImage} name={list.username} size={48} />
              <View className="flex-1 gap-xs">
                <Text className="font-inter-bold text-h2 text-foreground">{list.title}</Text>
                <Text className="text-caption text-muted">{list.username}</Text>
              </View>
            </View>

            {list.description ? (
              <Text className="text-body leading-5 text-muted">{list.description}</Text>
            ) : null}

            <View className="flex-row items-center gap-lg rounded-xl border border-border/70 bg-elevated/70 px-md py-md">
              <View className="flex-row items-center gap-xs">
                <Heart size={15} color={colors.primary} />
                <Text className="font-inter-semibold text-caption text-foreground">
                  {list.likeCount}
                </Text>
                <Text className="text-caption text-muted">likes</Text>
              </View>
              <View className="flex-row items-center gap-xs">
                <Layers size={15} color={colors.muted} />
                <Text className="font-inter-semibold text-caption text-foreground">
                  {list.items.length}
                </Text>
                <Text className="text-caption text-muted">characters</Text>
              </View>
              {list.isCollaborative ? (
                <View className="rounded-full bg-primary-soft px-md py-0.5">
                  <Text className="text-micro font-inter-semibold text-primary">Collaborative</Text>
                </View>
              ) : null}
            </View>
          </View>

          {grouped.length === 0 ? (
            <View className="py-2xl">
              <EmptyState
                icon={ListOrdered}
                title="No characters yet"
                description="This tier list does not have any characters placed in it."
              />
            </View>
          ) : (
            grouped.map((group) => {
              const color = tierColor(group.tier, colors);
              return (
                <View key={group.tier} className="gap-md">
                  <View className="flex-row items-center gap-sm">
                    <View
                      className="min-w-[40px] items-center justify-center rounded-lg px-md py-1.5"
                      style={{ backgroundColor: color }}
                    >
                      <Text className="font-inter-bold text-caption text-white">
                        {TIER_LABEL[group.tier] ?? group.tier.toUpperCase()}
                      </Text>
                    </View>
                    <Text className="text-caption text-muted">
                      {group.items.length} {group.items.length === 1 ? 'character' : 'characters'}
                    </Text>
                  </View>
                  <View className="flex-row flex-wrap justify-between">
                    {group.items.map((item) => (
                      <TierItemCard
                        key={item.id || `${item.characterId}-${item.position}`}
                        item={item}
                        onPress={() => router.push(`/character/${item.characterId}`)}
                      />
                    ))}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </Screen>
  );
}
