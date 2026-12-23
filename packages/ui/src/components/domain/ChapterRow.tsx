import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Bookmark, ChevronRight, Info } from '@manhwa/ui/icons';

import { useChapterBookmark } from '@manhwa/logic/hooks/useBookmarks';
import { chapterCoverKey, pickAndSaveChapterCover } from '@manhwa/logic/localLibrary/customCover';
import { useRootStore } from '@manhwa/logic/store';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { chapterRange } from '@manhwa/shared/lib/format';
import type { Chapter } from '@manhwa/shared/types/models';
import { ProgressBar } from '@manhwa/ui/components/domain/ProgressBar';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens, radius } from '@manhwa/ui/theme/tokens';

/** How far the person got in a chapter. Absent when it hasn't been opened. */
export type ChapterProgress =
  | { kind: 'read' }
  | { kind: 'reading'; page: number; pageCount: number };

interface ChapterRowProps {
  chapter: Chapter;
  pornhwaId?: number;
  slug?: string;
  seriesTitle?: string;
  coverImage?: string | null;
  onPress?: () => void;
  showCharacters?: boolean;
  variant?: 'row' | 'card';
  progress?: ChapterProgress;
}

export function ChapterRow({
  chapter,
  pornhwaId,
  slug,
  seriesTitle,
  coverImage,
  onPress,
  showCharacters = true,
  variant = 'row',
  progress,
}: ChapterRowProps) {
  const { openChapter } = useCrossAppNav();
  const router = useRouter();
  const colors = useThemeColors();
  const label = `Chapter ${chapterRange(chapter.chapterStart, chapter.chapterEnd)}`;
  const effectivePornhwaId = pornhwaId || chapter.pornhwaId || 0;
  const paddedNumber = String(chapter.chapterStart).padStart(2, '0');
  const coverKey = slug ? chapterCoverKey(slug, chapter.chapterStart) : '';
  const customCoverUri = useRootStore((state) =>
    coverKey ? state.customChapterCovers[coverKey] : undefined,
  );
  const pushToast = useRootStore((state) => state.pushToast);

  const {
    isBookmarked,
    toggle: toggleBookmark,
    enabled: canBookmark,
  } = useChapterBookmark({
    pornhwaId: effectivePornhwaId,
    slug: slug ?? '',
    seriesTitle: seriesTitle ?? '',
    coverImage: coverImage ?? null,
    chapterStart: chapter.chapterStart,
    chapterEnd: chapter.chapterEnd,
    chapterTitle: label,
    description: chapter.description,
    tags: chapter.tags,
  });

  const handlePress =
    onPress ?? (slug ? () => openChapter(slug, chapter.chapterStart) : undefined);

  const bookmarkButton = canBookmark ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isBookmarked ? `Remove bookmark for ${label}` : `Bookmark ${label}`}
      accessibilityState={{ selected: isBookmarked }}
      hitSlop={8}
      onPress={(event) => {
        event.stopPropagation();
        toggleBookmark();
      }}
      className={`h-8 w-8 items-center justify-center rounded-full border active:scale-95 ${
        isBookmarked
          ? 'border-primary/30 bg-primary-soft'
          : 'border-border/80 bg-elevated/60 active:bg-elevated'
      }`}
    >
      <Bookmark
        size={14}
        strokeWidth={iconTokens.stroke}
        color={isBookmarked ? colors.primary : colors.muted}
        fill={isBookmarked ? colors.primary : 'transparent'}
      />
    </Pressable>
  ) : null;

  const visibleCharacters = showCharacters ? chapter.characters.slice(0, 3) : [];
  const extraCharactersCount = showCharacters
    ? Math.max(0, chapter.characters.length - visibleCharacters.length)
    : 0;

  if (variant === 'card') {
    return (
      <View className="mb-md overflow-hidden rounded-2xl border border-border bg-card">
        {/* Recessed Editorial Card Header */}
        <View className="flex-row items-center justify-between border-b border-border/70 bg-elevated/35 px-lg py-md">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={handlePress}
            disabled={!handlePress}
            className="flex-1 flex-row items-center gap-sm pr-sm active:opacity-75"
          >
            <View className="rounded-lg border border-border bg-card px-2.5 py-1">
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="text-[11px] font-inter-bold tracking-wider text-primary"
              >
                Ch. {paddedNumber}
              </Text>
            </View>
            <Text className="text-body font-inter-semibold tracking-tight text-foreground">
              {label}
            </Text>
          </Pressable>

          <View className="flex-row items-center gap-sm">
            {chapter.id > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Details for ${label}`}
                hitSlop={8}
                onPress={(event) => {
                  event.stopPropagation();
                  router.push(`/chapter/${chapter.id}`);
                }}
                className="h-8 w-8 items-center justify-center rounded-full border border-border/80 bg-elevated/60 active:bg-elevated"
              >
                <Info size={14} strokeWidth={iconTokens.stroke} color={colors.muted} />
              </Pressable>
            ) : null}
            {bookmarkButton}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${label}`}
              onPress={handlePress}
              disabled={!handlePress}
              className="h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-card active:opacity-75"
            >
              <ChevronRight size={14} strokeWidth={iconTokens.stroke} color={colors.muted} />
            </Pressable>
          </View>
        </View>

        {/* Card Body */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={handlePress}
          disabled={!handlePress}
          className="p-lg active:bg-elevated/40"
        >
          {chapter.description ? (
            <Text className="text-caption leading-relaxed text-muted" numberOfLines={2}>
              {chapter.description}
            </Text>
          ) : (
            <Text className="text-caption text-muted/70">No chapter synopsis available.</Text>
          )}

          {/* Structured Footer Metadata */}
          {chapter.tags.length > 0 || visibleCharacters.length > 0 ? (
            <View className="mt-md flex-row flex-wrap items-center justify-between gap-y-sm border-t border-border/50 pt-md">
              {chapter.tags.length > 0 ? (
                <View className="flex-row flex-wrap items-center gap-xs">
                  {chapter.tags.slice(0, 3).map((tag) => (
                    <View
                      key={tag}
                      className="rounded-md border border-border/80 bg-elevated/70 px-2 py-0.5"
                    >
                      <Text className="text-overline font-inter-medium text-muted">{tag}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View />
              )}

              {visibleCharacters.length > 0 ? (
                <View className="flex-row flex-wrap items-center gap-xs">
                  {visibleCharacters.map((character) => (
                    <View
                      key={character.id}
                      className="flex-row items-center gap-1.5 rounded-full border border-primary/20 bg-primary-soft/60 pl-1 pr-2.5 py-0.5"
                    >
                      <Avatar uri={character.image} name={character.name} size={16} />
                      <Text className="text-overline font-inter-medium text-primary">
                        {character.name}
                      </Text>
                    </View>
                  ))}
                  {extraCharactersCount > 0 ? (
                    <View className="rounded-full border border-border bg-elevated px-2 py-0.5">
                      <Text
                        style={{ fontVariant: ['tabular-nums'] }}
                        className="text-overline font-inter-semibold text-muted"
                      >
                        +{extraCharactersCount}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
        </Pressable>
      </View>
    );
  }

  const isRead = progress?.kind === 'read';
  const details = [
    chapter.description,
    chapter.tags.slice(0, 2).join(', '),
    visibleCharacters.length > 0
      ? `With ${visibleCharacters.map((character) => character.name).join(', ')}${
          extraCharactersCount > 0 ? ` and ${extraCharactersCount} more` : ''
        }`
      : null,
  ].filter((line): line is string => Boolean(line));

  const changeThumbnail = () => {
    if (!slug) return;
    void pickAndSaveChapterCover(slug, chapter.chapterStart).then((uri) => {
      if (uri) pushToast('Chapter thumbnail updated', 'success');
    });
  };

  return (
    <View className="px-lg">
      <View className="min-h-[52px] flex-row items-center gap-md">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            progress?.kind === 'reading'
              ? `${label}, page ${progress.page} of ${progress.pageCount}`
              : isRead
                ? `${label}, read`
                : label
          }
          accessibilityHint={slug ? 'Long press to set a thumbnail' : undefined}
          onPress={handlePress}
          onLongPress={slug ? changeThumbnail : undefined}
          disabled={!handlePress}
          className="flex-1 flex-row items-center gap-md py-sm active:opacity-70"
        >
          {customCoverUri ? (
            <Image
              source={{ uri: customCoverUri }}
              contentFit="cover"
              contentPosition="top"
              style={{ width: 44, height: 44, borderRadius: radius.sm }}
            />
          ) : null}
          <View className="flex-1 gap-0.5">
            <Text
              numberOfLines={1}
              className={isRead ? 'text-body text-muted' : 'font-inter-medium text-body text-foreground'}
            >
              {label}
            </Text>
            {details.map((line) => (
              <Text key={line} className="text-callout text-muted" numberOfLines={1}>
                {line}
              </Text>
            ))}
          </View>
          {progress ? (
            <Text className="text-callout text-muted">
              {progress.kind === 'read' ? 'Read' : `Page ${progress.page} of ${progress.pageCount}`}
            </Text>
          ) : null}
        </Pressable>
        {canBookmark ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isBookmarked ? `Remove bookmark for ${label}` : `Bookmark ${label}`}
            accessibilityState={{ selected: isBookmarked }}
            hitSlop={10}
            onPress={toggleBookmark}
            className="h-9 w-7 items-end justify-center active:opacity-70"
          >
            <Bookmark
              size={iconTokens.size.inline}
              strokeWidth={iconTokens.stroke}
              color={isBookmarked ? colors.foreground : colors.muted}
              fill={isBookmarked ? colors.foreground : 'transparent'}
            />
          </Pressable>
        ) : null}
      </View>
      {progress?.kind === 'reading' ? (
        <ProgressBar ratio={progress.page / progress.pageCount} className="mb-xs" />
      ) : null}
    </View>
  );
}
