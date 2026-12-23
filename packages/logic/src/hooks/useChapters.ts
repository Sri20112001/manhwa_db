import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';

import { getPornhwaChapters } from '@manhwa/api/endpoints/catalogue';
import { getChapter } from '@manhwa/api/endpoints/characters';
import type { Paginated } from '@manhwa/api/envelope';
import {
  getChapterTags,
  getChaptersByTag,
  searchChapters,
  type ChapterSearchHitDTO,
  type ChapterSearchParams,
} from '@manhwa/api/endpoints/search';
import { STALE } from '@manhwa/shared/constants/query';
import { toChapter } from '@manhwa/logic/mappers/chapter';
import { toChapterDetail, toChapterHit, toChapterTag } from '@manhwa/logic/mappers/community';
import type { ChapterHit } from '@manhwa/shared/types/models';

import { queryKeys } from '../query/keys';

export function useChapters(slug: string, pornhwaId = 0) {
  const queryClient = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: queryKeys.seriesChapters(slug),
    enabled: slug.length > 0,
    staleTime: STALE.chapters,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const page = await getPornhwaChapters(slug, { page: pageParam, limit: 50 });
      return {
        items: page.data.map((dto) => toChapter(dto, pornhwaId)),
        pagination: page.pagination,
      };
    },
    getNextPageParam: (last) => (last.pagination.hasMore ? last.pagination.page + 1 : undefined),
  });

  const chapters = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages.at(-1)?.pagination.total || chapters.length;

  /** Loads every remaining page, so long series show their full chapter list. */
  const fetchAll = async () => {
    const key = queryKeys.seriesChapters(slug);
    for (let guard = 0; guard < 100; guard += 1) {
      const data = queryClient.getQueryData<{
        pages: { pagination: { hasMore: boolean } }[];
      }>(key);
      const last = data?.pages[data.pages.length - 1];
      if (!last?.pagination.hasMore) break;
      try {
        await query.fetchNextPage();
      } catch {
        // Stop on a network error; the loaded chapters stay on screen.
        break;
      }
    }
  };

  return {
    chapters,
    total,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    hasNextPage: Boolean(query.hasNextPage),
    fetchNextPage: () => void query.fetchNextPage(),
    fetchAll,
    isFetchingNextPage: query.isFetchingNextPage,
    refetch: () => void query.refetch(),
  };
}

export function useChapter(id: number) {
  return useQuery({
    queryKey: queryKeys.chapter(id),
    queryFn: async () => toChapterDetail((await getChapter(id)).data),
    enabled: Number.isFinite(id) && id > 0,
    staleTime: STALE.chapters,
  });
}

/** Chapter tags with how many chapters carry each one, most used first. */
export function useChapterTags() {
  return useQuery({
    queryKey: queryKeys.chapterTags,
    queryFn: async () =>
      (await getChapterTags()).data
        .map(toChapterTag)
        .filter((tag) => tag.name.length > 0)
        .sort((a, b) => b.count - a.count),
    staleTime: STALE.tags,
  });
}

function chapterHitPages(
  key: readonly unknown[],
  enabled: boolean,
  fetchPage: (page: number) => Promise<Paginated<ChapterSearchHitDTO>>,
) {
  return {
    queryKey: key,
    enabled,
    staleTime: STALE.search,
    initialPageParam: 1,
    queryFn: async ({ pageParam }: { pageParam: number }) => {
      const page = await fetchPage(pageParam);
      return { items: page.data.map(toChapterHit), pagination: page.pagination };
    },
    getNextPageParam: (last: { pagination: { hasMore: boolean; page: number } }) =>
      last.pagination.hasMore ? last.pagination.page + 1 : undefined,
  };
}

interface HitPages {
  data?: { pages: { items: ChapterHit[]; pagination: { total: number } }[] };
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  isRefetching: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => Promise<unknown>;
  refetch: () => Promise<unknown>;
}

function hitResult(query: HitPages) {
  const pages = query.data?.pages ?? [];
  return {
    hits: pages.flatMap((page) => page.items),
    total: pages.at(-1)?.pagination.total ?? null,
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

/** Chapters carrying one tag (GET /chapters/tag/{tag}). */
export function useChaptersByTag(tag: string, enabled = true) {
  const query = useInfiniteQuery(
    chapterHitPages(queryKeys.chapterSearch({ tag }), enabled && tag.length > 0, (page) =>
      getChaptersByTag(tag, { page, limit: 20 }),
    ),
  );
  return hitResult(query);
}

/** Chapter search across tags, character tags, status and rating (GET /chapters/search). */
export function useChapterSearch(params: Omit<ChapterSearchParams, 'page' | 'limit'>, enabled = true) {
  const query = useInfiniteQuery(
    chapterHitPages(queryKeys.chapterSearch({ ...params, mode: 'search' }), enabled, (page) =>
      searchChapters({ ...params, page, limit: 20 }),
    ),
  );
  return hitResult(query);
}
