import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { getTierList, listTierLists } from '@manhwa/api/endpoints/tierLists';
import { STALE } from '@manhwa/shared/constants/query';

import { queryKeys } from '../query/keys';

export function useTierLists() {
  const query = useInfiniteQuery({
    queryKey: queryKeys.tierLists,
    staleTime: STALE.tierLists,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => listTierLists(pageParam),
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.page + 1 : undefined),
  });

  const lists = query.data?.pages.flatMap((page) => page.lists) ?? [];
  const total = query.data?.pages[0]?.total ?? lists.length;

  return {
    lists,
    total,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: () => void query.refetch(),
    hasNextPage: Boolean(query.hasNextPage),
    fetchNextPage: () => void query.fetchNextPage(),
    isFetchingNextPage: query.isFetchingNextPage,
    isRefetching: query.isRefetching,
  };
}

export function useTierListDetail(username: string, slug: string) {
  const query = useQuery({
    queryKey: queryKeys.tierList(username, slug),
    queryFn: () => getTierList(username, slug),
    enabled: username.length > 0 && slug.length > 0,
    staleTime: STALE.tierList,
  });

  return {
    list: query.data ?? null,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    isRefetching: query.isRefetching,
    refetch: () => void query.refetch(),
  };
}
