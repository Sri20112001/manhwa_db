import { useInfiniteQuery } from '@tanstack/react-query';

import { listCharacters } from '@manhwa/api/endpoints/characters';
import { toCharacter } from '@manhwa/logic/mappers/character';
import {
  browseOfflineCharacters,
  hasOfflineCatalogue,
} from '@manhwa/logic/offlineCatalogue';
import { STALE } from '@manhwa/shared/constants/query';

import { queryKeys } from '../query/keys';

export type CharacterSort = 'name' | 'role';
export type CharacterOrder = 'asc' | 'desc';

export interface CharacterBrowseOptions {
  sort?: CharacterSort;
  order?: CharacterOrder;
  limit?: number;
}

export function useBrowseCharacters(enabled = true, options: CharacterBrowseOptions = {}) {
  const limit = options.limit ?? 24;
  const sort = options.sort ?? 'name';
  const order = options.order ?? 'asc';
  const params = { limit, sort, order };

  const query = useInfiniteQuery({
    queryKey: queryKeys.characters(params),
    enabled,
    staleTime: hasOfflineCatalogue() ? Infinity : STALE.characters,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      if (hasOfflineCatalogue()) {
        const page = browseOfflineCharacters({
          page: pageParam,
          limit,
          sort,
          order,
        });
        const totalPages = Math.max(1, Math.ceil(page.total / page.limit));
        return {
          items: page.items,
          pagination: {
            page: page.page,
            limit: page.limit,
            total: page.total,
            totalPages,
            hasMore: page.hasMore,
            nextUrl: null,
            prevUrl: null,
            firstUrl: '',
            lastUrl: '',
            truncated: false,
          },
        };
      }

      const page = await listCharacters({ ...params, page: pageParam });
      return {
        items: page.data.map((dto) => toCharacter(dto)),
        pagination: page.pagination,
      };
    },
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore ? lastPage.pagination.page + 1 : undefined,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.pagination.total ?? 0;

  return {
    items,
    total,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    refetch: () => void query.refetch(),
    fetchNextPage: () => void query.fetchNextPage(),
    hasNextPage: Boolean(query.hasNextPage),
    isFetchingNextPage: query.isFetchingNextPage,
    isRefetching: query.isRefetching,
  };
}
