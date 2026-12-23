import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import { useDownloadsStore } from '@manhwa/logic/downloads/store';
import { useLibraryCounts } from '@manhwa/logic/hooks/useLibrary';
import { localIdFromHistorySlug } from '@manhwa/logic/localLibrary/series';
import { useLocalLibraryStore } from '@manhwa/logic/localLibrary/store';
import { useRootStore } from '@manhwa/logic/store';
import { TRACKING_STATUS_LABEL, TRACKING_STATUSES } from '@manhwa/shared/constants/status';
import { compactNumber, formatBytes } from '@manhwa/shared/lib/format';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { AnimatedNumber } from '@manhwa/ui/components/motion/AnimatedNumber';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Bookmark,
  BookOpen,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FolderOpen,
  Layers,
  Share2,
  Sparkles,
  TrendingUp,
  Trophy,
} from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SLIDE_COUNT = 5;

interface TopSeriesStat {
  key: string;
  slug: string;
  isLocal: boolean;
  title: string;
  coverImage: string | null;
  chaptersRead: number;
  pagesRead: number;
  lastReadAt: number;
}

function dayKeyFromMs(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function computeLongestStreak(dayTimestamps: Set<number>): number {
  if (dayTimestamps.size === 0) return 0;
  const sorted = Array.from(dayTimestamps).sort((a, b) => a - b);
  let best = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    // Allow 23h-25h diff for DST shifts
    const diffDays = Math.round((curr - prev) / DAY_MS);
    if (diffDays === 1) {
      current += 1;
      if (current > best) best = current;
    } else if (diffDays > 1) {
      current = 1;
    }
  }
  return best;
}

function deriveTimeSlot(hourCounts: number[]): { label: string; subtitle: string } {
  // 0: Night (0-5), 1: Morning (6-11), 2: Afternoon (12-17), 3: Evening (18-23)
  let bestIdx = 3;
  let bestVal = -1;
  for (let i = 0; i < hourCounts.length; i += 1) {
    if ((hourCounts[i] ?? 0) > bestVal) {
      bestVal = hourCounts[i] ?? 0;
      bestIdx = i;
    }
  }
  if (bestIdx === 0) return { label: 'Midnight Binger', subtitle: 'Most chapters read after midnight' };
  if (bestIdx === 1) return { label: 'Early Bird', subtitle: 'Most chapters read in the morning' };
  if (bestIdx === 2) return { label: 'Daytime Reader', subtitle: 'Most chapters read in the afternoon' };
  return { label: 'Night Owl', subtitle: 'Most chapters read in the evening' };
}

function derivePersona(params: {
  totalChapters: number;
  completionPct: number;
  uniqueSeriesCount: number;
  localReads: number;
  longestStreak: number;
  timeLabel: string;
}): { title: string; tagline: string } {
  const { totalChapters, completionPct, uniqueSeriesCount, localReads, longestStreak, timeLabel } =
    params;
  if (totalChapters === 0) {
    return { title: 'The Collector', tagline: 'Building your shelf before the first binge.' };
  }
  if (localReads > totalChapters * 0.6) {
    return {
      title: 'The Archivist',
      tagline: 'Keeping your own offline CBZ vault front and center.',
    };
  }
  if (completionPct >= 80 && totalChapters >= 5) {
    return {
      title: 'The Completionist',
      tagline: `You finish ${completionPct}% of every chapter you open.`,
    };
  }
  if (longestStreak >= 5) {
    return {
      title: 'The Devotee',
      tagline: `${longestStreak} straight days without missing a chapter.`,
    };
  }
  if (uniqueSeriesCount >= 10 && totalChapters / Math.max(1, uniqueSeriesCount) < 3) {
    return {
      title: 'The Explorer',
      tagline: `Sampling across ${uniqueSeriesCount} different series.`,
    };
  }
  return {
    title: `The ${timeLabel}`,
    tagline: 'Locked into your favorites, one scroll at a time.',
  };
}

