import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { ArrowRight, Star } from '@manhwa/ui/icons';

import { formatRating } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { Series, SeriesReference } from '@manhwa/shared/types/models';
import { StatusChip } from '@manhwa/ui/components/domain/StatusChip';
import { ScalePressable } from '@manhwa/ui/components/primitives/ScalePressable';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface HomeSeriesCardProps {
  series: Series | SeriesReference;
  variant?: 'featured' | 'poster';
  onPress: () => void;
}

export function HomeSeriesCard({
  series,
  variant = 'poster',
  onPress,
}: HomeSeriesCardProps) {
  const colors = useThemeColors();
  const creator =
    ('authors' in series && series.authors?.[0]) ||
    ('artists' in series && series.artists?.[0]) ||
    null;
  const averageRating = 'averageRating' in series ? series.averageRating : null;
  const chapterCount =
    'chapterCount' in series ? series.chapterCount : (series.totalChapters ?? 0);

  if (variant === 'featured') {
    return (
      <ScalePressable
        accessibilityRole="button"
        accessibilityLabel={series.title}
        onPress={onPress}
        style={{ width: 276, height: 164 }}
        className="flex-row overflow-hidden rounded border border-border bg-card"
      >
        <View className="relative h-full w-28 bg-elevated">
          <Image
            {...remoteImage(series.coverImage)}
            contentFit="cover"
            contentPosition="top"
            style={{ width: '100%', height: '100%' }}
            accessibilityIgnoresInvertColors
          />
          {series.status ? (
            <View className="absolute left-xs top-xs">
              <StatusChip status={series.status} variant="overlay" />
            </View>
          ) : null}
        </View>

        <View className="flex-1 justify-between p-md">
          <View className="gap-xs">
            <View className="flex-row items-center justify-between gap-xs">
              {averageRating != null ? (
                <View className="flex-row items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5">
                  <Star size={11} color={colors.primary} fill={colors.primary} />
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="font-inter-bold text-overline text-primary"
                  >
                    {formatRating(averageRating)}
                  </Text>
                </View>
              ) : (
                <View />
              )}
              <Text style={{ fontVariant: ['tabular-nums'] }} className="text-micro text-muted">
                {chapterCount} ch.
              </Text>
            </View>

            <Text numberOfLines={2} className="font-inter-bold text-body text-foreground">
              {series.title}
            </Text>

            {creator ? (
              <Text numberOfLines={1} className="text-caption text-muted">
                {creator}
              </Text>
            ) : null}
          </View>

          <View className="flex-row items-center justify-between">
            {series.genreTags?.[0] ? (
              <View className="rounded-full bg-elevated px-2.5 py-0.5">
                <Text numberOfLines={1} className="text-micro text-muted">
                  {series.genreTags[0]}
                </Text>
              </View>
            ) : (
              <View />
            )}
            <ArrowRight size={14} color={colors.primary} />
          </View>
        </View>
      </ScalePressable>
    );
  }

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={series.title}
      onPress={onPress}
      style={{ width: 156 }}
      className="overflow-hidden rounded border border-border bg-card"
    >
      <View className="relative bg-elevated">
        <Image
          {...remoteImage(series.coverImage)}
          contentFit="cover"
          contentPosition="top"
          style={{ aspectRatio: 2 / 3, width: '100%' }}
          accessibilityIgnoresInvertColors
        />

        {series.status ? (
          <View className="absolute left-sm top-sm">
            <StatusChip status={series.status} variant="overlay" />
          </View>
        ) : null}

        {averageRating != null ? (
          <View className="absolute right-sm top-sm flex-row items-center gap-1 rounded-full bg-black/75 px-2 py-0.5">
            <Star size={10} color={colors.warning} fill={colors.warning} />
            <Text className="font-inter-bold text-overline text-white">
              {formatRating(averageRating)}
            </Text>
          </View>
        ) : null}

        <View className="absolute bottom-sm left-sm rounded-full bg-black/75 px-2 py-0.5">
          <Text className="font-inter-semibold text-overline text-white">
            {chapterCount} ch.
          </Text>
        </View>
      </View>

      <View className="gap-0.5 p-md">
        <Text numberOfLines={2} className="font-inter-semibold text-callout text-foreground">
          {series.title}
        </Text>
        <Text numberOfLines={1} className="text-caption text-muted">
          {creator || series.genreTags?.[0] || 'Series'}
        </Text>
      </View>
    </ScalePressable>
  );
}
