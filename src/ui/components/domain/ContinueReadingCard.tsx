import { Pressable, Text, View } from 'react-native';

import { chapterProgress, resumeTarget, type ReadingHistoryEntry } from '@/logic/reading/history';
import { useCrossAppNav } from '@/shared/lib/crossApp';
import { CoverThumb } from '@/ui/components/cover/CoverThumb';
import { ProgressBar } from '@/ui/components/domain/ProgressBar';

interface ContinueReadingCardProps {
  entry: ReadingHistoryEntry;
  width?: number;
}

/** A cover with the chapter and how far through it the user got. */
export function ContinueReadingCard({ entry, width = 120 }: ContinueReadingCardProps) {
  const { openChapter } = useCrossAppNav();
  const target = resumeTarget([entry], entry.slug);
  const chapter = target?.chapter ?? entry.chapter;
  const label =
    target?.kind === 'next'
      ? `Next: Ch. ${chapter}`
      : target?.kind === 'reread'
        ? `Caught up · Ch. ${chapter}`
        : `Ch. ${chapter} · p. ${entry.page + 1}/${Math.max(1, entry.pageCount)}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue ${entry.seriesTitle}, ${label}`}
      onPress={() => openChapter(entry.slug, chapter)}
      style={{ width }}
      className="gap-xs active:opacity-80"
    >
      <CoverThumb uri={entry.coverImage} width={width} height={Math.round(width * 1.45)} />
      <ProgressBar ratio={target?.kind === 'continue' ? chapterProgress(entry) : 1} />
      <Text className="text-caption font-inter-semibold text-foreground" numberOfLines={1}>
        {entry.seriesTitle}
      </Text>
      <View className="flex-row">
        <Text className="text-overline text-muted" numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
