import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';

import { getRandomPicks } from '@manhwa/api/endpoints/discover';
import { toSeries } from '@manhwa/logic/mappers/pornhwa';
import { randomOfflineSeries } from '@manhwa/logic/offlineCatalogue';
import type { Series } from '@manhwa/shared/types/models';

export interface UseRandomPicksOptions {
  count?: number;
  orientation?: 'yaoi' | 'yuri';
}

export function useRandomSeries() {
  const router = useRouter();
  const [isPickingRandom] = useState(false);

  /**
   * Fetches random series candidates based on optional filters.
   */
  const fetchRandom = useCallback(async (options: UseRandomPicksOptions = {}): Promise<Series[]> => {
    const params: Record<string, string | number> = {
      count: options.count ?? 10,
    };
    if (options.orientation) {
      params.orientation = options.orientation;
    }

    try {
      const res = await getRandomPicks(params);
      const items = res.data.map(toSeries);
      if (items.length > 0) return items;
    } catch {
      // fall back to the bundled catalogue
    }
    return randomOfflineSeries(options.count ?? 10, options.orientation ?? null);
  }, []);

  /**
   * Opens the Random Pick preview screen where the user can inspect,
   * refetch, or open the fetched series.
   */
  const surpriseMe = useCallback(
    (orientation?: 'yaoi' | 'yuri') => {
      if (orientation) {
        router.push(`/random?orientation=${orientation}` as never);
      } else {
        router.push('/random' as never);
      }
    },
    [router],
  );

  return {
    fetchRandom,
    surpriseMe,
    isPickingRandom,
  };
}
