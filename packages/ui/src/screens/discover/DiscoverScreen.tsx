import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  BarChart3,
  Bell,
  BookOpen,
  ChevronRight,
  Dices,
  Image,
  Layers,
  Search,
  Shuffle,
  Sparkles,
  Star,
  Users,
} from '@manhwa/ui/icons';

import { useBrowseCharacters } from '@manhwa/logic/hooks/useBrowseCharacters';
import { useDiscover } from '@manhwa/logic/hooks/useDiscover';
import { useRandomSeries } from '@manhwa/logic/hooks/useRandomSeries';
import { latestPerSeries } from '@manhwa/logic/reading/history';
import { useRootStore } from '@manhwa/logic/store';
import { waifuIndex } from '@manhwa/logic/waifudb';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { LogoMark } from '@manhwa/ui/components/brand/LogoMark';
import { CharacterGrid } from '@manhwa/ui/components/cover/CharacterGrid';
import { CoverCard } from '@manhwa/ui/components/cover/CoverCard';
import { ContinueReadingCard } from '@manhwa/ui/components/domain/ContinueReadingCard';
import { StatTile } from '@manhwa/ui/components/domain/StatTile';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonCoverCard } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { ScrollRow } from '@manhwa/ui/components/layout/ScrollRow';
import { SectionHeader } from '@manhwa/ui/components/layout/SectionHeader';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Segmented } from '@manhwa/ui/components/primitives/Segmented';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { Users as EmptyUsers } from '@manhwa/ui/icons';

const GENRES = ['All', 'Action', 'Harem', 'Romance', 'Fantasy', 'Drama', 'College'];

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
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [refreshing, setRefreshing] = useState(false);
  const [segment, setSegment] = useState<'series' | 'characters'>('series');

  const {
    items: characters,
    isPending: isCharactersPending,
    isError: isCharactersError,
    refetch: refetchCharacters,
    fetchNextPage: fetchNextCharactersPage,
    hasNextPage: hasNextCharactersPage,
    isFetchingNextPage: isFetchingNextCharactersPage,
    isRefetching: isRefetchingCharacters,
  } = useBrowseCharacters(segment === 'characters');

  const handleRefresh = async () => {
    setRefreshing(true);
    refetch();
    shuffleRandom();
    setRefreshing(false);
  };

  const handleGenrePress = (genre: string) => {
    setSelectedGenre(genre);
    if (genre !== 'All') {
      router.push({
        pathname: '/(tabs)/browse',
        params: { genre },
      });
    }
  };

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<LogoMark size={28} />}
        right={
          <>
            <IconButton
              icon={Image}
              accessibilityLabel="Gallery"
              onPress={() => openGallery()}
              size={20}
            />
            <IconButton
              icon={Dices}
              accessibilityLabel="Surprise Me (Pick a random manhwa)"
              onPress={() => surpriseMe()}
              loading={isPickingRandom}
              size={20}
            />
            <IconButton
              icon={Search}
              accessibilityLabel="Search"
              onPress={() => router.push('/(tabs)/search')}
            />
            <IconButton
              icon={Bell}
              accessibilityLabel="Notifications"
              onPress={() => router.push('/notifications')}
            />
          </>
        }
      />

      <View className="border-b border-border px-lg py-sm">
        <Segmented
          options={[
            { label: 'Series', value: 'series' },
            { label: 'Characters', value: 'characters' },
          ]}
          value={segment}
          onChange={setSegment}
        />
      </View>

      {segment === 'characters' ? (
        isCharactersError && characters.length === 0 ? (
          <View className="flex-1 items-center justify-center p-xl">
            <ErrorState
              title="Could not load characters"
              description="Failed to retrieve character profiles."
              onRetry={refetchCharacters}
            />
          </View>
        ) : (
          <CharacterGrid
            items={characters}
            onPressItem={(c) => router.push(`/character/${c.id}`)}
            onEndReached={() => {
              if (hasNextCharactersPage && !isFetchingNextCharactersPage) {
                fetchNextCharactersPage();
              }
            }}
            showSkeletons={isCharactersPending || isFetchingNextCharactersPage}
            refreshing={isRefetchingCharacters}
            onRefresh={refetchCharacters}
            ListEmptyComponent={
              !isCharactersPending ? (
                <View className="py-2xl">
                  <EmptyState
                    icon={EmptyUsers}
                    title="No characters found"
                    description="Character profiles will appear here once they are documented."
                  />
                </View>
              ) : null
            }
          />
        )
      ) : (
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
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-sm px-lg pt-md"
          >
            {GENRES.map((genre) => (
              <Chip
                key={genre}
                label={genre}
                active={selectedGenre === genre}
                onPress={() => handleGenrePress(genre)}
              />
            ))}
          </ScrollView>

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

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Browse WaifuDB character art"
            onPress={() => router.push('/waifus')}
            className="mx-lg mt-xl flex-row items-center gap-md rounded-lg border border-border bg-card p-lg active:bg-elevated"
          >
            <View className="h-12 w-12 items-center justify-center rounded-md bg-primary/15">
              <Sparkles size={22} color={colors.primary} />
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="font-inter-bold text-h3 text-foreground">WaifuDB</Text>
              <Text className="text-caption text-muted">
                {waifuIndex.characterCount.toLocaleString()} characters ·{' '}
                {waifuIndex.imageCount.toLocaleString()} curated images
              </Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>

          <View className="mx-lg mt-md flex-row gap-md">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open reading home"
              onPress={() => router.push('/reader')}
              className="flex-1 flex-row items-center gap-sm rounded-lg border border-border bg-card p-md active:bg-elevated"
            >
              <View className="h-10 w-10 items-center justify-center rounded-md bg-primary/15">
                <BookOpen size={19} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="font-inter-semibold text-callout text-foreground">Reading</Text>
                <Text className="text-micro text-muted" numberOfLines={1}>
                  Continue + downloads
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open series gallery"
              onPress={() => openGallery()}
              className="flex-1 flex-row items-center gap-sm rounded-lg border border-border bg-card p-md active:bg-elevated"
            >
              <View className="h-10 w-10 items-center justify-center rounded-md bg-primary/15">
                <Image size={19} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="font-inter-semibold text-callout text-foreground">Gallery</Text>
                <Text className="text-micro text-muted" numberOfLines={1}>
                  Series panels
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

          {sections.map((section) => (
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
                    <SkeletonCoverCard key={i} className="w-[140px]" />
                  ))}
                </ScrollView>
              ) : (
                <ScrollRow>
                  {section.data.map((series) => (
                    <CoverCard
                      key={series.id}
                      series={series}
                      width={140}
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
                  <CoverCard
                    key={series.id}
                    series={series}
                    width={140}
                    onPress={() => router.push(`/series/${series.slug}`)}
                  />
                ))}
              </ScrollRow>
            )}
          </View>

          {/* Database Statistics */}
          <View className="mt-xl">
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
        </ScrollView>
      )}
    </Screen>
  );
}
