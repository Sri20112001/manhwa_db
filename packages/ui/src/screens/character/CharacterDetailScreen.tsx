import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Image,
  MessageSquare as EmptyMessageSquare,
  Star,
  Users,
} from '@manhwa/ui/icons';

import { useCharacter } from '@manhwa/logic/hooks/useCharacter';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { formatRating } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { RatingStars } from '@manhwa/ui/components/domain/RatingStars';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonCharacterDetail } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface CharacterDetailScreenProps {
  id: number;
}

export function CharacterDetailScreen({ id }: CharacterDetailScreenProps) {
  const { goBack, router } = useSafeBack();
  const { openGallery } = useCrossAppNav();
  const colors = useThemeColors();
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

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title={character.name}
        right={
          <IconButton
            icon={Image}
            accessibilityLabel="View character gallery"
            onPress={() =>
              openGallery({ characterId: character.id, characterName: character.name })
            }
          />
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-lg p-lg pb-3xl"
      >
        {/* Editorial Portrait Hero Card */}
        <View className="gap-lg rounded-2xl border border-border bg-card p-lg">
          <View className="flex-row gap-md">
            <View
              className="w-36 overflow-hidden rounded-xl border border-border bg-elevated"
              style={{ aspectRatio: 3 / 4 }}
            >
              {character.image ? (
                <ExpoImage
                  {...remoteImage(character.image)}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                  contentPosition="top"
                  transition={200}
                />
              ) : (
                <View className="flex-1 items-center justify-center">
                  <Users size={40} color={colors.muted} />
                </View>
              )}
            </View>

            <View className="flex-1 justify-between py-xs">
              <View className="gap-xs">
                {character.role ? (
                  <View className="self-start rounded-full bg-primary/15 px-2.5 py-0.5">
                    <Text className="font-inter-semibold text-overline text-primary">
                      {character.role}
                    </Text>
                  </View>
                ) : null}

                <Text className="font-inter-bold text-h2 text-foreground">
                  {character.name}
                </Text>

                {character.alternativeNames.length > 0 ? (
                  <View className="flex-row flex-wrap gap-xs pt-xs">
                    {character.alternativeNames.slice(0, 3).map((name) => (
                      <View
                        key={name}
                        className="rounded-full border border-border bg-elevated px-2 py-0.5"
                      >
                        <Text numberOfLines={1} className="text-micro text-muted">
                          {name}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>

              <View className="flex-row items-center gap-1 self-start rounded-full border border-border bg-elevated px-md py-xs">
                <Star size={13} color={colors.warning} fill={colors.warning} />
                <Text className="font-inter-bold text-caption text-foreground">
                  {formatRating(averageRating)}
                </Text>
                <Text className="text-caption text-muted">({ratingCount})</Text>
              </View>
            </View>
          </View>

          <View className="flex-row items-center gap-sm">
            <Button
              label="Gallery"
              variant="secondary"
              icon={Image}
              onPress={() =>
                openGallery({ characterId: character.id, characterName: character.name })
              }
              className="flex-1"
            />
            <Button
              label="Rate"
              variant="primary"
              icon={Star}
              onPress={() => router.push(`/review/character_${character.id}`)}
              className="flex-1"
            />
          </View>
        </View>

        {/* Appears In Series Card */}
        {character.series ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View series ${character.series.title}`}
            onPress={() => router.push(`/series/${character.series?.slug}`)}
            className="flex-row items-center gap-md rounded-2xl border border-border bg-card p-lg active:bg-elevated"
          >
            <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary-soft">
              <BookOpen size={20} color={colors.primary} />
            </View>
            <View className="flex-1 gap-0.5">
              <Text className="font-inter-semibold text-overline uppercase tracking-wider text-muted">
                Appears In
              </Text>
              <Text numberOfLines={1} className="font-inter-semibold text-h3 text-foreground">
                {character.series.title}
              </Text>
            </View>
            <ChevronRight size={20} color={colors.muted} />
          </Pressable>
        ) : null}

        {/* Traits & Tags */}
        {character.tags.length > 0 ? (
          <View className="gap-sm rounded-2xl border border-border bg-card p-lg">
            <Text className="font-inter-semibold text-overline uppercase tracking-wider text-muted">
              Traits &amp; Tags
            </Text>
            <View className="flex-row flex-wrap gap-xs">
              {character.tags.map((t) => (
                <Chip key={t} label={t} tone="soft" />
              ))}
            </View>
          </View>
        ) : null}

        {/* About */}
        {character.description ? (
          <View className="gap-xs rounded-2xl border border-border bg-card p-lg">
            <Text className="font-inter-semibold text-overline uppercase tracking-wider text-muted">
              About
            </Text>
            <Text className="text-body leading-6 text-foreground/90">
              {character.description}
            </Text>
          </View>
        ) : null}

        {/* Reviews */}
        <View className="gap-md">
          <View className="flex-row items-center justify-between px-xs">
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
              <View key={rev.id} className="gap-sm rounded-2xl border border-border bg-card p-lg">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-sm">
                    <Avatar uri={rev.avatarImage} name={rev.username} size={30} />
                    <Text className="font-inter-semibold text-body text-foreground">
                      {rev.username}
                    </Text>
                  </View>
                  {rev.rating ? <RatingStars rating={rev.rating} /> : null}
                </View>
                <Text className="text-body leading-5 text-muted">{rev.text}</Text>
                {rev.createdAt ? (
                  <Text className="text-micro text-muted">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
