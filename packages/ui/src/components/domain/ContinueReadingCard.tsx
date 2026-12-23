import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';

import { chapterProgress, resumeTarget, type ReadingHistoryEntry } from '@manhwa/logic/reading/history';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { remoteImage } from '@manhwa/shared/lib/images';
import { CoverHero } from '@manhwa/ui/components/cover/CoverHero';
import { ProgressBar } from '@manhwa/ui/components/domain/ProgressBar';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { scrim } from '@manhwa/ui/theme/tokens';

interface ContinueReadingCardProps {
  entry: ReadingHistoryEntry;
  width?: number;
}

function describe(entry: ReadingHistoryEntry) {
  const target = resumeTarget([entry], entry.slug);
  const chapter = target?.chapter ?? entry.chapter;
  const kind = target?.kind ?? 'continue';
  const ratio = kind === 'continue' ? chapterProgress(entry) : 1;
  const pages = Math.max(1, entry.pageCount);
  const label =
    kind === 'next' ? `Next: Ch. ${chapter}` : kind === 'reread' ? 'Caught up' : `Ch. ${chapter}, page ${entry.page + 1}`;
  const detail =
    kind === 'next'
      ? `Chapter ${chapter} is next`
      : kind === 'reread'
        ? `You've read chapter ${chapter}, the latest one`
        : `Chapter ${chapter}, page ${entry.page + 1} of ${pages}`;
  const action = kind === 'next' ? `Start chapter ${chapter}` : kind === 'reread' ? 'Read again' : 'Resume';
  return { chapter, kind, ratio, label, detail, action };
}

/** A cover with the chapter and how far through it the user got. */
export function ContinueReadingCard({ entry, width = 120 }: ContinueReadingCardProps) {
  const { openChapter } = useCrossAppNav();
  const { chapter, kind, ratio, label } = describe(entry);
  const height = Math.round(width * 1.5);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue ${entry.seriesTitle}, ${label}`}
      onPress={() => openChapter(entry.slug, chapter)}
      style={{ width }}
      className="overflow-hidden"
    >
      <View
        className="relative overflow-hidden rounded-sm bg-elevated"
        style={{ width, height }}
      >
        <Image
          {...remoteImage(entry.coverImage)}
          contentFit="cover"
          contentPosition="top"
          style={{ width: '100%', height: '100%' }}
          accessibilityIgnoresInvertColors
        />
        <View className="absolute bottom-0 left-0 right-0 h-1" style={{ backgroundColor: scrim.soft }}>
          <View className="h-full bg-primary" style={{ width: `${Math.round(ratio * 100)}%` }} />
        </View>
      </View>
      <View className="gap-0.5 pt-sm">
        <Text className="text-callout font-inter-medium text-foreground" numberOfLines={1}>
          {entry.seriesTitle}
        </Text>
        <Text
          className={kind === 'next' ? 'text-micro text-primary' : 'text-micro text-muted'}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

/** The last chapter the person opened: large cover, place in the chapter, one button. */
export function ContinueReadingHero({ entry }: { entry: ReadingHistoryEntry }) {
  const { openChapter } = useCrossAppNav();
  const { chapter, kind, ratio, detail, action } = describe(entry);

  return (
    <View>
      <CoverHero uri={entry.coverImage}>
        <Text className="font-inter-bold text-h1 text-foreground" numberOfLines={3}>
          {entry.seriesTitle}
        </Text>
        <Text className="text-callout text-muted">{detail}</Text>
      </CoverHero>
      <View className="gap-md px-lg pt-xs">
        <Button label={action} fullWidth onPress={() => openChapter(entry.slug, chapter)} />
        {kind === 'continue' ? <ProgressBar ratio={ratio} /> : null}
      </View>
    </View>
  );
}
