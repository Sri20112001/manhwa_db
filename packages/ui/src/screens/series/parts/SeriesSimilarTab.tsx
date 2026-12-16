import { View } from 'react-native';
import { useRouter } from 'expo-router';

import { useSimilarSeries } from '@manhwa/logic/hooks/useSeries';
import { CoverCard } from '@manhwa/ui/components/cover/CoverCard';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Sparkles } from '@manhwa/ui/icons';

export function SeriesSimilarTab({ slug }: { slug: string }) {
  const router = useRouter();
  const { items, isPending } = useSimilarSeries(slug, true);

  return (
    <View className="flex-row flex-wrap justify-between gap-md">
      {items.length === 0 && !isPending ? (
        <EmptyState
          icon={Sparkles}
          title="No similar series"
          description="Could not find similar recommendations."
        />
      ) : (
        items.map((sim) => (
          <View key={sim.id} className="mb-md w-[48%] sm:w-[31%] md:w-[23%]">
            <CoverCard series={sim} onPress={() => router.push(`/series/${sim.slug}`)} />
          </View>
        ))
      )}
    </View>
  );
}
