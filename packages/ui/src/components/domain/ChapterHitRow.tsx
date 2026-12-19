import { Pressable, Text, View } from 'react-native';

import { chapterRange } from '@manhwa/shared/lib/format';
import type { ChapterHit } from '@manhwa/shared/types/models';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';

interface ChapterHitRowProps {
  hit: ChapterHit;
  onPress: () => void;
}

/** A chapter search result: series cover and title, chapter range, tags and synopsis. */
export function ChapterHitRow({ hit, onPress }: ChapterHitRowProps) {
  const { chapter, series } = hit;
  const label = `Chapter ${chapterRange(chapter.chapterStart, chapter.chapterEnd)}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${series.title}, ${label}`}
      onPress={onPress}
      className="flex-row gap-md border-b border-border px-lg py-md active:bg-elevated"
    >
      <CoverThumb uri={series.coverImage} width={52} height={72} />
      <View className="flex-1 gap-0.5">
        <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
          {series.title}
        </Text>
        <Text className="text-caption font-inter-medium text-primary">{label}</Text>
        {chapter.description ? (
          <Text className="text-caption text-muted" numberOfLines={2}>
            {chapter.description}
          </Text>
        ) : null}
        {chapter.tags.length > 0 ? (
          <Text className="text-micro text-muted" numberOfLines={1}>
            {chapter.tags.join(' · ')}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
