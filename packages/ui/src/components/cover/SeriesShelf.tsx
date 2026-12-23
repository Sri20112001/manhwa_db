import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';

import type { DiscoverSection } from '@manhwa/logic/hooks/useDiscover';
import { HomeSeriesCard } from '@manhwa/ui/components/cover/HomeSeriesCard';
import { SkeletonCoverCard } from '@manhwa/ui/components/feedback/Skeleton';
import { ScrollRow } from '@manhwa/ui/components/layout/ScrollRow';
import { SectionHeader } from '@manhwa/ui/components/layout/SectionHeader';

/** One discover feed as a titled row of covers. Renders nothing when the feed is empty. */
export function SeriesShelf({ section }: { section: DiscoverSection }) {
  const router = useRouter();
  if (!section.isPending && section.data.length === 0) return null;

  return (
    <View>
      <SectionHeader
        title={section.title}
        onPress={() => router.push(`/discover/${section.key}`)}
        accessibilityLabel={`View all ${section.title}`}
      />
      {section.data.length === 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-lg px-lg"
        >
          {[1, 2, 3].map((i) => (
            <SkeletonCoverCard key={i} className="w-[132px]" />
          ))}
        </ScrollView>
      ) : (
        <ScrollRow>
          {section.data.map((series) => (
            <HomeSeriesCard
              key={series.id}
              series={series}
              onPress={() => router.push(`/series/${series.slug}`)}
            />
          ))}
        </ScrollRow>
      )}
    </View>
  );
}
