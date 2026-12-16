import { useQuery } from '@tanstack/react-query';

import { getRankings } from '@manhwa/api/endpoints/rankings';
import { STALE } from '@manhwa/shared/constants/query';
import type { RankingPeriod, RankingTab } from '@manhwa/shared/types/models';

import { queryKeys } from '../query/keys';

export function useRankings(tab: RankingTab, period?: RankingPeriod) {
  const query = useQuery({
    queryKey: queryKeys.rankings(tab, period),
    queryFn: () => getRankings(tab, period),
    staleTime: STALE.rankings,
  });

  return {
    data: query.data ?? null,
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
    isRefetching: query.isRefetching,
    refetch: () => void query.refetch(),
  };
}
