import { Pressable, Text, View } from 'react-native';
import { Bookmark, ChevronRight } from '@manhwa/ui/icons';

import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { chapterRange } from '@manhwa/shared/lib/format';
import type { Chapter } from '@manhwa/shared/types/models';
import { useChapterBookmark } from '@manhwa/logic/hooks/useBookmarks';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

interface ChapterRowProps {
  chapter: Chapter;
  pornhwaId?: number;
  slug?: string;
  seriesTitle?: string;
  coverImage?: string | null;
  onPress?: () => void;
  showCharacters?: boolean;
  variant?: 'row' | 'card';
  isLast?: boolean;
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
  isLast = false,
}: ChapterRowProps) {
  const { openChapter } = useCrossAppNav();
  const colors = useThemeColors();
  const label = `Chapter ${chapterRange(chapter.chapterStart, chapter.chapterEnd)}`;
  const effectivePornhwaId = pornhwaId || chapter.pornhwaId || 0;
  const paddedNumber = String(chapter.chapterStart).padStart(2, '0');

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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={handlePress}
        disabled={!handlePress}
        className="mb-md overflow-hidden rounded-2xl border border-border bg-card active:scale-[0.99] active:border-foreground/25 active:bg-elevated/40"
      >
        {/* Recessed Editorial Card Header */}
        <View className="flex-row items-center justify-between border-b border-border/70 bg-elevated/35 px-lg py-md">
          <View className="flex-row items-center gap-sm">
            <View className="rounded-lg border border-border bg-card px-2.5 py-1">
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="text-[11px] font-inter-bold tracking-wider text-primary"
              >
                CH {paddedNumber}
              </Text>
            </View>
            <Text className="text-body font-inter-semibold tracking-tight text-foreground">
              {label}
            </Text>
          </View>

          <View className="flex-row items-center gap-sm">
            {bookmarkButton}
            <View className="h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-card">
              <ChevronRight size={14} strokeWidth={iconTokens.stroke} color={colors.muted} />
            </View>
          </View>
        </View>

        {/* Card Body */}
        <View className="p-lg">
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
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={handlePress}
      disabled={!handlePress}
      className={`flex-row items-center px-lg py-lg active:bg-elevated/60 ${
        isLast ? '' : 'border-b border-border/60'
      }`}
    >
      {/* Recessed Tabular Index Tile */}
      <View className="mr-md h-11 w-11 items-center justify-center rounded-xl border border-border/80 bg-elevated/60">
        <Text
          numberOfLines={1}
          style={{ fontVariant: ['tabular-nums'] }}
          className="text-body font-inter-bold tracking-tight text-foreground"
        >
          {paddedNumber}
        </Text>
      </View>

      {/* Main Content Column */}
      <View className="flex-1 justify-center gap-1 pr-md">
        <Text
          numberOfLines={1}
          className="text-body font-inter-semibold tracking-tight text-foreground"
        >
          {label}
        </Text>

        {chapter.description ? (
          <Text className="text-caption leading-snug text-muted" numberOfLines={1}>
            {chapter.description}
          </Text>
        ) : null}

        {/* Metadata Pills Row */}
        {chapter.tags.length > 0 || visibleCharacters.length > 0 ? (
          <View className="mt-1 flex-row flex-wrap items-center gap-xs">
            {chapter.tags.slice(0, 2).map((tag) => (
              <View
                key={tag}
                className="rounded-md border border-border/80 bg-elevated/50 px-2 py-0.5"
              >
                <Text className="text-overline font-inter-medium text-muted">{tag}</Text>
              </View>
            ))}

            {visibleCharacters.map((character) => (
              <View
                key={character.id}
                className="flex-row items-center gap-1 rounded-full border border-primary/20 bg-primary-soft/50 pl-1 pr-2 py-0.5"
              >
                <Avatar uri={character.image} name={character.name} size={15} />
                <Text className="text-overline font-inter-medium text-primary">
                  {character.name}
                </Text>
              </View>
            ))}

            {extraCharactersCount > 0 ? (
              <View className="rounded-full border border-border/80 bg-elevated px-1.5 py-0.5">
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

      {/* Tactile Trailing Actions */}
      <View className="flex-row items-center gap-sm">
        {bookmarkButton}
        <ChevronRight size={16} strokeWidth={iconTokens.stroke} color={colors.muted} />
      </View>
    </Pressable>
  );
}