import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ArrowLeft, Bookmark, ChevronRight, Image, Sparkles, Star } from '@manhwa/ui/icons';

import { useCharacter } from '@manhwa/logic/hooks/useCharacter';
import { findWaifuCharacterForSeries } from '@manhwa/logic/waifudb';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { formatRating } from '@manhwa/shared/lib/format';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { RatingStars } from '@manhwa/ui/components/domain/RatingStars';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { SkeletonCharacterDetail } from '@manhwa/ui/components/feedback/Skeleton';
import { WaifuImage } from '@manhwa/ui/components/waifu/WaifuImage';
import { WaifuLightbox } from '@manhwa/ui/components/waifu/WaifuLightbox';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { MessageSquare as EmptyMessageSquare } from '@manhwa/ui/icons';

interface CharacterDetailScreenProps {
  id: number;
}

export function CharacterDetailScreen({ id }: CharacterDetailScreenProps) {
  const { goBack, router } = useSafeBack();
  const { openGallery } = useCrossAppNav();
  const colors = useThemeColors();
  const [artIndex, setArtIndex] = useState<number | null>(null);
  const { character, isPending, isError, refetch, averageRating, ratingCount, reviews } =
    useCharacter(id);

  if (isPending && !character) {
    return (
      <Screen edges={['top']}>
        <SkeletonCharacterDetail />
      </Screen>
    );
  }

  if (isError && !character) {
    return (
      <Screen edges={['top']} className="items-center justify-center p-xl">
        <ErrorState
          title="Could not load character"
          description="Failed to retrieve character profile."
          onRetry={refetch}
        />
      </Screen>
    );
  }

  if (!character) return null;

  const waifu = findWaifuCharacterForSeries(character.series?.id, character.name);

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        right={
          <View className="flex-row items-center gap-xs">
            <IconButton
              icon={Image}
              accessibilityLabel="View character gallery"
              onPress={() =>
                openGallery({ characterId: character.id, characterName: character.name })
              }
            />
            <IconButton
              icon={Bookmark}
              accessibilityLabel="Bookmark character"
              onPress={() => {}}
            />
          </View>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-xl p-lg pb-3xl"
      >
        {/* Hero */}
        <View className="items-center gap-md">
          <Avatar uri={character.image} name={character.name} size={96} />
          <Text className="text-center font-inter-bold text-h1 text-foreground">
            {character.name}
          </Text>

          {character.series ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Appears in ${character.series.title}`}
              onPress={() => router.push(`/series/${character.series?.slug}`)}
              className="active:opacity-70"
            >
              <Text className="font-inter-medium text-body text-primary">
                Appears in {character.series.title}
              </Text>
            </Pressable>
          ) : null}

          <Button
            label="Character Gallery"
            variant="outline"
            size="sm"
            icon={Image}
            onPress={() =>
              openGallery({ characterId: character.id, characterName: character.name })
            }
          />

          {character.alternativeNames.length > 0 ? (
            <View className="flex-row flex-wrap justify-center gap-xs">
              {character.alternativeNames.map((name) => (
                <Chip key={name} label={name} tone="outline" />
              ))}
            </View>
          ) : null}

          <View className="flex-row items-center gap-md rounded-full border border-border bg-card px-lg py-xs">
            <View className="flex-row items-center gap-xs">
              <Star size={16} color={colors.primary} fill={colors.primary} />
              <Text className="font-inter-bold text-body text-foreground">
                {formatRating(averageRating)}
              </Text>
              <Text className="text-caption text-muted">({ratingCount})</Text>
            </View>
            <View className="h-4 w-px bg-border" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Rate character"
              onPress={() => router.push(`/review/character_${character.id}`)}
            >
              <Text className="font-inter-bold text-caption text-primary">Rate</Text>
            </Pressable>
          </View>
        </View>

        {/* Tags */}
        {character.tags.length > 0 ? (
          <View className="gap-sm">
            <Text className="font-inter-semibold text-overline text-muted">TAGS</Text>
            <View className="flex-row flex-wrap gap-xs">
              {character.role ? <Chip label={character.role} tone="primary" /> : null}
              {character.tags.map((t) => (
                <Chip key={t} label={t} tone="soft" />
              ))}
            </View>
          </View>
        ) : null}

        {/* About */}
        {character.description ? (
          <View className="gap-xs">
            <Text className="font-inter-bold text-h3 text-foreground">About</Text>
            <Text className="text-body leading-6 text-muted">{character.description}</Text>
          </View>
        ) : null}

        {/* WaifuDB artwork */}
        {waifu && waifu.character.images.length > 0 ? (
          <View className="gap-sm">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-xs">
                <Sparkles size={15} color={colors.primary} />
                <Text className="font-inter-bold text-h3 text-foreground">WaifuDB art</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`See all ${waifu.character.images.length} images`}
                onPress={() => router.push(`/waifu/${waifu.character.id}`)}
              >
                <Text className="font-inter-semibold text-caption text-primary">
                  See all {waifu.character.images.length}
                </Text>
              </Pressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-sm"
            >
              {waifu.character.images.map((image, index) => (
                <Pressable
                  key={`${index}:${image}`}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`${character.name} artwork ${index + 1}`}
                  onPress={() => setArtIndex(index)}
                  className="overflow-hidden rounded-md border border-border bg-elevated active:opacity-80"
                >
                  <WaifuImage path={image} width={384} style={{ width: 124, height: 165 }} />
                </Pressable>
              ))}
            </ScrollView>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${waifu.toon.title} on WaifuDB`}
              onPress={() => router.push(`/waifus/${waifu.toon.slug}`)}
              className="flex-row items-center gap-xs self-start active:opacity-70"
            >
              <Text className="font-inter-semibold text-caption text-primary">
                More art from {waifu.toon.title}
              </Text>
              <ChevronRight size={14} color={colors.primary} />
            </Pressable>
          </View>
        ) : null}

        {/* Reviews */}
        <View className="gap-md">
          <View className="flex-row items-center justify-between">
            <Text className="font-inter-bold text-h3 text-foreground">Reviews</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Write review"
              onPress={() => router.push(`/review/character_${character.id}`)}
            >
              <Text className="font-inter-semibold text-caption text-primary">Write review</Text>
            </Pressable>
          </View>

          {reviews.length === 0 ? (
            <EmptyState
              icon={EmptyMessageSquare}
              title="No reviews yet"
              description="Be the first to review this character."
            />
          ) : (
            reviews.map((rev) => (
              <View key={rev.id} className="gap-sm rounded-md border border-border bg-card p-md">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-sm">
                    <Avatar uri={rev.avatarImage} name={rev.username} size={28} />
                    <Text className="font-inter-semibold text-body text-foreground">
                      {rev.username}
                    </Text>
                  </View>
                  {rev.rating ? <RatingStars rating={rev.rating} /> : null}
                </View>
                <Text className="text-body text-muted">{rev.text}</Text>
                {rev.createdAt ? (
                  <Text className="text-micro text-muted">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </View>

        {/* View Series Row */}
        {character.series ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View series ${character.series.title}`}
            onPress={() => router.push(`/series/${character.series?.slug}`)}
            className="flex-row items-center justify-between rounded-md border border-border bg-card p-lg active:bg-elevated"
          >
            <View className="gap-xs">
              <Text className="font-inter-semibold text-overline text-muted">SERIES</Text>
              <Text className="font-inter-semibold text-h3 text-foreground">
                {character.series.title}
              </Text>
            </View>
            <ChevronRight size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </ScrollView>

      {waifu ? (
        <WaifuLightbox
          images={waifu.character.images}
          initialIndex={artIndex ?? 0}
          visible={artIndex !== null}
          onClose={() => setArtIndex(null)}
        />
      ) : null}
    </Screen>
  );
}
