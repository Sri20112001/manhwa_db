import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { listPornhwa } from '@manhwa/api/endpoints/catalogue';
import { getCreator, listCreators, type CreatorSearchParams } from '@manhwa/api/endpoints/creators';
import { STALE } from '@manhwa/shared/constants/query';
import { toCreatorDetail, toCreatorSummary } from '@manhwa/logic/mappers/community';
import { toSeries } from '@manhwa/logic/mappers/pornhwa';

import { queryKeys } from '../query/keys';

export function useCreatorSearch(params: Omit<CreatorSearchParams, 'page' | 'limit'>) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.creators(params),
    staleTime: STALE.catalogue,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const page = await listCreators({ ...params, page: pageParam, limit: 30 });
      return { items: page.data.map(toCreatorSummary), pagination: page.pagination };
    },
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
  });

  return {
    creators: query.data?.pages.flatMap((page) => page.items) ?? [],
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

export function useCreator(id: number) {
  return useQuery({
    queryKey: queryKeys.creator(id),
    queryFn: async () => toCreatorDetail((await getCreator(id)).data),
    enabled: Number.isFinite(id) && id > 0,
    staleTime: STALE.series,
  });
}

/** Series credited to a creator, via /pornhwa?creatorId=. */
export function useCreatorWorks(id: number) {
  const query = useInfiniteQuery({
    queryKey: queryKeys.catalogue({ creatorId: id }),
    enabled: Number.isFinite(id) && id > 0,
    staleTime: STALE.catalogue,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const page = await listPornhwa({
        creatorId: id,
        page: pageParam,
        limit: 30,
        sort: 'release_year',
        order: 'desc',
      });
      return { items: page.data.map(toSeries), pagination: page.pagination };
    },
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
  });

  return {
    series: query.data?.pages.flatMap((page) => page.items) ?? [],
    total: query.data?.pages.at(-1)?.pagination.total ?? null,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    hasNextPage: Boolean(query.hasNextPage),
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: () => void query.fetchNextPage(),
  };
}
