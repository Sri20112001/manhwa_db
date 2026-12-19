import { useQuery } from '@tanstack/react-query';

import { getAvailableTags, listTagsByType } from '@manhwa/api/endpoints/tags';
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
    queryKey: queryKeys.tagsByType('genre'),
    queryFn: async () => {
      try {
        const response = await listTagsByType('genre');
        if (response.data.length > 0) return response.data;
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

interface AvailableGenreTagsInput {
  selected: string[];
  tagMode: 'any' | 'all';
  /** One publication status; the endpoint takes a single value. */
  status?: string;
}

/**
 * Genre tags that still match something once `selected` is applied in "all"
 * mode (GET /tags/available). Returns null when no narrowing applies, so the
 * caller keeps showing the full list.
 */
export function useAvailableGenreTags({ selected, tagMode, status }: AvailableGenreTagsInput) {
  const active = tagMode === 'all' && selected.length > 0;
  const selectedTags = [...selected].sort().join(',');
  const query = useQuery({
    queryKey: queryKeys.availableTags({ type: 'genre', selectedTags, tagMode, status }),
    queryFn: async () =>
      (
        await getAvailableTags({
          type: 'genre',
          selectedTags,
          tagMode,
          ...(status ? { status } : {}),
        })
      ).data,
    enabled: active,
    staleTime: STALE.tags,
    placeholderData: (previous) => previous,
  });

  return active && query.data ? query.data : null;
}
