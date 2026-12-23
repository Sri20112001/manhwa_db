import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { ArrowLeft, RefreshCcw, Star, Trophy } from '@manhwa/ui/icons';

import { useRankings } from '@manhwa/logic/hooks/useRankings';
import { formatRating } from '@manhwa/shared/lib/format';
import type {
  RankingCharacterEntry,
  RankingPeriod,
  RankingSeriesEntry,
  RankingTab,
} from '@manhwa/shared/types/models';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { RankChip } from '@manhwa/ui/components/domain/RankChip';
import { StatusChip } from '@manhwa/ui/components/domain/StatusChip';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { ScrollRow } from '@manhwa/ui/components/layout/ScrollRow';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const MAIN_TABS: { id: RankingTab; label: string }[] = [
  { id: 'pornhwa', label: 'Pornhwa DB' },
  { id: 'characters', label: 'Characters' },
  { id: 'toptoon', label: 'Toptoon' },
  { id: 'lezhin', label: 'Lezhin' },
];

const PERIOD_TABS: Record<RankingTab, { id: RankingPeriod; label: string }[]> = {
  pornhwa: [],
  characters: [],
  toptoon: [
    { id: 'weekly', label: 'Weekly' },
    { id: 'monthly', label: 'Monthly' },
    { id: 'yearly', label: 'Yearly' },
  ],
  lezhin: [{ id: 'realtime', label: 'Realtime' }],
};

function defaultPeriod(tab: RankingTab): RankingPeriod | undefined {
  if (tab === 'toptoon') return 'weekly';
  if (tab === 'lezhin') return 'realtime';
  return undefined;
}

function RatingBadge({
  averageRating,
  totalRatings,
}: {
  averageRating: number | null;
  totalRatings: number | null;
}) {
  const colors = useThemeColors();
  if (averageRating == null && totalRatings == null) return null;
  return (
    <View className="items-end gap-xs">
      {averageRating != null ? (
        <View className="flex-row items-center gap-1">
          <Star size={12} color={colors.warning} fill={colors.warning} />
          <Text className="font-inter-bold text-caption text-foreground">
            {formatRating(averageRating)}
          </Text>
        </View>
      ) : null}
      {totalRatings != null ? (
        <Text className="text-micro text-muted">{totalRatings} ratings</Text>
      ) : null}
    </View>
  );
}

function SeriesRankingRow({
  entry,
  onPress,
}: {
  entry: RankingSeriesEntry;
  onPress: () => void;
}) {
  const tags = entry.series.genreTags ?? [];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Rank ${entry.rank}: ${entry.series.title}`}
      onPress={onPress}
      className="flex-row items-center gap-md border-b border-border px-lg py-md active:bg-elevated"
    >
      <RankChip rank={entry.rank} />
      <CoverThumb uri={entry.series.coverImage} width={52} height={78} />
      <View className="flex-1 gap-xs">
        <Text className="font-inter-semibold text-h3 text-foreground" numberOfLines={2}>
          {entry.series.title}
        </Text>
        <View className="flex-row flex-wrap items-center gap-xs">
          {entry.series.status ? <StatusChip status={entry.series.status} /> : null}
          {tags.slice(0, 2).map((tag) => (
            <View key={tag} className="rounded-full bg-elevated px-2 py-0.5">
              <Text className="text-micro text-muted" numberOfLines={1}>
                {tag}
              </Text>
            </View>
          ))}
        </View>
      </View>
      <RatingBadge
        averageRating={entry.averageRating}
        totalRatings={entry.totalRatings}
      />
    </Pressable>
  );
}

function CharacterRankingRow({
  entry,
  onPress,
}: {
  entry: RankingCharacterEntry;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Rank ${entry.rank}: ${entry.name}`}
      onPress={onPress}
      className="flex-row items-center gap-md border-b border-border px-lg py-md active:bg-elevated"
    >
      <RankChip rank={entry.rank} />
      <CoverThumb uri={entry.image} width={52} height={70} />
      <View className="flex-1 gap-xs">
        <Text className="font-inter-semibold text-h3 text-foreground" numberOfLines={1}>
          {entry.name}
        </Text>
        {entry.seriesTitle ? (
          <Text className="text-caption text-muted" numberOfLines={1}>
            {entry.seriesTitle}
          </Text>
        ) : null}
        {entry.role ? (
          <View className="self-start rounded-full bg-primary-soft px-2 py-0.5">
            <Text className="text-micro font-inter-semibold text-primary">{entry.role}</Text>
          </View>
        ) : null}
      </View>
      <RatingBadge
        averageRating={entry.averageRating}
        totalRatings={entry.totalRatings}
      />
    </Pressable>
  );
}

