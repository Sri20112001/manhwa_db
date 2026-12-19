import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Dices,
  FolderOpen,
  Image,
  Layers,
  ListOrdered,
  MessageSquare,
  Play,
  Shuffle,
  Trophy,
  Users,
} from '@manhwa/ui/icons';

import { useVisibleReadingHistory } from '@manhwa/logic/hooks/useVisibleReadingHistory';
import { useDiscover } from '@manhwa/logic/hooks/useDiscover';
import { useLibrary, useLibraryCounts } from '@manhwa/logic/hooks/useLibrary';
import { useRandomSeries } from '@manhwa/logic/hooks/useRandomSeries';
import { latestPerSeries } from '@manhwa/logic/reading/history';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { compactNumber } from '@manhwa/shared/lib/format';
import { LogoLockup } from '@manhwa/ui/components/brand/LogoLockup';
import { HomeSeriesCard } from '@manhwa/ui/components/cover/HomeSeriesCard';
import { ContinueReadingCard } from '@manhwa/ui/components/domain/ContinueReadingCard';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonCoverCard, SkeletonFeaturedCard } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { ScrollRow } from '@manhwa/ui/components/layout/ScrollRow';
import { SectionHeader } from '@manhwa/ui/components/layout/SectionHeader';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export function DiscoverScreen() {
  const router = useRouter();
  const { openGallery } = useCrossAppNav();
  const readingHistory = useVisibleReadingHistory();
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
  const { entries: libraryEntries, refetch: refetchLibrary } = useLibrary('reading', 'updated');
  const { total: libraryTotal } = useLibraryCounts();
  const recentlyAdded = useMemo(() => libraryEntries.slice(0, 12), [libraryEntries]);
  const latestContinue = continueReading[0] ?? null;
  const latestAdded = recentlyAdded[0] ?? null;
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    refetch();
    refetchLibrary();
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
          <View className="mx-lg flex-row items-center rounded border border-border bg-card py-md">
            <View className="flex-1 items-center gap-0.5 px-xs">
              <Text className="font-inter-bold text-h3 text-foreground">
                {stats?.totalPornhwa != null
                  ? compactNumber(stats.totalPornhwa)
                  : isStatsPending
                    ? '...'
                    : '0'}
              </Text>
              <Text className="text-micro text-muted">Series</Text>
            </View>
            <View className="h-6 w-px bg-border" />
            <View className="flex-1 items-center gap-0.5 px-xs">
              <Text className="font-inter-bold text-h3 text-foreground">
                {stats?.totalCharacters != null
                  ? compactNumber(stats.totalCharacters)
                  : isStatsPending
                    ? '...'
                    : '0'}
              </Text>
              <Text className="text-micro text-muted">Characters</Text>
            </View>
            <View className="h-6 w-px bg-border" />
            <View className="flex-1 items-center gap-0.5 px-xs">
              <Text className="font-inter-bold text-h3 text-foreground">
                {stats?.totalChapters != null
                  ? compactNumber(stats.totalChapters)
                  : isStatsPending
                    ? '...'
                    : '0'}
              </Text>
              <Text className="text-micro text-muted">Chapters</Text>
            </View>
            <View className="h-6 w-px bg-border" />
            <View className="flex-1 items-center gap-0.5 px-xs">
              <Text className="font-inter-bold text-h3 text-foreground">
                {stats?.totalRatings != null
                  ? compactNumber(stats.totalRatings)
                  : isStatsPending
                    ? '...'
                    : '0'}
              </Text>
              <Text className="text-micro text-muted">Ratings</Text>
            </View>
          </View>
        </View>
        {/* Dashboard Quick Tiles: Continue Reading & Recently Added */}
        <View className="mx-lg mt-lg flex-row gap-sm">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue reading"
            onPress={() => {
              if (latestContinue) {
                router.push(`/read/${encodeURIComponent(latestContinue.slug)}/${latestContinue.chapter}`);
              } else {
                router.push('/history');
              }
            }}
            className="flex-1 flex-row items-center gap-sm rounded-2xl border border-border bg-card p-md active:bg-elevated"
          >
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
              <Play size={16} color={colors.primary} fill={colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="font-inter-semibold text-caption text-foreground">
                Continue Reading
              </Text>
              <Text numberOfLines={1} className="text-micro text-muted">
                {latestContinue
                  ? `${latestContinue.seriesTitle} · Ch. ${latestContinue.chapter}`
                  : 'No recent chapters'}
              </Text>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Recently added series"
            onPress={() => router.push('/(tabs)/library')}
            className="flex-1 flex-row items-center gap-sm rounded-2xl border border-border bg-card p-md active:bg-elevated"
          >
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
              <Bookmark size={16} color={colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="font-inter-semibold text-caption text-foreground">
                Recently Added
              </Text>
              <Text numberOfLines={1} className="text-micro text-muted">
                {latestAdded
                  ? latestAdded.series.title
                  : `${libraryTotal} in library`}
              </Text>
            </View>
          </Pressable>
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

          {recentlyAdded.length > 0 ? (
            <View className="mt-xl">
              <SectionHeader
                title="Recently added"
                onPress={() => router.push('/(tabs)/library')}
                accessibilityLabel="View your library"
              />
              <ScrollRow>
                {recentlyAdded.map((item) => (
                  <HomeSeriesCard
                    key={item.id}
                    series={item.series}
                    variant="poster"
                    onPress={() => router.push(`/series/${item.series.slug}`)}
                  />
                ))}
              </ScrollRow>
            </View>
          ) : null}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-sm px-lg pt-lg"
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open reading home"
              onPress={() => router.push('/reader')}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-sm active:bg-elevated"
            >
              <BookOpen size={15} color={colors.primary} />
              <Text className="font-inter-semibold text-caption text-foreground">Reading</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open local CBZ library"
              onPress={() => router.push('/local')}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-sm active:bg-elevated"
            >
              <FolderOpen size={15} color={colors.primary} />
              <Text className="font-inter-semibold text-caption text-foreground">Local CBZ</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open series gallery"
              onPress={() => openGallery()}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-sm active:bg-elevated"
            >
              <Image size={15} color={colors.primary} />
              <Text className="font-inter-semibold text-caption text-foreground">Gallery</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open rankings"
              onPress={() => router.push('/rankings')}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-sm active:bg-elevated"
            >
              <Trophy size={15} color={colors.primary} />
              <Text className="font-inter-semibold text-caption text-foreground">Rankings</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open community tier lists"
              onPress={() => router.push('/tier-lists')}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-sm active:bg-elevated"
            >
              <ListOrdered size={15} color={colors.primary} />
              <Text className="font-inter-semibold text-caption text-foreground">Tier Lists</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open community reviews"
              onPress={() => router.push('/reviews')}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-sm active:bg-elevated"
            >
              <MessageSquare size={15} color={colors.primary} />
              <Text className="font-inter-semibold text-caption text-foreground">Reviews</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search chapters by tag"
              onPress={() => router.push('/chapters')}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-sm active:bg-elevated"
            >
              <Layers size={15} color={colors.primary} />
              <Text className="font-inter-semibold text-caption text-foreground">Chapters</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Browse authors and artists"
              onPress={() => router.push('/creators')}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-sm active:bg-elevated"
            >
              <Users size={15} color={colors.primary} />
              <Text className="font-inter-semibold text-caption text-foreground">Creators</Text>
            </Pressable>
          </ScrollView>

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
                onPress={() => router.push(`/discover/${section.key}`)}
                accessibilityLabel={`View all ${section.title}`}
              />
              {section.isPending && section.data.length === 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="gap-lg px-lg"
                >
                  {[1, 2, 3, 4].map((i) =>
                    sectionIndex === 0 ? (
                      <SkeletonFeaturedCard key={i} />
                    ) : (
                      <SkeletonCoverCard key={i} className="w-[156px]" />
                    ),
                  )}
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
