import { searchGlobal } from '@manhwa/api/endpoints/search';
import type { SearchEnvelope } from '@manhwa/api/envelope';
import { toSeriesFromHit } from '@manhwa/logic/mappers/pornhwa';
import {
  hasOfflineCatalogue,
  searchOfflineCatalogue,
} from '@manhwa/logic/offlineCatalogue';
import type { Series } from '@manhwa/shared/types/models';

export interface SearchCharacterResult {
  id: number;
  name: string;
  image: string | null;
  seriesTitle: string | null;
  seriesSlug: string | null;
}

export interface ResolvedSearchPage {
  items: (Series | SearchCharacterResult)[];
  total: number;
  hasMore: boolean;
  page: number;
  nextPage: number | null;
}

export async function resolveSearch(
  query: string,
  segment: 'series' | 'characters',
  page: number,
): Promise<ResolvedSearchPage> {
  if (hasOfflineCatalogue()) {
    const local = searchOfflineCatalogue(query, segment, page, 20);
    return {
      items: local.items,
      total: local.total,
      hasMore: local.hasMore,
      page: local.page,
      nextPage: local.nextPage,
    };
  }

  const envelope: SearchEnvelope = await searchGlobal({
    q: query,
    type: segment === 'series' ? 'pornhwa' : 'character',
    page,
    limit: 20,
  });

  if (segment === 'series') {
    const items = (envelope.data.pornhwa ?? []).map((hit) => toSeriesFromHit(hit));
    const pagination = envelope.pagination.pornhwa;
    return {
      items,
      total: pagination?.total ?? items.length,
      hasMore: pagination?.hasMore ?? false,
      page,
      nextPage: pagination?.hasMore ? page + 1 : null,
    };
  }

  const items: SearchCharacterResult[] = (envelope.data.characters ?? []).map((hit) => ({
    id: hit.id,
    name: hit.name,
    image: hit.image,
    seriesTitle: hit.pornhwaTitle,
    seriesSlug: hit.pornhwaSlug,
  }));
  const pagination = envelope.pagination.characters;
  return {
    items,
    total: pagination?.total ?? items.length,
    hasMore: pagination?.hasMore ?? false,
    page,
    nextPage: pagination?.hasMore ? page + 1 : null,
  };
}
