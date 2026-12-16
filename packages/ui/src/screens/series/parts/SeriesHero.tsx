import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Star } from '@manhwa/ui/icons';

import { formatRating } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { SeriesDetail } from '@manhwa/shared/types/models';
import { StatusChip } from '@manhwa/ui/components/domain/StatusChip';
import { GradientFade } from '@manhwa/ui/components/layout/GradientFade';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

/** Blurred backdrop with framed 2:3 cover, title, creator, rating, tags, and synopsis. */
export function SeriesHero({ series }: { series: SeriesDetail }) {
  const colors = useThemeColors();
  const [expanded, setExpanded] = useState(false);
  const chaptersCount = series.totalChapters ?? series.chapterCount;
  const creator = series.authors[0] || series.artists[0] || null;

  return (
    <View>
      <View className="relative h-80 w-full overflow-hidden bg-surface">
        <Image
          {...remoteImage(series.coverImage)}
          contentFit="cover"
          contentPosition="top"
          blurRadius={20}
          style={{ width: '100%', height: '100%', opacity: 0.35 }}
        />
        <GradientFade />

        <View className="absolute bottom-md left-lg right-lg flex-row items-end gap-md">
          <Image
            {...remoteImage(series.coverImage)}
            contentFit="cover"
            contentPosition="top"
            style={{
              width: 112,
              height: 168,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          />

          <View className="flex-1 gap-xs">
            <View className="flex-row flex-wrap items-center gap-xs">
              {series.status ? <StatusChip status={series.status} /> : null}
              {series.orientation ? (
                <View className="rounded-full bg-elevated/90 px-2.5 py-0.5">
                  <Text className="font-inter-semibold text-overline uppercase text-muted">
                    {series.orientation}
                  </Text>
                </View>
              ) : null}
            </View>

            <Text className="font-inter-bold text-h1 text-foreground" numberOfLines={2}>
              {series.title}
            </Text>

            {creator ? (
              <Text numberOfLines={1} className="text-caption text-muted">
                {creator}
              </Text>
            ) : null}

            <View className="flex-row flex-wrap items-center gap-sm pt-xs">
              <View className="flex-row items-center gap-1 rounded-full bg-card/90 px-2.5 py-0.5">
                <Star size={12} color={colors.warning} fill={colors.warning} />
                <Text className="font-inter-bold text-caption text-foreground">
                  {formatRating(series.averageRating)}
                </Text>
                <Text className="text-micro text-muted">({series.totalRatings})</Text>
              </View>

              <Text className="text-caption text-muted">
                {chaptersCount} ch.{series.releaseYear ? ` · ${series.releaseYear}` : ''}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {(series.genreTags.length > 0 || series.description) ? (
        <View className="gap-sm px-lg pt-md">
          {series.genreTags.length > 0 ? (
            <View className="flex-row flex-wrap gap-xs">
              {series.genreTags.slice(0, 4).map((tag) => (
                <View
                  key={tag}
                  className="rounded-full border border-border/70 bg-elevated/80 px-2.5 py-0.5"
                >
                  <Text className="font-inter-medium text-overline text-muted">{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {series.description ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={expanded ? 'Collapse synopsis' : 'Expand synopsis'}
              onPress={() => setExpanded((prev) => !prev)}
            >
              <Text
                numberOfLines={expanded ? undefined : 3}
                className="text-body leading-5 text-muted"
              >
                {series.description}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
