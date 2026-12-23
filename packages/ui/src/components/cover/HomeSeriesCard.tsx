import { Text, View } from 'react-native';
import { Image } from 'expo-image';

import { useRootStore } from '@manhwa/logic/store';
import { formatRating } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { Series, SeriesReference } from '@manhwa/shared/types/models';
import { ScalePressable } from '@manhwa/ui/components/primitives/ScalePressable';

interface HomeSeriesCardProps {
  series: Series | SeriesReference;
  onPress: () => void;
}

export function HomeSeriesCard({
  series,
  onPress,
}: HomeSeriesCardProps) {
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
  const averageRating = 'averageRating' in series ? series.averageRating : null;
  const chapterCount =
    'chapterCount' in series ? series.chapterCount : (series.totalChapters ?? 0);

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={series.title}
      onPress={onPress}
      style={{ width: 132 }}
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
        <Text numberOfLines={1} className="text-caption text-muted">
          {newChapterCount > 0 ? (
            <Text className="font-inter-medium text-primary">{newChapterCount} new</Text>
          ) : averageRating != null ? (
            `Rated ${formatRating(averageRating)}`
          ) : (
            `${chapterCount} ${chapterCount === 1 ? 'chapter' : 'chapters'}`
          )}
        </Text>
      </View>
    </ScalePressable>
  );
}
