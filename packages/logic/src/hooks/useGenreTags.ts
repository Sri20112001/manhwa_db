import { useQuery } from '@tanstack/react-query';

import { listTags } from '@manhwa/api/endpoints/tags';
import { STALE } from '@manhwa/shared/constants/query';

import { queryKeys } from '../query/keys';

/**
 * Genre tags come from the API so the filter sheet never drifts from the
 * catalogue when new genres are added server-side.
 */
export function useGenreTags() {
  const query = useQuery({
    queryKey: queryKeys.tags,
    queryFn: async () => (await listTags()).data.genre,
    staleTime: STALE.tags,
  });

  return {
    tags: query.data ?? [],
    isPending: query.isPending,
  };
}
