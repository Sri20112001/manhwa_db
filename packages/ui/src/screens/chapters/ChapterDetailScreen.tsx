import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, BookOpen, ChevronRight } from '@manhwa/ui/icons';

import { useChapter } from '@manhwa/logic/hooks/useChapters';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { chapterRange } from '@manhwa/shared/lib/format';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { Skeleton } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

/** One chapter's synopsis, tags and characters (GET /chapters/{id}). */
export function ChapterDetailScreen({ id }: { id: number }) {
  const router = useRouter();
  const colors = useThemeColors();
  const { openChapter } = useCrossAppNav();
  const query = useChapter(id);
  const detail = query.data;
  const label = detail
    ? `Chapter ${chapterRange(detail.chapter.chapterStart, detail.chapter.chapterEnd)}`
    : 'Chapter';

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />}
        title={label}
      />
      {query.isPending ? (
        <View className="gap-md p-lg">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </View>
      ) : query.isError || !detail ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={query.error}
            title="Could not load chapter"
            description="This chapter is unavailable right now."
            onRetry={() => void query.refetch()}
          />
        </View>
      ) : (
        <ScrollView contentContainerClassName="gap-xl p-lg pb-3xl">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${detail.series.title}`}
            disabled={!detail.series.slug}
            onPress={() => router.push(`/series/${detail.series.slug}`)}
            className="flex-row items-center gap-md rounded-md border border-border bg-card p-md active:bg-elevated"
          >
            <CoverThumb uri={detail.series.coverImage} width={48} height={66} />
            <View className="flex-1">
              <Text className="text-micro text-muted">Series</Text>
              <Text className="text-body font-inter-semibold text-foreground" numberOfLines={2}>
                {detail.series.title}
              </Text>
            </View>
            <ChevronRight size={16} color={colors.muted} />
          </Pressable>

          {detail.series.slug ? (
            <Button
              label={`Read ${label.toLowerCase()}`}
              icon={BookOpen}
              onPress={() => openChapter(detail.series.slug, detail.chapter.chapterStart)}
              fullWidth
            />
          ) : null}

          <View className="gap-xs">
            <Text className="text-h3 font-inter-bold text-foreground">Synopsis</Text>
            <Text className="text-body leading-6 text-muted">
              {detail.chapter.description || 'No chapter synopsis available.'}
            </Text>
          </View>

          {detail.chapter.tags.length > 0 ? (
            <View className="gap-xs">
              <Text className="text-h3 font-inter-bold text-foreground">Tags</Text>
              <View className="flex-row flex-wrap gap-xs">
                {detail.chapter.tags.map((tag) => (
                  <Chip
                    key={tag}
                    label={tag}
                    tone="soft"
                    onPress={() => router.push(`/chapters/tag/${encodeURIComponent(tag)}`)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {detail.chapter.characters.length > 0 ? (
            <View className="gap-xs">
              <Text className="text-h3 font-inter-bold text-foreground">Characters</Text>
              <View className="gap-sm">
                {detail.chapter.characters.map((character) => (
                  <Pressable
                    key={character.id}
                    accessibilityRole="button"
                    accessibilityLabel={character.name}
                    onPress={() => router.push(`/character/${character.id}`)}
                    className="flex-row items-center gap-md rounded-md border border-border bg-card p-sm active:bg-elevated"
                  >
                    <Avatar uri={character.image} name={character.name} size={36} />
                    <View className="flex-1">
                      <Text className="text-body font-inter-medium text-foreground">{character.name}</Text>
                      {character.role ? (
                        <Text className="text-micro text-muted">{character.role}</Text>
                      ) : null}
                    </View>
                    <ChevronRight size={16} color={colors.muted} />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>
      )}
    </Screen>
  );
}
