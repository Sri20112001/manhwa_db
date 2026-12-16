import { useQuery } from '@tanstack/react-query';

import { getStats } from '@manhwa/api/endpoints/stats';
import {
  getOfflineCatalogueStats,
  hasOfflineCatalogue,
  newestOfflineSeries,
  randomOfflineSeries,
  recentlyUpdatedOfflineSeries,
  topRatedOfflineSeries,
  trendingOfflineSeries,
} from '@manhwa/logic/offlineCatalogue';
import { STALE } from '@manhwa/shared/constants/query';
import type { Series } from '@manhwa/shared/types/models';
import { toCatalogueStats } from '@manhwa/logic/mappers/stats';

import { queryKeys } from '../query/keys';

const LIMIT = 20;

export interface DiscoverSection {
  key: string;
  title: string;
  data: Series[];
  isPending: boolean;
  isError: boolean;
  refetch: () => void;
}

export function useDiscover() {
  const local = hasOfflineCatalogue();

  const topRated = useQuery({
    queryKey: queryKeys.discover('top-rated', { limit: LIMIT }),
    queryFn: async () => topRatedOfflineSeries(LIMIT),
    enabled: local,
    staleTime: STALE.discover,
  });

  const trending = useQuery({
    queryKey: queryKeys.discover('trending', { limit: LIMIT }),
    queryFn: async () => trendingOfflineSeries(LIMIT),
    enabled: local,
    staleTime: STALE.discover,
  });

  const recent = useQuery({
    queryKey: queryKeys.discover('recently-updated', { limit: LIMIT }),
    queryFn: async () => recentlyUpdatedOfflineSeries(LIMIT),
    enabled: local,
    staleTime: STALE.discover,
  });

  const fresh = useQuery({
    queryKey: queryKeys.discover('new', { limit: LIMIT }),
    queryFn: async () => newestOfflineSeries(LIMIT),
    enabled: local,
    staleTime: STALE.discover,
  });

  const random = useQuery({
    queryKey: queryKeys.discover('random', { count: 10 }),
    queryFn: async () => randomOfflineSeries(10),
    enabled: local,
    staleTime: 0,
  });

  const stats = useQuery({
    queryKey: queryKeys.stats,
    queryFn: async () => {
      try {
        return toCatalogueStats((await getStats()).data);
      } catch {
        return getOfflineCatalogueStats();
      }
    },
    placeholderData: getOfflineCatalogueStats(),
    staleTime: STALE.stats,
  });

  const sections: DiscoverSection[] = [
    {
      key: 'top-rated',
      title: 'Top rated',
      data: topRated.data ?? [],
      isPending: local && topRated.isPending,
      isError: local && topRated.isError,
      refetch: () => void topRated.refetch(),
    },
    {
      key: 'trending',
      title: 'Trending now',
      data: trending.data ?? [],
      isPending: local && trending.isPending,
      isError: local && trending.isError,
      refetch: () => void trending.refetch(),
    },
    {
      key: 'new',
      title: 'Fresh arrivals',
      data: fresh.data ?? [],
      isPending: local && fresh.isPending,
      isError: local && fresh.isError,
      refetch: () => void fresh.refetch(),
    },
    {
      key: 'recently-updated',
      title: 'Recently updated',
      data: recent.data ?? [],
      isPending: local && recent.isPending,
      isError: local && recent.isError,
      refetch: () => void recent.refetch(),
    },
  ];

  return {
    sections,
    random: random.data ?? [],
    isRandomPending: local && random.isPending,
    shuffleRandom: () => void random.refetch(),
    stats: stats.data ?? null,
    isStatsPending: stats.isPending && !stats.data,
    isPending: sections.every((section) => section.isPending),
    isError: sections.every((section) => section.isError),
    refetch: () => {
      void topRated.refetch();
      void trending.refetch();
      void fresh.refetch();
      void recent.refetch();
      void random.refetch();
      void stats.refetch();
    },
  };
}
