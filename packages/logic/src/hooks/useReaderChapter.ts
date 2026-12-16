import { useQuery, type QueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';

import {
  fetchReaderChapter,
  isReaderFormatError,
  type ReaderChapterDetail,
} from '@manhwa/api/endpoints/reader';
import { getDownloadedChapter } from '@manhwa/logic/downloads';
import { queryKeys } from '@manhwa/logic/query/keys';
import { STALE } from '@manhwa/shared/constants/query';

/** Reads a chapter from the device when it was downloaded, else from the reader site. */
async function loadChapter(
  slug: string,
  chapter: number | string,
  signal?: AbortSignal,
): Promise<ReaderChapterDetail> {
  const local = await getDownloadedChapter(slug, chapter);
  if (local) return local;
  return fetchReaderChapter(slug, chapter, signal);
}

export function useReaderChapter(slug: string, chapter: number | string) {
  const query = useQuery<ReaderChapterDetail, Error>({
    queryKey: queryKeys.readerChapter(slug, chapter),
    queryFn: ({ signal }) => loadChapter(slug, chapter, signal),
    enabled: Boolean(slug && chapter !== undefined && chapter !== ''),
    staleTime: STALE.reader,
    retry: (failureCount, error) => {
      // A missing chapter or a changed page format will not fix itself.
      if ('status' in error && error.status === 404) return false;
      if (isReaderFormatError(error)) return false;
      return failureCount < 2;
    },
  });

  return {
    chapterDetail: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

const PREFETCH_PAGES = 3;

/**
 * Loads a chapter's details in the background and warms the image cache
 * with its first pages, so opening it next feels instant.
 */
export async function prefetchReaderChapter(
  queryClient: QueryClient,
  slug: string,
  chapter: number,
): Promise<void> {
  try {
    await queryClient.prefetchQuery({
      queryKey: queryKeys.readerChapter(slug, chapter),
      queryFn: ({ signal }) => loadChapter(slug, chapter, signal),
      staleTime: STALE.reader,
    });
    const detail = queryClient.getQueryData<ReaderChapterDetail>(
      queryKeys.readerChapter(slug, chapter),
    );
    const urls = detail?.pages.slice(0, PREFETCH_PAGES).map((page) => page.url) ?? [];
    if (urls.length > 0) await Image.prefetch(urls, 'memory-disk');
  } catch {
    // Prefetching is best effort.
  }
}
