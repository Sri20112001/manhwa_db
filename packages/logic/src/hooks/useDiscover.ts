import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import type { PornhwaDTO } from '@manhwa/api/endpoints/catalogue';
import {
  getNewReleases,
  getRandomPicks,
  getRecentlyUpdated,
  getTopRated,
  getTrending,
} from '@manhwa/api/endpoints/discover';
import type { Paginated } from '@manhwa/api/envelope';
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
import { toSeries } from '@manhwa/logic/mappers/pornhwa';

import { queryKeys } from '../query/keys';

const LIMIT = 20;

export type DiscoverFeed = 'top-rated' | 'trending' | 'new' | 'recently-updated';

export const DISCOVER_FEEDS: Record<
  DiscoverFeed,
  {
    title: string;
    fetchPage: (params: { page: number; limit: number }) => Promise<Paginated<PornhwaDTO>>;
    offline: (limit: number) => Series[];
  }
> = {
  'top-rated': { title: 'Top rated', fetchPage: getTopRated, offline: topRatedOfflineSeries },
  trending: { title: 'Trending now', fetchPage: getTrending, offline: trendingOfflineSeries },
  new: { title: 'New series', fetchPage: getNewReleases, offline: newestOfflineSeries },
  'recently-updated': {
    title: 'Recently updated',
    fetchPage: getRecentlyUpdated,
    offline: recentlyUpdatedOfflineSeries,
  },
};

export function isDiscoverFeed(value: string): value is DiscoverFeed {
  return Object.prototype.hasOwnProperty.call(DISCOVER_FEEDS, value);
}

/** Live feed from the API, falling back to the bundled catalogue when offline. */
async function loadFeed(feed: DiscoverFeed, local: boolean): Promise<Series[]> {
  try {
    const page = await DISCOVER_FEEDS[feed].fetchPage({ page: 1, limit: LIMIT });
    const items = page.data.map(toSeries);
    if (items.length > 0 || !local) return items;
  } catch (error) {
    if (!local) throw error;
  }
  return DISCOVER_FEEDS[feed].offline(LIMIT);
}

async function loadRandom(local: boolean): Promise<Series[]> {
  try {
    const items = (await getRandomPicks({ count: 10 })).data.map(toSeries);
    if (items.length > 0 || !local) return items;
  } catch (error) {
    if (!local) throw error;
  }
  return randomOfflineSeries(10);
}

/** Every page of one discover feed, for the "view all" screen. */
export function useDiscoverFeed(feed: DiscoverFeed) {
  const local = hasOfflineCatalogue();
  const query = useInfiniteQuery({
    queryKey: queryKeys.discover(feed, { mode: 'all' }),
    staleTime: STALE.discover,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      try {
        const page = await DISCOVER_FEEDS[feed].fetchPage({ page: pageParam, limit: 30 });
        return { items: page.data.map(toSeries), hasMore: page.pagination.hasMore, page: pageParam };
      } catch (error) {
        if (!local || pageParam > 1) throw error;
        return { items: DISCOVER_FEEDS[feed].offline(60), hasMore: false, page: pageParam };
      }
    },
    getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
  });

  return {
    title: DISCOVER_FEEDS[feed].title,
    series: query.data?.pages.flatMap((page) => page.items) ?? [],
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    isRefetching: query.isRefetching,
    hasNextPage: Boolean(query.hasNextPage),
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: () => void query.fetchNextPage(),
    refetch: () => void query.refetch(),
  };
}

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
    queryFn: () => loadFeed('top-rated', local),
    staleTime: STALE.discover,
  });

  const trending = useQuery({
    queryKey: queryKeys.discover('trending', { limit: LIMIT }),
    queryFn: () => loadFeed('trending', local),
    staleTime: STALE.discover,
  });

  const recent = useQuery({
    queryKey: queryKeys.discover('recently-updated', { limit: LIMIT }),
    queryFn: () => loadFeed('recently-updated', local),
    staleTime: STALE.discover,
  });

  const fresh = useQuery({
    queryKey: queryKeys.discover('new', { limit: LIMIT }),
    queryFn: () => loadFeed('new', local),
    staleTime: STALE.discover,
  });

  const random = useQuery({
    queryKey: queryKeys.discover('random', { count: 10 }),
    queryFn: () => loadRandom(local),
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
      isPending: topRated.isPending,
      isError: topRated.isError,
      refetch: () => void topRated.refetch(),
    },
    {
      key: 'trending',
      title: 'Trending now',
      data: trending.data ?? [],
      isPending: trending.isPending,
      isError: trending.isError,
      refetch: () => void trending.refetch(),
    },
    {
      key: 'new',
      title: 'New series',
      data: fresh.data ?? [],
      isPending: fresh.isPending,
      isError: fresh.isError,
      refetch: () => void fresh.refetch(),
    },
    {
      key: 'recently-updated',
      title: 'Recently updated',
      data: recent.data ?? [],
      isPending: recent.isPending,
      isError: recent.isError,
      refetch: () => void recent.refetch(),
    },
  ];

  return {
    sections,
    random: random.data ?? [],
    isRandomPending: random.isPending,
    shuffleRandom: () => random.refetch(),
    stats: stats.data ?? null,
    isStatsPending: stats.isPending && !stats.data,
    isPending: sections.every((section) => section.isPending),
    isError: sections.every((section) => section.isError),
    error: topRated.error ?? trending.error ?? fresh.error ?? recent.error,
    refetch: async () => {
      await Promise.allSettled([
        topRated.refetch(),
        trending.refetch(),
        fresh.refetch(),
        recent.refetch(),
        random.refetch(),
        stats.refetch(),
      ]);
    },
  };
}
