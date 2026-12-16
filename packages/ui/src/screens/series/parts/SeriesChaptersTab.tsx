import { Pressable, Text, View } from 'react-native';

import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import type { Chapter, SeriesDetail } from '@manhwa/shared/types/models';
import { ChapterRow } from '@manhwa/ui/components/domain/ChapterRow';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { BookOpen, ChevronRight, Layers } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface SeriesChaptersTabProps {
  series: SeriesDetail;
  chapters: Chapter[];
  isPending: boolean;
}

export function SeriesChaptersTab({ series, chapters, isPending }: SeriesChaptersTabProps) {
  const { openChapter, openChapterList } = useCrossAppNav();
  const colors = useThemeColors();

  if (chapters.length === 0 && !isPending) {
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
      {/* Editorial Section Toolbar */}
      <View className="flex-row items-center justify-between px-xs">
        <View className="flex-row items-center gap-sm">
          <View className="flex-row items-center gap-1.5">
            <Layers size={14} color={colors.muted} />
            <Text className="text-caption font-inter-semibold uppercase tracking-wider text-muted">
              Chapters
            </Text>
          </View>
          <View className="rounded-full border border-border bg-elevated px-2.5 py-0.5">
            <Text
              style={{ fontVariant: ['tabular-nums'] }}
              className="text-[11px] font-inter-semibold text-foreground"
            >
              {chapters.length}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View chapters and scenes list"
          onPress={() => openChapterList(series.slug)}
          className="flex-row items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 active:scale-[0.98] active:bg-elevated"
        >
          <Text className="text-caption font-inter-semibold text-foreground">
            All &amp; Scenes
          </Text>
          <ChevronRight size={13} color={colors.primary} />
        </Pressable>
      </View>

      {/* Grouped Hairline Container for Rows */}
      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        {chapters.map((ch, idx) => (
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
        ))}
      </View>
    </View>
  );
}