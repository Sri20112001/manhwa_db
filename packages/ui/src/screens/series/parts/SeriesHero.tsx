import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { formatRating } from '@manhwa/shared/lib/format';
import type { SeriesDetail } from '@manhwa/shared/types/models';
import { CoverHero } from '@manhwa/ui/components/cover/CoverHero';

const COLLAPSED_LINES = 3;
/** Synopses shorter than this fit in the collapsed lines on a phone. */
const LONG_SYNOPSIS = 130;

function sentenceCase(words: string[]): string {
  const text = words.join(', ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Full-width cover with the title and one line of details. */
export function SeriesHero({ series }: { series: SeriesDetail }) {
  const chapterCount = series.totalChapters ?? series.chapterCount;
  const creator = series.authors[0] || series.artists[0] || null;
  const facts = sentenceCase(
    [
      series.status === 'On Going' ? 'Ongoing' : series.status,
      `${chapterCount} ${chapterCount === 1 ? 'chapter' : 'chapters'}`,
      series.releaseYear ? String(series.releaseYear) : null,
    ].filter((fact): fact is string => Boolean(fact)),
  );

  return (
    <CoverHero uri={series.coverImage} ratio={0.9}>
      <Text className="font-inter-bold text-h1 text-foreground" numberOfLines={4}>
        {series.title}
      </Text>
      <Text className="text-callout text-muted" numberOfLines={2}>
        {creator ? `${creator}. ${facts}` : facts}
      </Text>
    </CoverHero>
  );
}

/** Synopsis, rating and genres, shown under the main actions. */
export function SeriesSummary({ series }: { series: SeriesDetail }) {
  const [expanded, setExpanded] = useState(false);
  const canExpand = series.description.length > LONG_SYNOPSIS;
  const rating =
    series.averageRating != null
      ? `Rated ${formatRating(series.averageRating)} by ${series.totalRatings} ${
          series.totalRatings === 1 ? 'reader' : 'readers'
        }`
      : null;
  const genres = [series.orientation, ...series.genreTags.slice(0, 4)].filter(
    (tag): tag is string => Boolean(tag),
  );
  const details = [rating, genres.length > 0 ? sentenceCase(genres) : null].filter(Boolean).join('. ');

  if (!series.description && !details) return null;

  return (
    <View className="gap-sm px-lg pt-lg">
      {series.description ? (
        <Pressable
          accessibilityRole={canExpand ? 'button' : undefined}
          accessibilityLabel={canExpand ? (expanded ? 'Show less' : 'Show full synopsis') : undefined}
          disabled={!canExpand}
          onPress={() => setExpanded((prev) => !prev)}
        >
          <Text
            className="text-body text-foreground"
            numberOfLines={canExpand && !expanded ? COLLAPSED_LINES : undefined}
          >
            {series.description}
          </Text>
          {canExpand ? (
            <Text className="pt-xs text-callout text-muted">{expanded ? 'Less' : 'More'}</Text>
          ) : null}
        </Pressable>
      ) : null}
      {details ? <Text className="text-callout text-muted">{details}</Text> : null}
    </View>
  );
}
