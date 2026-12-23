import { useInfiniteQuery, useQueries } from '@tanstack/react-query';

import type { PornhwaDTO } from '@manhwa/api/endpoints/catalogue';
import {
  getNewReleases,
  getRecentlyUpdated,
  getTopRated,
  getTrending,
} from '@manhwa/api/endpoints/discover';
import type { Paginated } from '@manhwa/api/envelope';
import {
  hasOfflineCatalogue,
  newestOfflineSeries,
  recentlyUpdatedOfflineSeries,
  topRatedOfflineSeries,
  trendingOfflineSeries,
} from '@manhwa/logic/offlineCatalogue';
import { STALE } from '@manhwa/shared/constants/query';
import type { Series } from '@manhwa/shared/types/models';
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
  key: DiscoverFeed;
  title: string;
  data: Series[];
  isPending: boolean;
  isError: boolean;
  error: Error | null;
}

/** The first page of each requested feed, in the order given. */
export function useDiscoverSections(feeds: readonly DiscoverFeed[], enabled = true) {
  const local = hasOfflineCatalogue();
  const queries = useQueries({
    queries: feeds.map((feed) => ({
      queryKey: queryKeys.discover(feed, { limit: LIMIT }),
      queryFn: () => loadFeed(feed, local),
      staleTime: STALE.discover,
      enabled,
    })),
  });

  const sections: DiscoverSection[] = feeds.map((feed, index) => {
    const query = queries[index]!;
    return {
      key: feed,
      title: DISCOVER_FEEDS[feed].title,
      data: query.data ?? [],
      isPending: query.isPending,
      isError: query.isError,
      error: query.error,
    };
  });

  return {
    sections,
    refetch: async () => {
      await Promise.allSettled(queries.map((query) => query.refetch()));
    },
  };
}
