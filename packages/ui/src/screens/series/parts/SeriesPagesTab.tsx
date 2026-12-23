import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import { useChapterBookmark } from '@manhwa/logic/hooks/useBookmarks';
import { useReaderChapter } from '@manhwa/logic/hooks/useReaderChapter';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import type { Chapter, SeriesDetail } from '@manhwa/shared/types/models';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Spinner } from '@manhwa/ui/components/feedback/Spinner';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { ArrowUpDown, Bookmark, BookOpen, ChevronRight } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const BATCH_SIZE = 10;

interface SeriesPagesTabProps {
  series: SeriesDetail;
  chapters: Chapter[];
}

function ChapterPagesSection({
  series,
  chapter,
  isLast,
}: {
  series: SeriesDetail;
  chapter: Chapter;
  isLast: boolean;
}) {
  const router = useRouter();
  const colors = useThemeColors();
  const chapterNum = chapter.chapterStart;

  const { chapterDetail, isPending, isError, refetch } = useReaderChapter(
    series.slug,
    String(chapterNum),
  );

  const { bookmarkedPage } = useChapterBookmark({
    pornhwaId: series.id,
    slug: series.slug,
    seriesTitle: series.title,
    coverImage: series.coverImage ?? null,
    chapterStart: chapterNum,
  });

  const pages = chapterDetail?.pages ?? [];

  return (
    <View className={`gap-sm pb-lg ${isLast ? '' : 'border-border/60 border-b'}`}>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push(`/read/${encodeURIComponent(series.slug)}/${chapterNum}` as never)
        }
        className="py-xs flex-row items-center justify-between active:opacity-75"
      >
        <View className="gap-sm flex-row items-baseline">
          <Text className="font-inter-bold text-body text-foreground">Chapter {chapterNum}</Text>
          {pages.length > 0 ? (
            <Text className="font-inter text-micro text-muted">{pages.length} pages</Text>
          ) : null}
        </View>
        <ChevronRight size={15} color={colors.muted} />
      </Pressable>

      {isPending ? (
        <View className="py-md items-center justify-center">
          <Spinner size="small" />
        </View>
      ) : isError ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void refetch()}
          className="border-border py-sm active:bg-elevated items-center border"
        >
          <Text className="font-inter-medium text-caption text-primary">
            Tap to retry Chapter {chapterNum}
          </Text>
        </Pressable>
      ) : pages.length === 0 ? (
        <Text className="font-inter text-caption text-muted">No pages found.</Text>
      ) : (
        <View className="flex-row flex-wrap gap-1.5">
          {pages.map((page, index) => (
            <Pressable
              key={`${chapterNum}-${index}`}
              accessibilityRole="button"
              accessibilityLabel={`Open Chapter ${chapterNum} page ${index + 1}`}
              onPress={() =>
                router.push(
                  `/read/${encodeURIComponent(series.slug)}/${chapterNum}?page=${index}` as never,
                )
              }
              style={{ width: '32%' }}
              className="border-border/60 bg-elevated border active:opacity-80"
            >
              <View className="relative aspect-[9/16] w-full">
                <Image
                  source={{ uri: page.url }}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                  contentPosition="top"
                />
                <View className="absolute bottom-0 right-0 bg-black/80 px-1.5 py-0.5">
                  <Text className="font-inter-bold text-[10px]" style={{ color: colors.onPrimary }}>
                    {index + 1}
                  </Text>
                </View>
                {bookmarkedPage === index ? (
                  <View className="absolute left-1 top-1 bg-black/80 p-1">
                    <Bookmark size={11} color={colors.primary} fill={colors.primary} />
                  </View>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function SeriesPagesTab({ series, chapters }: SeriesPagesTabProps) {
  const colors = useThemeColors();
  const [newestFirst, setNewestFirst] = useState(false);
  const [rangeStart, setRangeStart] = useState(0);
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);

  const orderedChapters = useMemo(() => {
    return [...chapters].sort((a, b) =>
      newestFirst ? b.chapterStart - a.chapterStart : a.chapterStart - b.chapterStart,
    );
  }, [chapters, newestFirst]);

  const ranges = useMemo(() => {
    if (orderedChapters.length <= BATCH_SIZE) return [];
    const out: { start: number; label: string }[] = [];
    for (let i = 0; i < orderedChapters.length; i += 25) {
      const slice = orderedChapters.slice(i, i + 25);
      const first = slice[0]!.chapterStart;
      const last = slice[slice.length - 1]!.chapterStart;
      out.push({
        start: i,
        label: first === last ? `Ch. ${first}` : `${first}–${last}`,
      });
    }
    return out;
  }, [orderedChapters]);

  const visibleChapters = useMemo(
    () => orderedChapters.slice(rangeStart, rangeStart + visibleCount),
    [orderedChapters, rangeStart, visibleCount],
  );

  const remaining = Math.max(0, orderedChapters.length - (rangeStart + visibleCount));

  if (chapters.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No chapters"
        description="No chapters found for this series."
      />
    );
  }

  return (
    <View className="gap-md">
      <View className="gap-xs border-border/60 pb-sm border-b">
        <View className="flex-row items-center justify-between">
          <Text className="font-inter-semibold text-caption text-muted">
            {visibleChapters.length} of {chapters.length} chapters
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              hapticSelection();
              setNewestFirst((v) => !v);
              setRangeStart(0);
              setVisibleCount(BATCH_SIZE);
            }}
            className="border-border bg-card px-sm active:bg-elevated flex-row items-center gap-1 border py-1"
          >
            <ArrowUpDown size={12} color={colors.primary} />
            <Text className="font-inter-medium text-micro text-foreground">
              {newestFirst ? 'Newest' : 'Oldest'}
            </Text>
          </Pressable>
        </View>

        {ranges.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-xs py-0.5"
          >
            {ranges.map((r) => {
              const active = rangeStart === r.start;
              return (
                <Pressable
                  key={r.start}
                  accessibilityRole="button"
                  onPress={() => {
                    setRangeStart(r.start);
                    setVisibleCount(BATCH_SIZE);
                  }}
                  className={`px-sm border py-1 ${
                    active ? 'border-primary bg-primary-soft' : 'border-border bg-card'
                  }`}
                >
                  <Text
                    className={`font-inter-semibold text-micro ${
                      active ? 'text-primary' : 'text-muted'
                    }`}
                  >
                    {r.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      <View className="gap-lg">
        {visibleChapters.map((ch, idx) => (
          <ChapterPagesSection
            key={ch.id}
            series={series}
            chapter={ch}
            isLast={idx === visibleChapters.length - 1}
          />
        ))}
      </View>

      {remaining > 0 ? (
        <Button
          label={`Load next ${Math.min(BATCH_SIZE, remaining)} chapters`}
          variant="outline"
          onPress={() => setVisibleCount((c) => c + BATCH_SIZE)}
          fullWidth
        />
      ) : null}
    </View>
  );
}
