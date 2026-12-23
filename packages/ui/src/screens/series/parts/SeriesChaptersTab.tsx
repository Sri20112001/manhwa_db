import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ArrowUpDown, BookOpen, Check, ChevronRight, Download, iconTokens } from '@manhwa/ui/icons';

import { downloadId, downloadsSupported, useDownloadsStore } from '@manhwa/logic/downloads';
import { enqueueChapters } from '@manhwa/logic/downloads/queue';
import { useQueueNextChapters } from '@manhwa/logic/hooks/useQueueNextChapters';
import { useRootStore } from '@manhwa/logic/store';
import { useRouter } from 'expo-router';

import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { hapticSelection, hapticSuccess } from '@manhwa/shared/lib/haptics';
import type { Chapter, SeriesDetail } from '@manhwa/shared/types/models';
import { ChapterRow, type ChapterProgress } from '@manhwa/ui/components/domain/ChapterRow';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const RANGE_SIZE = 25;

interface SeriesChaptersTabProps {
  series: SeriesDetail;
  chapters: Chapter[];
  isPending: boolean;
  /** Last chapter marked read in the library, if tracked. */
  readUpTo: number | null;
  selectMode: boolean;
  onSelectModeChange: (selecting: boolean) => void;
}

export function SeriesChaptersTab({
  series,
  chapters,
  isPending,
  readUpTo,
  selectMode,
  onSelectModeChange,
}: SeriesChaptersTabProps) {
  const { openChapter, openChapterList } = useCrossAppNav();
  const colors = useThemeColors();
  const pushToast = useRootStore((state) => state.pushToast);
  const downloadedItems = useDownloadsStore((state) => state.items);
  const readingHistory = useRootStore((state) => state.readingHistory);
  const lastRead = useRootStore((state) => state.lastChapter[series.slug] ?? null);
  const queueNext = useQueueNextChapters(series.slug, series.title);
  const router = useRouter();
  const [queueingNext, setQueueingNext] = useState(false);

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [newestFirst, setNewestFirst] = useState(true);
  const [rangeIndex, setRangeIndex] = useState<number | null>(null);

  const sortedChapters = useMemo(() => {
    const copy = [...chapters];
    copy.sort((a, b) =>
      newestFirst ? b.chapterStart - a.chapterStart : a.chapterStart - b.chapterStart,
    );
    return copy;
  }, [chapters, newestFirst]);

  const ranges = useMemo(() => {
    if (sortedChapters.length <= 20) return [];
    const out: { index: number; label: string }[] = [];
    for (let i = 0; i < sortedChapters.length; i += RANGE_SIZE) {
      const slice = sortedChapters.slice(i, i + RANGE_SIZE);
      const first = slice[0]!.chapterStart;
      const last = slice[slice.length - 1]!.chapterStart;
      out.push({
        index: i / RANGE_SIZE,
        label: first === last ? `${first}` : `${first}–${last}`,
      });
    }
    return out;
  }, [sortedChapters]);

  const visibleChapters = useMemo(() => {
    if (rangeIndex === null || ranges.length === 0) return sortedChapters;
    const start = rangeIndex * RANGE_SIZE;
    return sortedChapters.slice(start, start + RANGE_SIZE);
  }, [rangeIndex, ranges.length, sortedChapters]);

  const historyByChapter = useMemo(
    () =>
      new Map(
        readingHistory.filter((h) => h.slug === series.slug).map((h) => [h.chapter, h] as const),
      ),
    [readingHistory, series.slug],
  );

  const progressFor = (chapter: Chapter): ChapterProgress | undefined => {
    const opened = historyByChapter.get(chapter.chapterStart);
    if (opened && !opened.finished) {
      return { kind: 'reading', page: opened.page + 1, pageCount: Math.max(1, opened.pageCount) };
    }
    if (opened?.finished || (readUpTo != null && chapter.chapterStart <= readUpTo)) {
      return { kind: 'read' };
    }
    return undefined;
  };

  if (chapters.length === 0 && !isPending) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No chapters yet"
      />
    );
  }

  const toggleSelect = (chapterId: number) => {
    hapticSelection();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) next.delete(chapterId);
      else next.add(chapterId);
      return next;
    });
  };

  const queueDownloads = (targets: Chapter[]) => {
    if (targets.length === 0) return;
    const pending = targets.filter((ch) => !downloadedItems[downloadId(series.slug, ch.chapterStart)]);
    if (pending.length === 0) {
      pushToast('Selected chapters are already downloaded', 'info');
      return;
    }
    const added = enqueueChapters(
      series.slug,
      series.title,
      pending.map((ch) => ch.chapterStart),
    );
    onSelectModeChange(false);
    setSelectedIds(new Set());
    hapticSuccess();
    pushToast(
      added === 0
        ? 'Those chapters are already in the download queue'
        : `Added ${added} ${added === 1 ? 'chapter' : 'chapters'} to the download queue`,
      'success',
    );
  };

  const handleQueueNext = async (count: number) => {
    if (queueingNext) return;
    setQueueingNext(true);
    try {
      const { found, added } = await queueNext(lastRead, count);
      hapticSuccess();
      pushToast(
        found === 0
          ? 'No more chapters after the one you read last'
          : added === 0
            ? 'Those chapters are already downloaded or queued'
            : `Queued ${added} ${added === 1 ? 'chapter' : 'chapters'} for offline reading`,
        added > 0 ? 'success' : 'info',
      );
    } catch {
      pushToast('Could not load the chapter list. Check your connection.', 'error');
    } finally {
      setQueueingNext(false);
    }
  };

  const selectedChapters = chapters.filter((ch) => selectedIds.has(ch.id));

  return (
    <View className="pt-sm">
      <View className="flex-row items-center justify-between px-lg">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sorted ${newestFirst ? 'newest' : 'oldest'} first. Change order`}
          hitSlop={4}
          onPress={() => {
            hapticSelection();
            setNewestFirst((v) => !v);
            setRangeIndex(null);
          }}
          className="h-11 flex-row items-center gap-xs active:opacity-70"
        >
          <ArrowUpDown size={iconTokens.size.inline} strokeWidth={iconTokens.stroke} color={colors.muted} />
          <Text className="text-callout text-muted">
            {newestFirst ? 'Newest first' : 'Oldest first'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View chapters and scenes list"
          hitSlop={4}
          onPress={() => openChapterList(series.slug)}
          className="h-11 flex-row items-center gap-0.5 active:opacity-70"
        >
          <Text className="text-callout text-muted">Chapters and scenes</Text>
          <ChevronRight size={iconTokens.size.inline} strokeWidth={iconTokens.stroke} color={colors.muted} />
        </Pressable>
      </View>

      {selectMode && downloadsSupported ? (
        <View className="gap-sm mb-md border-b border-border px-lg pb-lg pt-xs">
          <View className="flex-row items-center justify-between">
            <Text className="font-inter-medium text-callout text-foreground">
              {selectedIds.size === 0 ? 'Choose chapters to download' : `${selectedIds.size} selected`}
            </Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                hapticSelection();
                if (selectedIds.size === chapters.length) {
                  setSelectedIds(new Set());
                } else {
                  setSelectedIds(new Set(chapters.map((c) => c.id)));
                }
              }}
            >
              <Text className="font-inter-medium text-callout text-foreground">
                {selectedIds.size === chapters.length ? 'Clear all' : 'Select all'}
              </Text>
            </Pressable>
          </View>
          <View className="flex-row gap-sm">
            <Button
              label={
                selectedIds.size > 0
                  ? `Download ${selectedIds.size}`
                  : 'Download all'
              }
              icon={Download}
              size="sm"
              onPress={() => queueDownloads(selectedIds.size > 0 ? selectedChapters : chapters)}
              className="flex-1"
            />
            <Button
              label="Cancel"
              size="sm"
              variant="outline"
              onPress={() => {
                onSelectModeChange(false);
                setSelectedIds(new Set());
              }}
            />
          </View>
          <Text className="text-caption text-muted">
            {lastRead !== null
              ? `Or queue the chapters after chapter ${lastRead}, the last one you read:`
              : 'Or queue the first chapters:'}
          </Text>
          <View className="flex-row gap-sm">
            {[5, 10, 25].map((count) => (
              <Button
                key={count}
                label={`Next ${count}`}
                size="sm"
                variant="outline"
                loading={queueingNext}
                onPress={() => void handleQueueNext(count)}
                className="flex-1"
              />
            ))}
          </View>
          <Pressable accessibilityRole="link" onPress={() => router.push('/downloads')}>
            <Text className="font-inter-medium text-callout text-foreground">
              See the download queue
            </Text>
          </Pressable>
        </View>
      ) : null}

      {ranges.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-xs px-lg pb-sm"
        >
          <Chip
            label="All"
            active={rangeIndex === null}
            onPress={() => setRangeIndex(null)}
          />
          {ranges.map((r) => (
            <Chip
              key={r.index}
              label={r.label}
              active={rangeIndex === r.index}
              onPress={() => setRangeIndex(r.index)}
            />
          ))}
        </ScrollView>
      ) : null}

      <View>
        {visibleChapters.map((ch) => {
          const isSelected = selectedIds.has(ch.id);
          if (selectMode) {
            return (
              <Pressable
                key={ch.id}
                accessibilityRole="button"
                accessibilityLabel={`Select Chapter ${ch.chapterStart}`}
                onPress={() => toggleSelect(ch.id)}
                className="flex-row items-center gap-md px-lg py-md active:bg-elevated"
              >
                <View
                  className={`h-6 w-6 items-center justify-center rounded-full border ${
                    isSelected ? 'border-foreground bg-cta-bg' : 'border-muted'
                  }`}
                >
                  {isSelected ? <Check size={13} color={colors.ctaText} strokeWidth={2.5} /> : null}
                </View>
                <View className="flex-1">
                  <Text className="font-inter-semibold text-body text-foreground" numberOfLines={1}>
                    Chapter {ch.chapterStart}
                    {ch.description ? `, ${ch.description}` : ''}
                  </Text>
                </View>
              </Pressable>
            );
          }

          return (
            <ChapterRow
              key={ch.id}
              chapter={ch}
              pornhwaId={series.id}
              slug={series.slug}
              seriesTitle={series.title}
              coverImage={series.coverImage}
              progress={progressFor(ch)}
              onPress={() => openChapter(series.slug, ch.chapterStart)}
            />
          );
        })}
      </View>
    </View>
  );
}
