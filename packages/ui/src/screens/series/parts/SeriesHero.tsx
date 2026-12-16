import { Text, View } from 'react-native';
import { Image } from 'expo-image';

import { formatRating } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { SeriesDetail } from '@manhwa/shared/types/models';
import { StatusChip } from '@manhwa/ui/components/domain/StatusChip';
import { GradientFade } from '@manhwa/ui/components/layout/GradientFade';
import { Star } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

/** Blurred backdrop with the sharp cover, title, status and rating. */
export function SeriesHero({ series }: { series: SeriesDetail }) {
  const colors = useThemeColors();
  const chaptersCount = series.totalChapters ?? series.chapterCount;

  return (
    <View className="relative h-72 w-full overflow-hidden bg-surface">
      <Image
        {...remoteImage(series.coverImage)}
        contentFit="cover"
        blurRadius={18}
        style={{ width: '100%', height: '100%', opacity: 0.35 }}
      />
      <GradientFade />

      <View className="absolute bottom-md left-lg right-lg flex-row items-end gap-md">
        <Image
          {...remoteImage(series.coverImage)}
          contentFit="cover"
          style={{ width: 100, height: 150, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}
        />
        <View className="flex-1 gap-xs">
          <Text className="text-h1 font-inter-bold text-foreground" numberOfLines={2}>
            {series.title}
          </Text>
          <View className="flex-row flex-wrap items-center gap-xs">
            {series.status ? <StatusChip status={series.status} /> : null}
            <Text className="text-caption text-muted">
              {series.releaseYear ? `${series.releaseYear} · ` : ''}
              {chaptersCount} chapters
            </Text>
          </View>
          <View className="flex-row items-center gap-xs">
            <Star size={14} color={colors.primary} fill={colors.primary} />
            <Text className="text-caption font-inter-semibold text-foreground">
              {formatRating(series.averageRating)}
            </Text>
            <Text className="text-caption text-muted">({series.totalRatings})</Text>
          </View>
        </View>
      </View>
    </View>
  );
}
