import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Star } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { formatRating } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { Series, SeriesReference } from '@manhwa/shared/types/models';
import { StatusChip } from '@manhwa/ui/components/domain/StatusChip';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

interface CoverCardProps {
  series: Series | SeriesReference;
  width?: number;
  onPress?: () => void;
  showTags?: boolean;
  className?: string;
}

export function CoverCard({ series, width, onPress, showTags = true, className }: CoverCardProps) {
  const colors = useThemeColors();
  const creator =
    'authors' in series && series.authors?.[0]
      ? series.authors[0]
      : 'artists' in series && series.artists?.[0]
        ? series.artists[0]
        : null;

  const status = 'status' in series ? series.status : null;
  const genreTags = 'genreTags' in series && Array.isArray(series.genreTags) ? series.genreTags : [];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={series.title}
      onPress={onPress}
      disabled={!onPress}
      style={width ? { width } : undefined}
      className={cn('active:opacity-80', className)}
    >
      <View className="overflow-hidden rounded-md border border-border bg-elevated">
        <Image
          {...remoteImage(series.coverImage)}
          contentFit="cover"
          style={{ aspectRatio: 2 / 3, width: '100%' }}
          accessibilityIgnoresInvertColors
        />
        {status ? (
          <View className="absolute left-sm top-sm">
            <StatusChip status={status} variant="overlay" />
          </View>
        ) : null}
      </View>

      <View className="mt-sm gap-0.5">
        <Text className="text-callout font-inter-semibold text-foreground" numberOfLines={2}>
          {series.title}
        </Text>

        {creator ? (
          <Text className="text-caption text-muted" numberOfLines={1}>
            {creator}
          </Text>
        ) : null}

        {'averageRating' in series && series.averageRating != null ? (
          <View className="mt-0.5 flex-row items-center gap-xs">
            <Star size={12} strokeWidth={iconTokens.stroke} color={colors.primary} fill={colors.primary} />
            <Text className="text-caption font-inter-semibold text-foreground">
              {formatRating(series.averageRating)}
            </Text>
            {'totalRatings' in series && series.totalRatings != null ? (
              <Text className="text-caption text-muted">({series.totalRatings})</Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {showTags && genreTags.length > 0 ? (
        <View className="mt-sm flex-row gap-xs overflow-hidden">
          {genreTags.slice(0, 2).map((tag: string) => (
            <View key={tag} className="rounded-sm bg-elevated px-sm py-0.5">
              <Text className="text-micro text-muted" numberOfLines={1}>
                {tag}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}
