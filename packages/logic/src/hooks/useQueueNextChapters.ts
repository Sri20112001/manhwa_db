import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { getPornhwaChapters } from '@manhwa/api/endpoints/catalogue';
import { enqueueChapters, pickNextChapters } from '@manhwa/logic/downloads/queue';

/** Pages of 100 chapter numbers are enough to find the next few without loading huge lists twice. */
const PAGE_SIZE = 100;
const MAX_PAGES = 30;

/** Chapter numbers of a series after `from`, loading more pages until `count` are found. */
async function findNextChapters(slug: string, from: number | null, count: number): Promise<number[]> {
  const numbers: number[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await getPornhwaChapters(slug, { page, limit: PAGE_SIZE });
    numbers.push(...result.data.map((chapter) => chapter.chapterStart ?? NaN));
    const picked = pickNextChapters(numbers, from, count);
    if (picked.length >= count || !result.pagination.hasMore) return picked;
  }
  return pickNextChapters(numbers, from, count);
}

/**
 * Queues the next few chapters of a series for offline reading. Resolves with how many chapters
 * were added (chapters already downloaded or queued are skipped).
 */
export function useQueueNextChapters(slug: string, seriesTitle: string) {
  const queryClient = useQueryClient();
  return useCallback(
    async (from: number | null, count: number) => {
      const chapters = await queryClient.fetchQuery({
        queryKey: ['download-next', slug, from, count],
        queryFn: () => findNextChapters(slug, from, count),
        staleTime: 5 * 60 * 1000,
      });
      return { found: chapters.length, added: enqueueChapters(slug, seriesTitle, chapters) };
    },
    [queryClient, seriesTitle, slug],
  );
}
