import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BookOpen, Check, ChevronRight, Download, Layers, X } from '@manhwa/ui/icons';

import { downloadId, downloadsSupported, useDownloadsStore } from '@manhwa/logic/downloads';
import { enqueueChapters } from '@manhwa/logic/downloads/queue';
import { useQueueNextChapters } from '@manhwa/logic/hooks/useQueueNextChapters';
import { useRootStore } from '@manhwa/logic/store';
import { useRouter } from 'expo-router';

import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { hapticSelection, hapticSuccess } from '@manhwa/shared/lib/haptics';
import type { Chapter, SeriesDetail } from '@manhwa/shared/types/models';
import { ChapterRow } from '@manhwa/ui/components/domain/ChapterRow';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface SeriesChaptersTabProps {
  series: SeriesDetail;
  chapters: Chapter[];
  isPending: boolean;
}

export function SeriesChaptersTab({ series, chapters, isPending }: SeriesChaptersTabProps) {
  const { openChapter, openChapterList } = useCrossAppNav();
  const colors = useThemeColors();
  const pushToast = useRootStore((state) => state.pushToast);
  const downloadedItems = useDownloadsStore((state) => state.items);
  const lastRead = useRootStore((state) => state.lastChapter[series.slug] ?? null);
  const queueNext = useQueueNextChapters(series.slug, series.title);
  const router = useRouter();
  const [queueingNext, setQueueingNext] = useState(false);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  if (chapters.length === 0 && !isPending) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No chapters"
        description="No chapters found for this series."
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
    setSelectMode(false);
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
    <View className="gap-md">
      {/* Editorial Section Toolbar */}
      <View className="flex-row items-center justify-between px-xs">
        <View className="flex-row items-center gap-sm">
          <View className="flex-row items-center gap-1.5">
            <Layers size={14} color={colors.muted} />
            <Text className="font-inter-semibold text-caption text-muted">
              Chapters
            </Text>
          </View>
          <View className="rounded-full border border-border bg-elevated px-2.5 py-0.5">
            <Text
              style={{ fontVariant: ['tabular-nums'] }}
              className="font-inter-semibold text-[11px] text-foreground"
            >
              {chapters.length}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-xs">
          {downloadsSupported ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={selectMode ? 'Cancel selection' : 'Select chapters to download'}
              onPress={() => {
                hapticSelection();
                setSelectMode((prev) => !prev);
                setSelectedIds(new Set());
              }}
              className={`flex-row items-center gap-1 rounded-full border px-3 py-1.5 active:opacity-80 ${
                selectMode ? 'border-primary bg-primary-soft' : 'border-border bg-card'
              }`}
            >
              {selectMode ? <X size={13} color={colors.primary} /> : <Download size={13} color={colors.primary} />}
              <Text className="font-inter-semibold text-caption text-foreground">
                {selectMode ? 'Cancel' : 'Download'}
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View chapters and scenes list"
            onPress={() => openChapterList(series.slug)}
            className="flex-row items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 active:scale-[0.98] active:bg-elevated"
          >
            <Text className="font-inter-semibold text-caption text-foreground">
              All &amp; Scenes
            </Text>
            <ChevronRight size={13} color={colors.primary} />
          </Pressable>
        </View>
      </View>

      {selectMode && downloadsSupported ? (
        <View className="gap-sm rounded-2xl border border-border bg-card p-md">
          <View className="flex-row items-center justify-between">
            <Text className="font-inter-semibold text-caption text-foreground">
              {`${selectedIds.size} selected`}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                hapticSelection();
                if (selectedIds.size === chapters.length) {
                  setSelectedIds(new Set());
                } else {
                  setSelectedIds(new Set(chapters.map((c) => c.id)));
                }
              }}
            >
              <Text className="font-inter-semibold text-caption text-primary">
                {selectedIds.size === chapters.length ? 'Clear all' : 'Select all'}
              </Text>
            </Pressable>
          </View>
          <View className="flex-row gap-sm">
            <Button
              label={
                selectedIds.size > 0
                  ? `Download (${selectedIds.size})`
                  : 'Download All'
              }
              icon={Download}
              size="sm"
              onPress={() => queueDownloads(selectedIds.size > 0 ? selectedChapters : chapters)}
              className="flex-1"
            />
          </View>
          <Text className="text-caption text-muted">
            {lastRead !== null
              ? `Or queue the chapters after Ch. ${lastRead}, the last one you read:`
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
            <Text className="font-inter-semibold text-caption text-primary">
              See the download queue
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Grouped Hairline Container for Rows */}
      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        {chapters.map((ch, idx) => {
          const isSelected = selectedIds.has(ch.id);
          if (selectMode) {
            return (
              <Pressable
                key={ch.id}
                accessibilityRole="button"
                accessibilityLabel={`Select Chapter ${ch.chapterStart}`}
                onPress={() => toggleSelect(ch.id)}
                className={`flex-row items-center gap-md px-lg py-md active:bg-elevated/60 ${
                  idx === chapters.length - 1 ? '' : 'border-b border-border/60'
                }`}
              >
                <View
                  className={`h-6 w-6 items-center justify-center rounded-full border ${
                    isSelected ? 'border-primary bg-primary' : 'border-border bg-elevated'
                  }`}
                >
                  {isSelected ? <Check size={13} color={colors.onPrimary} strokeWidth={2.5} /> : null}
                </View>
                <View className="flex-1">
                  <Text className="font-inter-semibold text-body text-foreground" numberOfLines={1}>
                    Chapter {ch.chapterStart}
                    {ch.description ? ` · ${ch.description}` : ''}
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
              isLast={idx === chapters.length - 1}
              onPress={() => openChapter(series.slug, ch.chapterStart)}
            />
          );
        })}
      </View>
    </View>
  );
}
