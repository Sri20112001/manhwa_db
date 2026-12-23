import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';

import { chapterProgress, resumeTarget, type ReadingHistoryEntry } from '@manhwa/logic/reading/history';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { remoteImage } from '@manhwa/shared/lib/images';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Play } from '@manhwa/ui/icons';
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
  const label =
    kind === 'next'
      ? `Up next · Ch. ${chapter}`
      : kind === 'reread'
        ? `Caught up · Ch. ${chapter}`
        : `Ch. ${chapter} · p. ${entry.page + 1}/${Math.max(1, entry.pageCount)}`;
  const action = kind === 'next' ? `Start Ch. ${chapter}` : kind === 'reread' ? 'Read again' : 'Resume';
  return { chapter, kind, ratio, label, action };
}

/** A cover with the chapter and how far through it the user got. */
export function ContinueReadingCard({ entry, width = 120 }: ContinueReadingCardProps) {
  const { openChapter } = useCrossAppNav();
  const { chapter, kind, ratio, label } = describe(entry);
  const height = Math.round(width * 1.45);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue ${entry.seriesTitle}, ${label}`}
      onPress={() => openChapter(entry.slug, chapter)}
      style={{ width }}
      className="overflow-hidden rounded-lg border border-border/80 bg-card active:opacity-85"
    >
      <View
        className="relative overflow-hidden bg-elevated"
        style={{ width, height }}
      >
        <Image
          {...remoteImage(entry.coverImage)}
          contentFit="cover"
          contentPosition="top"
          style={{ width: '100%', height: '100%' }}
          accessibilityIgnoresInvertColors
        />
        {kind !== 'continue' ? (
          <View
            className="absolute left-xs top-xs rounded-sm px-xs py-0.5"
            style={{ backgroundColor: scrim.strong }}
          >
            <Text className="text-micro font-inter-semibold" style={{ color: scrim.text }}>
              {kind === 'next' ? 'NEW CH.' : 'DONE'}
            </Text>
          </View>
        ) : null}
        <View className="absolute bottom-0 left-0 right-0 h-1" style={{ backgroundColor: scrim.soft }}>
          <View className="h-full bg-primary" style={{ width: `${Math.round(ratio * 100)}%` }} />
        </View>
      </View>
      <View className="gap-0.5 p-sm">
        <Text className="text-caption font-inter-semibold text-foreground" numberOfLines={1}>
          {entry.seriesTitle}
        </Text>
        <Text className="text-micro text-muted" numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

/** Large "pick up where you left off" card for the most recent series. */
export function ContinueReadingHero({ entry }: { entry: ReadingHistoryEntry }) {
  const { openChapter } = useCrossAppNav();
  const { chapter, kind, ratio, label, action } = describe(entry);
  const percent = Math.round(ratio * 100);

  return (
    <View className="mx-lg overflow-hidden rounded-xl border border-border bg-card">
      {/* Blurred cover as a backdrop, darkened so white text reads in every theme. */}
      <Image
        {...remoteImage(entry.coverImage)}
        contentFit="cover"
        contentPosition="top"
        blurRadius={40}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        accessibilityIgnoresInvertColors
      />
      <View
        className="absolute bottom-0 left-0 right-0 top-0"
        style={{ backgroundColor: scrim.strong }}
      />
      <View className="flex-row gap-lg p-lg">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open ${entry.seriesTitle}, ${label}`}
          onPress={() => openChapter(entry.slug, chapter)}
          className="overflow-hidden rounded-md active:opacity-80"
          style={{ width: 96, height: 139 }}
        >
          <Image
            {...remoteImage(entry.coverImage)}
            contentFit="cover"
            contentPosition="top"
            style={{ width: '100%', height: '100%' }}
            accessibilityIgnoresInvertColors
          />
        </Pressable>
        <View className="flex-1 justify-between gap-sm">
          <View className="gap-xs">
            <Text className="text-micro font-inter-semibold" style={{ color: scrim.text, opacity: 0.7 }}>
              {kind === 'continue' ? 'PICK UP WHERE YOU LEFT OFF' : kind === 'next' ? 'NEXT CHAPTER READY' : 'ALL CAUGHT UP'}
            </Text>
            <Text className="text-h3 font-inter-bold" style={{ color: scrim.text }} numberOfLines={2}>
              {entry.seriesTitle}
            </Text>
            <Text className="text-caption" style={{ color: scrim.text, opacity: 0.8 }} numberOfLines={1}>
              {label}
            </Text>
          </View>
          <View className="gap-sm">
            {kind === 'continue' ? (
              <View className="flex-row items-center gap-sm">
                <View
                  className="h-1.5 flex-1 overflow-hidden rounded-pill"
                  style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
                >
                  <View className="h-full rounded-pill bg-primary" style={{ width: `${percent}%` }} />
                </View>
                <Text className="text-micro font-inter-semibold" style={{ color: scrim.text }}>
                  {percent}%
                </Text>
              </View>
            ) : null}
            <Button
              label={action}
              icon={Play}
              size="sm"
              onPress={() => openChapter(entry.slug, chapter)}
              className="self-start"
            />
          </View>
        </View>
      </View>
    </View>
  );
}
