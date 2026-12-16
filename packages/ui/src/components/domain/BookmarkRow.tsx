import { Pressable, Text, View } from 'react-native';
import { Bookmark, Heart, Image as ImageIcon } from '@manhwa/ui/icons';

import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { chapterRange } from '@manhwa/shared/lib/format';
import { hapticSelection, hapticSuccess } from '@manhwa/shared/lib/haptics';
import type { ChapterBookmark } from '@manhwa/shared/types/models';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

interface BookmarkRowProps {
  bookmark: ChapterBookmark;
  customCoverUri?: string | null;
  isFavorite?: boolean;
  onPress?: () => void;
  onToggleFavorite?: () => void;
  onPickCustomCover?: () => void;
  onRemove: () => void;
}

function formatBookmarkedAt(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function BookmarkRow({
  bookmark,
  customCoverUri,
  isFavorite = false,
  onPress,
  onToggleFavorite,
  onPickCustomCover,
  onRemove,
}: BookmarkRowProps) {
  const { openChapter, openSeriesInfo } = useCrossAppNav();
  const colors = useThemeColors();
  const label = `Chapter ${chapterRange(bookmark.chapterStart, bookmark.chapterEnd)}`;
  const secondary =
    bookmark.chapterTitle && bookmark.chapterTitle !== label
      ? bookmark.chapterTitle
      : bookmark.description;
  const thumbUri = customCoverUri || bookmark.coverImage;

  return (
    <View className="mx-lg mb-md flex-row gap-md rounded-md border border-border bg-card p-md">
      <View className="relative">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            onPickCustomCover
              ? `Change thumbnail for ${label}`
              : `View series ${bookmark.seriesTitle}`
          }
          onPress={() => {
            if (onPickCustomCover) onPickCustomCover();
            else openSeriesInfo(bookmark.slug);
          }}
        >
          <CoverThumb uri={thumbUri} width={64} height={92} />
          {onPickCustomCover ? (
            <View className="absolute bottom-1 right-1 h-5 w-5 items-center justify-center rounded-full bg-black/75">
              <ImageIcon size={11} color={colors.foreground} />
            </View>
          ) : null}
        </Pressable>
      </View>

      <View className="flex-1 justify-center gap-xs">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View series ${bookmark.seriesTitle}`}
          onPress={() => openSeriesInfo(bookmark.slug)}
        >
          <Text
            numberOfLines={1}
            className="font-inter-semibold text-body text-foreground active:text-primary"
          >
            {bookmark.seriesTitle}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${bookmark.seriesTitle}, ${label}`}
          onPress={onPress ?? (() => openChapter(bookmark.slug, bookmark.chapterStart))}
          className="gap-xs active:opacity-75"
        >

        <View className="flex-row items-center gap-xs">
          <View className="rounded-sm bg-primary-soft px-xs py-[1px]">
            <Text className="font-inter-bold text-overline text-primary">{label}</Text>
          </View>
          {secondary ? (
            <Text numberOfLines={1} className="flex-1 text-caption text-muted">
              {secondary}
            </Text>
          ) : null}
        </View>

        {bookmark.tags.length > 0 ? (
          <View className="flex-row flex-wrap gap-xs">
            {bookmark.tags.slice(0, 3).map((tag) => (
              <View
                key={tag}
                className="rounded-full border border-border/70 bg-elevated/70 px-2 py-0.5"
              >
                <Text className="font-inter-medium text-overline text-muted">{tag}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <Text className="text-overline text-muted">
          Bookmarked {formatBookmarkedAt(bookmark.bookmarkedAt)}
        </Text>
        </Pressable>
      </View>

      <View className="items-center gap-xs">
        {onToggleFavorite ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isFavorite
                ? `Remove ${bookmark.seriesTitle} ${label} from favorites`
                : `Favorite ${bookmark.seriesTitle} ${label}`
            }
            hitSlop={8}
            onPress={(event) => {
              event.stopPropagation();
              if (isFavorite) hapticSelection();
              else hapticSuccess();
              onToggleFavorite();
            }}
            className="h-9 w-9 items-center justify-center rounded-full active:opacity-70"
          >
            <Heart
              size={iconTokens.size.inline}
              strokeWidth={iconTokens.stroke}
              color={isFavorite ? colors.primary : colors.muted}
              fill={isFavorite ? colors.primary : 'transparent'}
            />
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove bookmark for ${bookmark.seriesTitle} ${label}`}
          hitSlop={8}
          onPress={() => {
            hapticSelection();
            onRemove();
          }}
          className="h-9 w-9 items-center justify-center rounded-full active:opacity-70"
        >
          <Bookmark
            size={iconTokens.size.inline}
            strokeWidth={iconTokens.stroke}
            color={colors.primary}
            fill={colors.primary}
          />
        </Pressable>
      </View>
    </View>
  );
}
