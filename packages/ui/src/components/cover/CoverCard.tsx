import { Text, View } from 'react-native';
import { Image } from 'expo-image';

import { cn } from '@manhwa/shared/lib/cn';
import { formatRating } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { Series, SeriesReference } from '@manhwa/shared/types/models';
import { StatusChip } from '@manhwa/ui/components/domain/StatusChip';
import { ScalePressable } from '@manhwa/ui/components/primitives/ScalePressable';

interface CoverCardProps {
  series: Series | SeriesReference;
  width?: number;
  onPress?: () => void;
  showTags?: boolean;
  className?: string;
}

export function CoverCard({ series, width, onPress, showTags = true, className }: CoverCardProps) {
  const creator =
    'authors' in series && series.authors?.[0]
      ? series.authors[0]
      : 'artists' in series && series.artists?.[0]
        ? series.artists[0]
        : null;

  const status = 'status' in series ? series.status : null;
  const genreTags = 'genreTags' in series && Array.isArray(series.genreTags) ? series.genreTags : [];
  const averageRating = 'averageRating' in series ? series.averageRating : null;

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={series.title}
      onPress={onPress}
      disabled={!onPress}
      style={width ? { width } : undefined}
      className={cn('overflow-hidden', className)}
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
        <Text className="text-callout font-inter-medium text-foreground" numberOfLines={2}>
          {series.title}
        </Text>

        {averageRating != null ? (
          <Text className="text-caption text-muted" numberOfLines={1}>
            ★ {formatRating(averageRating)}
          </Text>
        ) : status ? (
          <StatusChip status={status} />
        ) : null}

        {creator ? (
          <Text className="text-caption text-muted" numberOfLines={1}>
            {creator}
          </Text>
        ) : null}

        {showTags && genreTags.length > 0 ? (
          <Text className="mt-0.5 text-micro text-muted" numberOfLines={1}>
            {genreTags.slice(0, 2).join(' · ')}
          </Text>
        ) : null}
      </View>
    </ScalePressable>
  );
}
