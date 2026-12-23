import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { ArrowRight, Star } from '@manhwa/ui/icons';

import { useRootStore } from '@manhwa/logic/store';
import { formatRating } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { Series, SeriesReference } from '@manhwa/shared/types/models';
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
  const chapterAlerts = useRootStore((state) => state.chapterAlerts);
  const seenChapterAlertIds = useRootStore((state) => state.seenChapterAlertIds);
  const unseenAlert = chapterAlerts.find(
    (alert) =>
      !seenChapterAlertIds.includes(alert.id) &&
      (alert.pornhwaId === series.id || alert.slug === series.slug),
  );
  const newChapterCount = unseenAlert
    ? Math.max(1, unseenAlert.chapterCount - unseenAlert.previousCount)
    : 0;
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
        className="flex-row overflow-hidden"
      >
        <View className="relative h-full w-28 overflow-hidden rounded-sm bg-elevated">
          <Image
            {...remoteImage(series.coverImage)}
            contentFit="cover"
            contentPosition="top"
            style={{ width: '100%', height: '100%' }}
            accessibilityIgnoresInvertColors
          />
        </View>

        <View className="flex-1 justify-between py-xs pl-md">
          <View className="gap-xs">
            <View className="flex-row items-center justify-between gap-xs">
              {averageRating != null ? (
                <View className="flex-row items-center gap-1">
                  <Star size={11} color={colors.muted} fill={colors.muted} />
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="font-inter-medium text-overline text-muted"
                  >
                    {formatRating(averageRating)}
                  </Text>
                </View>
              ) : (
                <View />
              )}
              <Text style={{ fontVariant: ['tabular-nums'] }} className="text-micro text-muted">
                {chapterCount} ch.
                {newChapterCount > 0 ? (
                  <Text className="text-primary"> · +{newChapterCount} new</Text>
                ) : null}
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
              <Text numberOfLines={1} className="text-micro text-muted">
                {series.genreTags[0]}
              </Text>
            ) : (
              <View />
            )}
            <ArrowRight size={14} color={colors.muted} />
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
      className="overflow-hidden"
    >
      <View className="relative overflow-hidden rounded-sm bg-elevated">
        <Image
          {...remoteImage(series.coverImage)}
          contentFit="cover"
          contentPosition="top"
          style={{ aspectRatio: 2 / 3, width: '100%' }}
          accessibilityIgnoresInvertColors
        />
      </View>

      <View className="gap-0.5 pt-sm">
        <Text numberOfLines={2} className="font-inter-medium text-callout text-foreground">
          {series.title}
        </Text>
        <Text numberOfLines={1} className="text-caption text-muted" style={{ fontVariant: ['tabular-nums'] }}>
          {chapterCount} ch.
          {newChapterCount > 0 ? (
            <Text className="text-primary"> · +{newChapterCount} new</Text>
          ) : null}
        </Text>
        {averageRating != null ? (
          <Text numberOfLines={1} className="text-caption text-muted">
            ★ {formatRating(averageRating)}
          </Text>
        ) : (
          <Text numberOfLines={1} className="text-caption text-muted">
            {creator || series.genreTags?.[0] || 'Series'}
          </Text>
        )}
      </View>
    </ScalePressable>
  );
}