export function ReadingAnalyticsScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { goBack } = useSafeBack('/(tabs)/profile');

  const readingHistory = useRootStore((state) => state.readingHistory);
  const bookmarks = useRootStore((state) => state.bookmarks);
  const favoriteChapterIds = useRootStore((state) => state.favoriteChapterIds);
  const downloadsMap = useDownloadsStore((state) => state.items);
  const localMap = useLocalLibraryStore((state) => state.items);
  const { counts, total: libraryTotal } = useLibraryCounts();

  const [now] = useState(() => Date.now());
  const [mode, setMode] = useState<'wrapped' | 'overview'>('wrapped');
  const [slideIndex, setSlideIndex] = useState(0);

  const stats = useMemo(() => {
    const todayMs = dayKeyFromMs(now);

    let totalPagesRead = 0;
    let finishedCount = 0;
    let todayCount = 0;
    let weekCount = 0;
    let monthCount = 0;
    let localReads = 0;
    let onlineReads = 0;

    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    const timeSlotCounts = [0, 0, 0, 0]; // night, morning, afternoon, evening
    const activeDays = new Set<number>();

    const dailyBuckets = Array.from({ length: 7 }, (_, idx) => {
      const dayStart = todayMs - (6 - idx) * DAY_MS;
      const d = new Date(dayStart);
      const label = d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2);
      return { dayStart, label, count: 0 };
    });

    const seriesMap = new Map<string, TopSeriesStat>();

    for (const entry of readingHistory) {
      const pages = entry.finished
        ? Math.max(0, entry.pageCount)
        : Math.min(Math.max(0, entry.pageCount), Math.max(1, entry.page + 1));
      totalPagesRead += pages;
      if (entry.finished) finishedCount += 1;

      if (entry.readAt >= todayMs) todayCount += 1;
      if (entry.readAt >= now - 7 * DAY_MS) weekCount += 1;
      if (entry.readAt >= now - 30 * DAY_MS) monthCount += 1;

      const d = new Date(entry.readAt);
      const dow = d.getDay();
      weekdayCounts[dow] = (weekdayCounts[dow] ?? 0) + 1;

      const hour = d.getHours();
      const slot = hour < 6 ? 0 : hour < 12 ? 1 : hour < 18 ? 2 : 3;
      timeSlotCounts[slot] = (timeSlotCounts[slot] ?? 0) + 1;

      activeDays.add(dayKeyFromMs(entry.readAt));

      const isLocal = localIdFromHistorySlug(entry.slug) !== null;
      if (isLocal) localReads += 1;
      else onlineReads += 1;

      for (const bucket of dailyBuckets) {
        if (entry.readAt >= bucket.dayStart && entry.readAt < bucket.dayStart + DAY_MS) {
          bucket.count += 1;
          break;
        }
      }

      const seriesKey = isLocal
        ? `local:${entry.seriesTitle.toLowerCase()}`
        : `online:${entry.slug}`;
      const existing = seriesMap.get(seriesKey);
      if (existing) {
        existing.chaptersRead += 1;
        existing.pagesRead += pages;
        if (entry.readAt > existing.lastReadAt) {
          existing.lastReadAt = entry.readAt;
          if (!existing.coverImage && entry.coverImage) {
            existing.coverImage = entry.coverImage;
          }
        }
      } else {
        seriesMap.set(seriesKey, {
          key: seriesKey,
          slug: entry.slug,
          isLocal,
          title: entry.seriesTitle,
          coverImage: entry.coverImage,
          chaptersRead: 1,
          pagesRead: pages,
          lastReadAt: entry.readAt,
        });
      }
    }

    const totalChapters = readingHistory.length;
    const completionPct =
      totalChapters > 0 ? Math.round((finishedCount / totalChapters) * 100) : 0;
    const maxBucket = Math.max(1, ...dailyBuckets.map((b) => b.count));

    const topSeries = Array.from(seriesMap.values())
      .sort((a, b) => b.chaptersRead - a.chaptersRead || b.pagesRead - a.pagesRead)
      .slice(0, 5);

    let peakWeekdayIdx = 0;
    let peakWeekdayCount = -1;
    for (let i = 0; i < weekdayCounts.length; i += 1) {
      if ((weekdayCounts[i] ?? 0) > peakWeekdayCount) {
        peakWeekdayCount = weekdayCounts[i] ?? 0;
        peakWeekdayIdx = i;
      }
    }
    const peakWeekday = WEEKDAY_NAMES[peakWeekdayIdx] ?? 'Sunday';
    const longestStreak = computeLongestStreak(activeDays);
    const timeSlot = deriveTimeSlot(timeSlotCounts);
    const persona = derivePersona({
      totalChapters,
      completionPct,
      uniqueSeriesCount: seriesMap.size,
      localReads,
      longestStreak,
      timeLabel: timeSlot.label,
    });

    const downloadedItems = Object.values(downloadsMap);
    const downloadBytes = downloadedItems.reduce((sum, item) => sum + (item.bytes || 0), 0);

    const localItems = Object.values(localMap);
    const localBytes = localItems.reduce((sum, item) => sum + (item.bytes || 0), 0);

    return {
      totalChapters,
      totalPagesRead,
      finishedCount,
      completionPct,
      uniqueSeriesCount: seriesMap.size,
      todayCount,
      weekCount,
      monthCount,
      localReads,
      onlineReads,
      dailyBuckets,
      maxBucket,
      topSeries,
      topOne: topSeries[0] ?? null,
      activeDaysCount: activeDays.size,
      longestStreak,
      peakWeekday,
      peakWeekdayCount: Math.max(0, peakWeekdayCount),
      timeSlot,
      persona,
      downloadedCount: downloadedItems.length,
      downloadBytes,
      localCount: localItems.length,
      localBytes,
    };
  }, [downloadsMap, localMap, now, readingHistory]);

  const hasAnyData =
    stats.totalChapters > 0 ||
    libraryTotal > 0 ||
    stats.downloadedCount > 0 ||
    stats.localCount > 0 ||
    bookmarks.length > 0;

  const handlePrevSlide = () => {
    hapticSelection();
    setSlideIndex((i) => Math.max(0, i - 1));
  };

  const handleNextSlide = () => {
    hapticSelection();
    setSlideIndex((i) => Math.min(SLIDE_COUNT - 1, i + 1));
  };

  const handleShareWrapped = async () => {
    const lines = [
      'InkShelf Wrapped',
      `Persona: ${stats.persona.title}`,
      `Chapters Read: ${stats.totalChapters} (${compactNumber(stats.totalPagesRead)} pages)`,
      stats.topOne ? `Top Series: ${stats.topOne.title} (${stats.topOne.chaptersRead} ch)` : null,
      `Longest Streak: ${stats.longestStreak} ${stats.longestStreak === 1 ? 'day' : 'days'}`,
      `Peak Reading Day: ${stats.peakWeekday} (${stats.timeSlot.label})`,
      `Completion Rate: ${stats.completionPct}%`,
    ].filter(Boolean);

    try {
      await Share.share({ message: lines.join('\n') });
    } catch {
      // User dismissed share sheet
    }
  };

  const openSeriesTarget = (series: TopSeriesStat) => {
    if (series.isLocal) {
      router.push('/(tabs)/local' as never);
    } else {
      router.push(`/series/${series.slug}` as never);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title={mode === 'wrapped' ? 'InkShelf Wrapped' : 'Reading Analytics'}
        right={
          hasAnyData ? (
            <View className="flex-row items-center gap-xs pr-xs">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={mode === 'wrapped' ? 'Switch to full overview' : 'Switch to Wrapped story'}
                onPress={() => {
                  hapticSelection();
                  setMode((m) => (m === 'wrapped' ? 'overview' : 'wrapped'));
                }}
                className="rounded border border-border bg-card px-sm py-1 active:opacity-80"
              >
                <Text className="font-inter-semibold text-micro text-foreground">
                  {mode === 'wrapped' ? 'Overview' : 'Wrapped'}
                </Text>
              </Pressable>
              <IconButton
                icon={Share2}
                accessibilityLabel="Share Wrapped summary"
                onPress={() => void handleShareWrapped()}
              />
            </View>
          ) : undefined
        }
      />

      {!hasAnyData ? (
        <View className="flex-1 items-center justify-center px-lg">
          <EmptyState
            icon={BarChart3}
            title="Your Wrapped isn't ready yet"
            description="Open an online chapter or local CBZ to unlock your reading persona, streak, top series, and page milestones."
          />
        </View>
      ) : mode === 'wrapped' ? (
        <View className="flex-1 justify-between px-lg pb-lg pt-md">
          <View className="flex-row gap-1.5">
            {Array.from({ length: SLIDE_COUNT }, (_, idx) => (
              <Pressable
                key={idx}
                accessibilityRole="button"
                accessibilityLabel={`Go to slide ${idx + 1}`}
                onPress={() => {
                  hapticSelection();
                  setSlideIndex(idx);
                }}
                className="flex-1 py-xs"
              >
                <View
                  className={
                    idx <= slideIndex
                      ? 'h-1 w-full rounded-full bg-primary'
                      : 'h-1 w-full rounded-full bg-border'
                  }
                />
              </Pressable>
            ))}
          </View>

          <View className="my-md flex-1 justify-center">
            {slideIndex === 0 ? (
              <View className="flex-1 justify-between rounded border border-border bg-card p-xl">
                <View>
                  <View className="flex-row items-center gap-xs">
                    <Sparkles size={14} color={colors.primary} />
                    <Text className="font-inter-semibold text-micro uppercase tracking-widest text-primary">
                      InkShelf Wrapped
                    </Text>
                  </View>
                  <Text className="mt-md font-inter-bold text-[34px] leading-[40px] text-foreground">
                    <AnimatedNumber value={stats.totalChapters} compact />{' '}
                    {stats.totalChapters === 1 ? 'chapter' : 'chapters'}.
                  </Text>
                  <Text className="mt-xs font-inter-semibold text-h2 text-muted">
                    {compactNumber(stats.totalPagesRead)} pages flipped across{' '}
                    {stats.uniqueSeriesCount} {stats.uniqueSeriesCount === 1 ? 'series' : 'series'}.
                  </Text>
                </View>

                <View className="gap-sm border-t border-border/60 pt-lg">
                  <View className="flex-row justify-between">
                    <Text className="font-inter text-caption text-muted">Active reading days</Text>
                    <Text className="font-inter-bold text-caption text-foreground">
                      {stats.activeDaysCount}
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="font-inter text-caption text-muted">Tracked in library</Text>
                    <Text className="font-inter-bold text-caption text-foreground">
                      {libraryTotal} series
                    </Text>
                  </View>
                  <View className="flex-row justify-between">
                    <Text className="font-inter text-caption text-muted">Saved bookmarks</Text>
                    <Text className="font-inter-bold text-caption text-foreground">
                      {bookmarks.length}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {slideIndex === 1 ? (
              <View className="flex-1 justify-between rounded border border-border bg-card p-xl">
                <View>
                  <View className="flex-row items-center gap-xs">
                    <Trophy size={14} color={colors.primary} />
                    <Text className="font-inter-semibold text-micro uppercase tracking-widest text-primary">
                      Your #1 Obsession
                    </Text>
                  </View>
                  {stats.topOne ? (
                    <>
                      <View className="mt-lg flex-row items-center gap-lg">
                        {stats.topOne.coverImage ? (
                          <Image
                            source={{ uri: stats.topOne.coverImage }}
                            style={{ width: 110, height: 160, borderRadius: 6 }}
                            contentFit="cover"
                            contentPosition="top"
                          />
                        ) : (
                          <View className="h-[160px] w-[110px] items-center justify-center rounded bg-border/40">
                            <BookOpen size={28} color={colors.muted} />
                          </View>
                        )}
                        <View className="min-w-0 flex-1 gap-xs">
                          <Text
                            className="font-inter-bold text-h2 text-foreground"
                            numberOfLines={3}
                          >
                            {stats.topOne.title}
                          </Text>
                          <Text className="font-inter-semibold text-body text-primary">
                            {stats.topOne.chaptersRead}{' '}
                            {stats.topOne.chaptersRead === 1 ? 'chapter' : 'chapters'} read
                          </Text>
                          <Text className="font-inter text-caption text-muted">
                            {compactNumber(stats.topOne.pagesRead)} pages ·{' '}
                            {stats.totalChapters > 0
                              ? Math.round((stats.topOne.chaptersRead / stats.totalChapters) * 100)
                              : 100}
                            % of your history
                          </Text>
                        </View>
                      </View>
                    </>
                  ) : (
                    <Text className="mt-lg font-inter text-body text-muted">
                      Read a chapter to crown your #1 series.
                    </Text>
                  )}
                </View>

                {stats.topSeries.length > 1 ? (
                  <View className="gap-xs border-t border-border/60 pt-md">
                    <Text className="text-[10px] font-inter-semibold uppercase tracking-wider text-muted">
                      Runners-Up
                    </Text>
                    {stats.topSeries.slice(1, 3).map((s, idx) => (
                      <Text
                        key={s.key}
                        className="font-inter-medium text-caption text-foreground"
                        numberOfLines={1}
                      >
                        #{idx + 2} {s.title} · {s.chaptersRead} ch
                      </Text>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}

            {slideIndex === 2 ? (
              <View className="flex-1 justify-between rounded border border-border bg-card p-xl">
                <View>
                  <View className="flex-row items-center gap-xs">
                    <Clock size={14} color={colors.primary} />
                    <Text className="font-inter-semibold text-micro uppercase tracking-widest text-primary">
                      Your Reading Rhythm
                    </Text>
                  </View>
                  <Text className="mt-md font-inter-bold text-h1 text-foreground">
                    {stats.timeSlot.label}
                  </Text>
                  <Text className="mt-xs font-inter text-body text-muted">
                    {stats.timeSlot.subtitle}
                  </Text>
                </View>

                <View className="gap-md">
                  <View className="flex-row gap-sm">
                    <View className="flex-1 rounded border border-border/70 bg-surface/60 p-md">
                      <Text className="text-[10px] font-inter-semibold uppercase tracking-wider text-muted">
                        Peak Day
                      </Text>
                      <Text className="mt-xs font-inter-bold text-h3 text-foreground">
                        {stats.peakWeekday}
                      </Text>
                      <Text className="font-inter text-micro text-muted">
                        {stats.peakWeekdayCount} chapters
                      </Text>
                    </View>
                    <View className="flex-1 rounded border border-border/70 bg-surface/60 p-md">
                      <Text className="text-[10px] font-inter-semibold uppercase tracking-wider text-muted">
                        Best Streak
                      </Text>
                      <Text className="mt-xs font-inter-bold text-h3 text-foreground">
                        {stats.longestStreak} {stats.longestStreak === 1 ? 'day' : 'days'}
                      </Text>
                      <Text className="font-inter text-micro text-muted">
                        {stats.weekCount} ch this week
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-end justify-between gap-xs pt-sm" style={{ height: 76 }}>
                    {stats.dailyBuckets.map((bucket) => {
                      const pct = Math.max(10, Math.round((bucket.count / stats.maxBucket) * 100));
                      return (
                        <View key={bucket.dayStart} className="flex-1 items-center gap-1">
                          <View className="w-full flex-1 justify-end px-1">
                            <View
                              className={
                                bucket.count > 0
                                  ? 'w-full rounded-t bg-primary'
                                  : 'w-full rounded-t bg-border/50'
                              }
                              style={{ height: `${pct}%` }}
                            />
                          </View>
                          <Text className="font-inter-medium text-[10px] text-muted">
                            {bucket.label}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </View>
            ) : null}

            {slideIndex === 3 ? (
              <View className="flex-1 justify-between rounded border border-border bg-card p-xl">
                <View>
                  <View className="flex-row items-center gap-xs">
                    <Award size={14} color={colors.primary} />
                    <Text className="font-inter-semibold text-micro uppercase tracking-widest text-primary">
                      Reader Persona
                    </Text>
                  </View>
                  <Text className="mt-md font-inter-bold text-[32px] leading-[38px] text-foreground">
                    {stats.persona.title}
                  </Text>
                  <Text className="mt-sm font-inter text-body text-muted">
                    {stats.persona.tagline}
                  </Text>
                </View>

                <View className="gap-md border-t border-border/60 pt-lg">
                  <View className="flex-row items-center justify-between">
                    <Text className="font-inter text-caption text-muted">Chapter completion</Text>
                    <Text className="font-inter-bold text-body text-foreground">
                      {stats.completionPct}% ({stats.finishedCount}/{stats.totalChapters})
                    </Text>
                  </View>
                  <View className="flex-row items-center justify-between">
                    <Text className="font-inter text-caption text-muted">Online vs Local</Text>
                    <Text className="font-inter-bold text-body text-foreground">
                      {stats.onlineReads} online · {stats.localReads} local
                    </Text>
                  </View>
                  <View className="flex-row items-center justify-between">
                    <Text className="font-inter text-caption text-muted">Offline vault</Text>
                    <Text className="font-inter-bold text-body text-foreground">
                      {formatBytes(stats.downloadBytes + stats.localBytes)}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {slideIndex === 4 ? (
              <View className="flex-1 justify-between rounded border border-border bg-card p-xl">
                <View>
                  <View className="flex-row items-center gap-xs">
                    <TrendingUp size={14} color={colors.primary} />
                    <Text className="font-inter-semibold text-micro uppercase tracking-widest text-primary">
                      Your Top 5 Lineup
                    </Text>
                  </View>

                  <View className="mt-md gap-sm">
                    {stats.topSeries.length > 0 ? (
                      stats.topSeries.map((series, index) => (
                        <Pressable
                          key={series.key}
                          accessibilityRole="button"
                          onPress={() => openSeriesTarget(series)}
                          className="flex-row items-center gap-md rounded border border-border/60 p-xs active:opacity-80"
                        >
                          <Text className="w-6 text-center font-inter-bold text-body text-primary">
                            0{index + 1}
                          </Text>
                          {series.coverImage ? (
                            <Image
                              source={{ uri: series.coverImage }}
                              style={{ width: 34, height: 48, borderRadius: 4 }}
                              contentFit="cover"
                              contentPosition="top"
                            />
                          ) : (
                            <View className="h-[48px] w-[34px] items-center justify-center rounded bg-border/40">
                              <BookOpen size={14} color={colors.muted} />
                            </View>
                          )}
                          <View className="min-w-0 flex-1">
                            <Text
                              className="font-inter-semibold text-caption text-foreground"
                              numberOfLines={1}
                            >
                              {series.title}
                            </Text>
                            <Text className="font-inter text-micro text-muted">
                              {series.chaptersRead} ch · {compactNumber(series.pagesRead)} pages
                            </Text>
                          </View>
                        </Pressable>
                      ))
                    ) : (
                      <Text className="mt-md font-inter text-body text-muted">
                        No series history recorded yet.
                      </Text>
                    )}
                  </View>
                </View>

                <View className="flex-row gap-sm pt-md">
                  <View className="flex-1">
                    <Button
                      label="Share Wrapped"
                      icon={Share2}
                      size="sm"
                      onPress={() => void handleShareWrapped()}
                      fullWidth
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Full Breakdown"
                      variant="outline"
                      size="sm"
                      onPress={() => setMode('overview')}
                      fullWidth
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>

          <View className="flex-row items-center justify-between gap-md">
            <Button
              label="Previous"
              icon={ChevronLeft}
              variant="outline"
              size="sm"
              disabled={slideIndex === 0}
              onPress={handlePrevSlide}
            />
            <Text className="font-inter-medium text-caption text-muted">
              {slideIndex + 1} / {SLIDE_COUNT}
            </Text>
            <Button
              label={slideIndex === SLIDE_COUNT - 1 ? 'Overview' : 'Next'}
              icon={ChevronRight}
              size="sm"
              onPress={() => {
                if (slideIndex === SLIDE_COUNT - 1) {
                  setMode('overview');
                } else {
                  handleNextSlide();
                }
              }}
            />
          </View>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 32, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-row flex-wrap gap-sm">
            <View className="min-w-[47%] flex-1 rounded border border-border bg-card p-md">
              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] font-inter-semibold uppercase tracking-wider text-muted">
                  Chapters Read
                </Text>
                <BookOpen size={14} color={colors.primary} />
              </View>
              <AnimatedNumber
                value={stats.totalChapters}
                compact
                className="mt-xs font-inter-bold text-h1 text-foreground"
              />
              <Text className="mt-0.5 font-inter text-micro text-muted">
                Across {stats.uniqueSeriesCount} series
              </Text>
            </View>

            <View className="min-w-[47%] flex-1 rounded border border-border bg-card p-md">
              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] font-inter-semibold uppercase tracking-wider text-muted">
                  Pages Viewed
                </Text>
                <Layers size={14} color={colors.primary} />
              </View>
              <AnimatedNumber
                value={stats.totalPagesRead}
                compact
                className="mt-xs font-inter-bold text-h1 text-foreground"
              />
              <Text className="mt-0.5 font-inter text-micro text-muted">
                Recorded in history
              </Text>
            </View>

            <View className="min-w-[47%] flex-1 rounded border border-border bg-card p-md">
              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] font-inter-semibold uppercase tracking-wider text-muted">
                  Completion
                </Text>
                <CheckCircle size={14} color={colors.primary} />
              </View>
              <AnimatedNumber
                value={stats.completionPct}
                suffix="%"
                className="mt-xs font-inter-bold text-h1 text-foreground"
              />
              <Text className="mt-0.5 font-inter text-micro text-muted">
                {stats.finishedCount} finished chapters
              </Text>
            </View>

            <View className="min-w-[47%] flex-1 rounded border border-border bg-card p-md">
              <View className="flex-row items-center justify-between">
                <Text className="text-[10px] font-inter-semibold uppercase tracking-wider text-muted">
                  Best Streak
                </Text>
                <TrendingUp size={14} color={colors.primary} />
              </View>
              <Text className="mt-xs font-inter-bold text-h1 text-foreground">
                {stats.longestStreak}d
              </Text>
              <Text className="mt-0.5 font-inter text-micro text-muted">
                {stats.todayCount} today · {stats.weekCount} in 7d
              </Text>
            </View>
          </View>

          <View className="rounded border border-border bg-card p-md">
            <View className="flex-row items-center justify-between">
              <Text className="font-inter-semibold text-body text-foreground">
                7-Day Activity
              </Text>
              <View className="flex-row items-center gap-1">
                <Clock size={12} color={colors.muted} />
                <Text className="font-inter text-micro text-muted">
                  Peak: {stats.peakWeekday}
                </Text>
              </View>
            </View>

            <View className="mt-md flex-row items-end justify-between gap-xs" style={{ height: 96 }}>
              {stats.dailyBuckets.map((bucket) => {
                const pct = Math.max(8, Math.round((bucket.count / stats.maxBucket) * 100));
                return (
                  <View key={bucket.dayStart} className="flex-1 items-center gap-1">
                    <Text className="font-inter text-[10px] text-muted">
                      {bucket.count > 0 ? bucket.count : ''}
                    </Text>
                    <View className="w-full flex-1 justify-end px-1">
                      <View
                        className={
                          bucket.count > 0
                            ? 'w-full rounded-t bg-primary'
                            : 'w-full rounded-t bg-border/50'
                        }
                        style={{ height: `${pct}%` }}
                      />
                    </View>
                    <Text className="font-inter-medium text-[10px] text-muted">
                      {bucket.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          <View className="rounded border border-border bg-card p-md">
            <Text className="font-inter-semibold text-body text-foreground">
              Library Breakdown
            </Text>
            <Text className="mt-0.5 font-inter text-micro text-muted">
              {libraryTotal} tracked series
            </Text>

            <View className="mt-md gap-sm">
              {TRACKING_STATUSES.map((status) => {
                const count = counts?.[status] ?? 0;
                const pct = libraryTotal > 0 ? Math.round((count / libraryTotal) * 100) : 0;
                return (
                  <View key={status} className="gap-1">
                    <View className="flex-row items-center justify-between">
                      <Text className="font-inter-medium text-caption text-foreground">
                        {TRACKING_STATUS_LABEL[status]}
                      </Text>
                      <Text className="font-inter text-caption text-muted">
                        {count} ({pct}%)
                      </Text>
                    </View>
                    <View className="h-1.5 overflow-hidden rounded-full bg-border/50">
                      <View className="h-full bg-primary" style={{ width: `${pct}%` }} />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <View className="rounded border border-border bg-card p-md">
            <Text className="font-inter-semibold text-body text-foreground">
              Offline & Saved Footprint
            </Text>
            <View className="mt-md gap-sm">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-sm">
                  <Download size={15} color={colors.muted} />
                  <Text className="font-inter text-caption text-foreground">
                    Downloaded Chapters
                  </Text>
                </View>
                <Text className="font-inter-medium text-caption text-muted">
                  {stats.downloadedCount} · {formatBytes(stats.downloadBytes)}
                </Text>
              </View>

              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-sm">
                  <FolderOpen size={15} color={colors.muted} />
                  <Text className="font-inter text-caption text-foreground">
                    Local Imports (CBZ / Folders)
                  </Text>
                </View>
                <Text className="font-inter-medium text-caption text-muted">
                  {stats.localCount} · {formatBytes(stats.localBytes)}
                </Text>
              </View>

              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-sm">
                  <Bookmark size={15} color={colors.muted} />
                  <Text className="font-inter text-caption text-foreground">
                    Bookmarks & Favorite Chapters
                  </Text>
                </View>
                <Text className="font-inter-medium text-caption text-muted">
                  {bookmarks.length} saved · {favoriteChapterIds.length} favs
                </Text>
              </View>
            </View>
          </View>

          {stats.topSeries.length > 0 ? (
            <View className="rounded border border-border bg-card p-md">
              <Text className="font-inter-semibold text-body text-foreground">
                Most Read Series
              </Text>
              <View className="mt-md gap-sm">
                {stats.topSeries.map((series, index) => (
                  <Pressable
                    key={series.key}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${series.title}`}
                    onPress={() => openSeriesTarget(series)}
                    className="flex-row items-center gap-md rounded border border-border/60 p-xs active:opacity-80"
                  >
                    <Text className="w-5 text-center font-inter-bold text-caption text-muted">
                      {index + 1}
                    </Text>
                    {series.coverImage ? (
                      <Image
                        source={{ uri: series.coverImage }}
                        style={{ width: 38, height: 54, borderRadius: 4 }}
                        contentFit="cover"
                        contentPosition="top"
                      />
                    ) : (
                      <View className="h-[54px] w-[38px] items-center justify-center rounded bg-border/40">
                        <BookOpen size={14} color={colors.muted} />
                      </View>
                    )}
                    <View className="min-w-0 flex-1">
                      <Text
                        className="font-inter-semibold text-caption text-foreground"
                        numberOfLines={1}
                      >
                        {series.title}
                      </Text>
                      <Text className="font-inter text-micro text-muted">
                        {series.chaptersRead} ch · {compactNumber(series.pagesRead)} pages
                        {series.isLocal ? ' · Local' : ''}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}
