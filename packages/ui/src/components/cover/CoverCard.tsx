import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Star } from 'lucide-react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { formatRating } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { Series, SeriesReference } from '@manhwa/shared/types/models';
import { StatusChip } from '@manhwa/ui/components/domain/StatusChip';
import { ScalePressable } from '@manhwa/ui/components/primitives/ScalePressable';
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
  const averageRating = 'averageRating' in series ? series.averageRating : null;

  return (
    <ScalePressable
      accessibilityRole="button"
      accessibilityLabel={series.title}
      onPress={onPress}
      disabled={!onPress}
      style={width ? { width } : undefined}
      className={cn(
        'overflow-hidden rounded border border-border bg-card',
        className,
      )}
    >
      <View className="relative overflow-hidden bg-elevated">
        <Image
          {...remoteImage(series.coverImage)}
          contentFit="cover"
          contentPosition="top"
          style={{ aspectRatio: 2 / 3, width: '100%' }}
          accessibilityIgnoresInvertColors
        />
        {status ? (
          <View className="absolute left-sm top-sm">
            <StatusChip status={status} variant="overlay" />
          </View>
        ) : null}
        {averageRating != null ? (
          <View className="absolute right-sm top-sm flex-row items-center gap-1 rounded-full bg-black/75 px-2 py-0.5">
            <Star size={10} strokeWidth={iconTokens.stroke} color={colors.warning} fill={colors.warning} />
            <Text className="font-inter-bold text-overline text-white">
              {formatRating(averageRating)}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="gap-1 p-sm">
        <Text className="text-callout font-inter-semibold text-foreground" numberOfLines={2}>
          {series.title}
        </Text>

        {creator ? (
          <Text className="text-caption text-muted" numberOfLines={1}>
            {creator}
          </Text>
        ) : null}

        {showTags && genreTags.length > 0 ? (
          <View className="mt-xs flex-row gap-xs overflow-hidden">
            {genreTags.slice(0, 2).map((tag: string) => (
              <View key={tag} className="rounded-full bg-elevated px-2 py-0.5">
                <Text className="text-micro text-muted" numberOfLines={1}>
                  {tag}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </ScalePressable>
  );
}
