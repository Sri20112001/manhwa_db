import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  BarChart3,
  Bell,
  BookOpen,
  Dices,
  FolderOpen,
  Image,
  Layers,
  ListOrdered,
  Shuffle,
  Star,
  Trophy,
  Users,
} from '@manhwa/ui/icons';

import { useDiscover } from '@manhwa/logic/hooks/useDiscover';
import { useRandomSeries } from '@manhwa/logic/hooks/useRandomSeries';
import { latestPerSeries } from '@manhwa/logic/reading/history';
import { useRootStore } from '@manhwa/logic/store';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { LogoLockup } from '@manhwa/ui/components/brand/LogoLockup';
import { HomeSeriesCard } from '@manhwa/ui/components/cover/HomeSeriesCard';
import { ContinueReadingCard } from '@manhwa/ui/components/domain/ContinueReadingCard';
import { StatTile } from '@manhwa/ui/components/domain/StatTile';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonCoverCard } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { ScrollRow } from '@manhwa/ui/components/layout/ScrollRow';
import { SectionHeader } from '@manhwa/ui/components/layout/SectionHeader';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export function DiscoverScreen() {
  const router = useRouter();
  const { openGallery } = useCrossAppNav();
  const readingHistory = useRootStore((state) => state.readingHistory);
  const continueReading = useMemo(() => latestPerSeries(readingHistory, 12), [readingHistory]);
  const colors = useThemeColors();
  const {
    sections,
    random,
    isRandomPending,
    shuffleRandom,
    stats,
    isStatsPending,
    isError,
    refetch,
  } = useDiscover();
  const { surpriseMe, isPickingRandom } = useRandomSeries();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    refetch();
    shuffleRandom();
    setRefreshing(false);
  };

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<LogoLockup markSize={28} />}
        right={
          <>
            <IconButton
              icon={Dices}
              accessibilityLabel="Surprise Me (Pick a random manhwa)"
              onPress={() => surpriseMe()}
              loading={isPickingRandom}
              size={20}
            />
            <IconButton
              icon={Bell}
              accessibilityLabel="Notifications"
              onPress={() => router.push('/notifications')}
            />
          </>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="pb-2xl"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Database Statistics */}
        <View className="mt-md">
          <SectionHeader
            title="Database Statistics"
            right={
              <IconButton
                icon={BarChart3}
                accessibilityLabel="View full stats and leaderboards"
                onPress={() => router.push('/stats')}
                size={18}
              />
            }
          />
          <View className="gap-md px-lg">
            <View className="flex-row gap-md">
              <StatTile
                icon={BookOpen}
                value={stats?.totalPornhwa ?? (isStatsPending ? '...' : 0)}
                caption="Manhwa Series"
              />
              <StatTile
                icon={Users}
                value={stats?.totalCharacters ?? (isStatsPending ? '...' : 0)}
                caption="Characters"
              />
            </View>
            <View className="flex-row gap-md">
              <StatTile
                icon={Layers}
                value={stats?.totalChapters ?? (isStatsPending ? '...' : 0)}
                caption="Indexed Chapters"
              />
              <StatTile
                icon={Star}
                value={stats?.totalRatings ?? (isStatsPending ? '...' : 0)}
                caption="Ratings"
              />
            </View>
          </View>
        </View>
          {continueReading.length > 0 ? (
            <View className="mt-xl">
              <SectionHeader
                title="Continue reading"
                onPress={() => router.push('/history')}
                accessibilityLabel="View reading history"
              />
              <ScrollRow>
                {continueReading.map((entry) => (
                  <ContinueReadingCard key={entry.slug} entry={entry} />
                ))}
              </ScrollRow>
            </View>
          ) : null}

          <View className="mx-lg mt-xl flex-row gap-sm">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open reading home"
              onPress={() => router.push('/reader')}
              className="flex-1 gap-xs rounded-2xl border border-border bg-card p-md active:bg-elevated"
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
                <BookOpen size={17} color={colors.primary} />
              </View>
              <View className="mt-xs">
                <Text className="font-inter-semibold text-caption text-foreground">Reading</Text>
                <Text numberOfLines={1} className="text-micro text-muted">
                  Recent chapters
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open local CBZ library"
              onPress={() => router.push('/local')}
              className="flex-1 gap-xs rounded-2xl border border-border bg-card p-md active:bg-elevated"
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
                <FolderOpen size={17} color={colors.primary} />
              </View>
              <View className="mt-xs">
                <Text className="font-inter-semibold text-caption text-foreground">Local CBZ</Text>
                <Text numberOfLines={1} className="text-micro text-muted">
                  Import &amp; map
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open series gallery"
              onPress={() => openGallery()}
              className="flex-1 gap-xs rounded-2xl border border-border bg-card p-md active:bg-elevated"
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
                <Image size={17} color={colors.primary} />
              </View>
              <View className="mt-xs">
                <Text className="font-inter-semibold text-caption text-foreground">Gallery</Text>
                <Text numberOfLines={1} className="text-micro text-muted">
                  Artwork feed
                </Text>
              </View>
            </Pressable>
          </View>

          <View className="mx-lg mt-sm flex-row gap-sm">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open rankings"
              onPress={() => router.push('/rankings')}
              className="flex-1 flex-row items-center gap-sm rounded-2xl border border-border bg-card p-md active:bg-elevated"
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
                <Trophy size={17} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="font-inter-semibold text-caption text-foreground">Rankings</Text>
                <Text numberOfLines={1} className="text-micro text-muted">
                  Top charts
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open community tier lists"
              onPress={() => router.push('/tier-lists')}
              className="flex-1 flex-row items-center gap-sm rounded-2xl border border-border bg-card p-md active:bg-elevated"
            >
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
                <ListOrdered size={17} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="font-inter-semibold text-caption text-foreground">Tier Lists</Text>
                <Text numberOfLines={1} className="text-micro text-muted">
                  Community picks
                </Text>
              </View>
            </Pressable>
          </View>

          {isError && sections.every((s) => s.data.length === 0) ? (
            <View className="px-lg py-xl">
              <ErrorState
                title="Unable to load discover"
                description="Could not fetch catalogue feeds. Check your network connection."
                onRetry={handleRefresh}
              />
            </View>
          ) : null}

          {sections.map((section, sectionIndex) => (
            <View key={section.key} className="mt-xl">
              <SectionHeader
                title={section.title}
                onPress={() => router.push('/(tabs)/browse')}
                accessibilityLabel={`View all ${section.title}`}
              />
              {section.isPending && section.data.length === 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-lg px-lg"
                >
                  {[1, 2, 3, 4].map((i) => (
                    <SkeletonCoverCard key={i} className="w-[156px]" />
                  ))}
                </ScrollView>
              ) : (
                <ScrollRow>
                  {section.data.map((series) => (
                    <HomeSeriesCard
                      key={series.id}
                      series={series}
                      variant={sectionIndex === 0 ? 'featured' : 'poster'}
                      onPress={() => router.push(`/series/${series.slug}`)}
                    />
                  ))}
                </ScrollRow>
              )}
            </View>
          ))}

          <View className="mt-xl">
            <SectionHeader
              title="Random picks"
              right={
                <IconButton
                  icon={Shuffle}
                  accessibilityLabel="Shuffle random picks"
                  onPress={shuffleRandom}
                  size={18}
                />
              }
            />
            {isRandomPending && random.length === 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-lg px-lg"
              >
                {[1, 2, 3, 4].map((i) => (
                  <SkeletonCoverCard key={i} className="w-[140px]" />
                ))}
              </ScrollView>
            ) : (
              <ScrollRow>
                {random.map((series) => (
                  <HomeSeriesCard
                    key={series.id}
                    series={series}
                    variant="poster"
                    onPress={() => router.push(`/series/${series.slug}`)}
                  />
                ))}
              </ScrollRow>
            )}
          </View>
        </ScrollView>
    </Screen>
  );
}
