import { useInfiniteQuery } from '@tanstack/react-query';

import { listReviews } from '@manhwa/api/endpoints/reviews';
import { STALE } from '@manhwa/shared/constants/query';
import { toFeedReview } from '@manhwa/logic/mappers/community';

import { queryKeys } from '../query/keys';

/** Newest community reviews across the whole catalogue (GET /reviews). */
export function useReviewsFeed() {
  const query = useInfiniteQuery({
    queryKey: queryKeys.reviewsFeed({}),
    staleTime: STALE.activity,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const page = await listReviews({ page: pageParam, limit: 20 });
      return { items: page.data.map(toFeedReview), pagination: page.pagination };
    },
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
  });

  return {
    reviews: query.data?.pages.flatMap((page) => page.items) ?? [],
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
