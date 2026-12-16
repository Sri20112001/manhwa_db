import { useQuery } from '@tanstack/react-query';

import { listTags } from '@manhwa/api/endpoints/tags';
import { getCatalogueGenreTags, hasOfflineCatalogue } from '@manhwa/logic/offlineCatalogue';
import { STALE } from '@manhwa/shared/constants/query';

import { queryKeys } from '../query/keys';

/**
 * Genre tags bundled with the offline catalogue, with a live API lookup when
 * no bundled index is available so the filter sheet never drifts from the
 * catalogue when new genres are added server-side.
 */
export function useGenreTags() {
  const bundled = hasOfflineCatalogue() ? getCatalogueGenreTags() : [];
  const query = useQuery({
    queryKey: queryKeys.tags,
    queryFn: async () => {
      try {
        const response = await listTags();
        if (response.data.genre.length > 0) return response.data.genre;
      } catch {
        // fall through to bundled tags
      }
      return bundled;
    },
    initialData: bundled.length > 0 ? bundled : undefined,
    staleTime: STALE.tags,
  });

  return {
    tags: query.data ?? bundled,
    isPending: bundled.length === 0 && query.isPending,
  };
}
