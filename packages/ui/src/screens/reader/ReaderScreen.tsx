import { useState } from 'react';
import { Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, Bookmark, Heart, Info, Play, Share2 } from '@manhwa/ui/icons';

import { useBookmarks, useChapterBookmark } from '@manhwa/logic/hooks/useBookmarks';
import { useChapters } from '@manhwa/logic/hooks/useChapters';
import { useFavorite, useTrackingMutations } from '@manhwa/logic/hooks/useTrackingMutations';
import { useSeries, useSeriesCharacters } from '@manhwa/logic/hooks/useSeries';
import { resumeTarget } from '@manhwa/logic/reading/history';
import { useRootStore } from '@manhwa/logic/store';
import { IS_READER_APP } from '@manhwa/shared/constants/variant';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import type { Chapter } from '@manhwa/shared/types/models';
import { ChapterRow } from '@manhwa/ui/components/domain/ChapterRow';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';
import { BookOpen as EmptyBookOpen } from '@manhwa/ui/icons';
import { SeriesCharactersTab } from '@manhwa/ui/screens/series/parts/SeriesCharactersTab';

interface SceneCardProps {
  chapter: Chapter;
  slug: string;
  pornhwaId?: number;
  seriesTitle: string;
  coverImage: string | null;
}

function SceneCard({ chapter, slug, pornhwaId, seriesTitle, coverImage }: SceneCardProps) {
  const { openChapter } = useCrossAppNav();
  const colors = useThemeColors();
  const label = `Chapter ${chapter.chapterStart}`;

  const {
    isBookmarked,
    toggle: toggleBookmark,
    enabled: canBookmark,
  } = useChapterBookmark({
    pornhwaId: pornhwaId || chapter.pornhwaId || 0,
    slug,
    seriesTitle,
    coverImage,
    chapterStart: chapter.chapterStart,
    chapterEnd: chapter.chapterEnd,
    chapterTitle: label,
    description: chapter.description,
    tags: chapter.tags,
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Scene Chapter ${chapter.chapterStart}`}
      onPress={() => openChapter(slug, chapter.chapterStart)}
      className="relative min-h-28 w-[31%] items-center justify-center rounded-md border border-border bg-card p-sm active:bg-elevated sm:w-[23%] md:w-[18%]"
    >
      {canBookmark && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isBookmarked ? `Remove bookmark for ${label}` : `Bookmark ${label}`}
          hitSlop={6}
          onPress={(event) => {
            event.stopPropagation();
            toggleBookmark();
          }}
          className="absolute right-1 top-1 h-7 w-7 items-center justify-center rounded-full active:opacity-70"
        >
          <Bookmark
            size={14}
            strokeWidth={iconTokens.stroke}
            color={isBookmarked ? colors.primary : colors.muted}
            fill={isBookmarked ? colors.primary : 'transparent'}
          />
        </Pressable>
      )}

      <View className="rounded-sm bg-primary-soft px-sm py-xs">
        <Text className="font-inter-bold text-caption text-primary">Ch. {chapter.chapterStart}</Text>
      </View>
      <Text className="mt-xs text-center text-caption text-muted" numberOfLines={2}>
        {chapter.description ?? `Scene ${chapter.chapterStart}`}
      </Text>
      {chapter.characters.length > 0 ? (
        <View className="mt-xs flex-row flex-wrap items-center justify-center gap-xs">
          {chapter.characters.slice(0, 3).map((character) => (
            <Avatar key={character.id} uri={character.image} name={character.name} size={16} />
          ))}
          {chapter.characters.length > 3 ? (
            <Text className="text-overline text-muted">+{chapter.characters.length - 3}</Text>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

interface ReaderScreenProps {
  slug: string;
}

export function ReaderScreen({ slug }: ReaderScreenProps) {
  const router = useRouter();
  const colors = useThemeColors();
  const { openChapter, openSeriesInfo } = useCrossAppNav();
  // In the reader app the series route is this screen, so fall back to home.
  const { goBack } = useSafeBack(slug && !IS_READER_APP ? `/series/${slug}` : '/(tabs)');
  const pushToast = useRootStore((state) => state.pushToast);
  const lastChapter = useRootStore((state) => state.lastChapter[slug]);
  const readingHistory = useRootStore((state) => state.readingHistory);
  const resume = resumeTarget(readingHistory, slug);
  const [segment, setSegment] = useState<'chapters' | 'scenes' | 'cast'>('chapters');

  const { series } = useSeries(slug);
  const { items: cast } = useSeriesCharacters(slug, true);
  const {
    chapters,
    total,
    isPending,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchAll,
    isFetchingNextPage,
  } = useChapters(slug, series?.id ?? 0);
  const { isFavorited, setFavorited } = useFavorite(slug);
  const { favorite } = useTrackingMutations();
  const { total: bookmarkTotal } = useBookmarks();

  const handleToggleFavorite = () => {
    const next = !isFavorited;
    setFavorited(next);
    favorite(slug, next);
    pushToast(next ? 'Added to favorites' : 'Removed from favorites', 'success');
  };

  const handleShare = async () => {
    if (!series) return;
    try {
      await Share.share({
        message: `${series.title} on InkShelf: https://pornhwadb.com/pornhwa/${series.slug}`,
      });
    } catch {
      // user dismissed the share sheet
    }
  };

  const continueChapter = resume?.chapter ?? lastChapter ?? chapters[0]?.chapterStart ?? 1;
  const continueLabel = resume
    ? resume.kind === 'next'
      ? `Next: Ch. ${continueChapter}`
      : resume.kind === 'reread'
        ? `Re-read Ch. ${continueChapter}`
        : `Continue Ch. ${continueChapter}`
    : lastChapter
      ? `Continue Ch. ${continueChapter}`
      : `Start Ch. ${continueChapter}`;

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title={series?.title ?? 'Chapters'}
        right={
          <>
            <IconButton
              icon={Info}
              accessibilityLabel="Series info"
              onPress={() => openSeriesInfo(slug)}
            />
            <IconButton
              icon={Heart}
              accessibilityLabel={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
              onPress={handleToggleFavorite}
              variant={isFavorited ? 'primary' : 'plain'}
              fill={isFavorited ? colors.primary : undefined}
            />
            <IconButton
              icon={Bookmark}
              accessibilityLabel={`Bookmarked chapters${bookmarkTotal > 0 ? ` (${bookmarkTotal})` : ''}`}
              badge={bookmarkTotal > 0 ? bookmarkTotal : undefined}
              onPress={() => router.push('/bookmarks')}
            />
            <IconButton
              icon={Share2}
              accessibilityLabel="Share series"
              onPress={handleShare}
              disabled={!series}
            />
          </>
        }
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="pb-3xl">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-xs px-lg py-sm"
        >
          <Chip
            label={`Chapters (${total})`}
            active={segment === 'chapters'}
            onPress={() => setSegment('chapters')}
          />
          <Chip
            label={`Scenes (${total})`}
            active={segment === 'scenes'}
            onPress={() => setSegment('scenes')}
          />
          <Chip
            label={`Cast (${cast.length})`}
            active={segment === 'cast'}
            onPress={() => setSegment('cast')}
          />
        </ScrollView>

        {segment === 'cast' ? (
          <View className="p-lg">
            <SeriesCharactersTab slug={slug} />
          </View>
        ) : isPending ? (
          <View className="gap-md p-lg">
            <SkeletonSeriesRow />
            <SkeletonSeriesRow />
            <SkeletonSeriesRow />
          </View>
        ) : isError ? (
          <View className="items-center justify-center p-xl">
            <ErrorState
              error={error}
              title="Could not load chapters"
              description="Failed to load chapter list."
              onRetry={refetch}
            />
          </View>
        ) : chapters.length === 0 ? (
          <View className="py-2xl">
            <EmptyState
              icon={EmptyBookOpen}
              title="No chapters available"
              description="No chapters or scenes listed for this manhwa."
            />
          </View>
        ) : (
          <>
            {segment === 'chapters' ? (
              <View>
                {chapters.map((ch) => (
                  <ChapterRow
                    key={ch.id}
                    chapter={ch}
                    pornhwaId={series?.id}
                    slug={slug}
                    seriesTitle={series?.title ?? ''}
                    coverImage={series?.coverImage ?? null}
                    showCharacters={true}
                  />
                ))}
              </View>
            ) : (
              <View className="flex-row flex-wrap gap-sm p-lg">
                {chapters.map((ch) => (
                  <SceneCard
                    key={ch.id}
                    chapter={ch}
                    slug={slug}
                    pornhwaId={series?.id}
                    seriesTitle={series?.title ?? ''}
                    coverImage={series?.coverImage ?? null}
                  />
                ))}
              </View>
            )}

            {hasNextPage ? (
              <View className="items-center px-lg pb-3xl pt-lg">
                <Button
                  label={
                    isFetchingNextPage
                      ? 'Loading chapters…'
                      : `Show all ${total} ${total === 1 ? 'chapter' : 'chapters'}`
                  }
                  variant="outline"
                  disabled={isFetchingNextPage}
                  onPress={() => void fetchAll()}
                />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Floating Action Button: Continue Reading */}
      {chapters.length > 0 ? (
        <View className="absolute bottom-6 right-6">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={continueLabel}
            onPress={() => openChapter(slug, continueChapter)}
            className="flex-row items-center gap-sm rounded-full bg-primary px-lg py-md shadow-lg active:opacity-80"
          >
            <Play size={18} color={colors.onPrimary} fill={colors.onPrimary} />
            <Text className="font-inter-semibold text-body text-on-primary">{continueLabel}</Text>
          </Pressable>
        </View>
      ) : null}
    </Screen>
  );
}