export function RankingsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<RankingTab>('pornhwa');
  const [period, setPeriod] = useState<RankingPeriod | undefined>(undefined);

  const { data, isPending, isError, error, refetch, isRefetching } = useRankings(tab, period);

  const periods = PERIOD_TABS[tab];
  const handleSelectTab = (next: RankingTab) => {
    if (next === tab) return;
    setTab(next);
    setPeriod(defaultPeriod(next));
  };

  const header = (
    <View className="gap-sm px-lg pb-md pt-lg">
      <Text className="font-inter-bold text-h2 text-foreground">
        {data?.title ?? MAIN_TABS.find((item) => item.id === tab)?.label}
      </Text>
      {data?.description ? (
        <Text className="text-caption leading-5 text-muted">{data.description}</Text>
      ) : null}
    </View>
  );

  const loading = isPending && !data;
  const failed = isError && !data;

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
        title="Rankings"
        right={
          <IconButton
            icon={RefreshCcw}
            accessibilityLabel="Refresh rankings"
            onPress={refetch}
            loading={isRefetching}
          />
        }
      />

      <View className="border-b border-border py-xs">
        <ScrollRow className="px-lg">
          {MAIN_TABS.map((item) => (
            <Chip
              key={item.id}
              label={item.label}
              active={tab === item.id}
              onPress={() => handleSelectTab(item.id)}
            />
          ))}
        </ScrollRow>
      </View>

      {periods.length > 1 ? (
        <View className="border-b border-border py-xs">
          <ScrollRow className="px-lg">
            {periods.map((item) => (
              <Chip
                key={item.id}
                label={item.label}
                active={period === item.id}
                onPress={() => setPeriod(item.id)}
              />
            ))}
          </ScrollRow>
        </View>
      ) : null}

      {loading ? (
        <View className="gap-md p-lg">
          {[1, 2, 3, 4, 5].map((key) => (
            <SkeletonSeriesRow key={key} />
          ))}
        </View>
      ) : failed ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={error}
            title="Could not load rankings"
            description="Rankings could not be fetched. Check your connection and try again."
            onRetry={refetch}
          />
        </View>
      ) : tab === 'characters' ? (
        <FlashList
          data={data?.characters ?? []}
          keyExtractor={(item) => `${item.rank}-${item.id}`}
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <CharacterRankingRow
              entry={item}
              onPress={() => router.push(`/character/${item.id}`)}
            />
          )}
          ListEmptyComponent={
            <View className="py-2xl">
              <EmptyState
                icon={Trophy}
                title="No ranked characters yet"
                description="Character rankings will appear here once readers rate them."
              />
            </View>
          }
          onRefresh={refetch}
          refreshing={isRefetching}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 32 }}
        />
      ) : (
        <FlashList
          data={data?.series ?? []}
          keyExtractor={(item) => `${item.rank}-${item.series.id}`}
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <SeriesRankingRow
              entry={item}
              onPress={() => router.push(`/series/${item.series.slug}`)}
            />
          )}
          ListEmptyComponent={
            <View className="py-2xl">
              <EmptyState
                icon={Trophy}
                title="No rankings available"
                description="Rankings for this chart will appear here once they are published."
              />
            </View>
          }
          onRefresh={refetch}
          refreshing={isRefetching}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 32 }}
        />
      )}
    </Screen>
  );
}
