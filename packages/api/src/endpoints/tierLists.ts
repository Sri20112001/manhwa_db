import type { TierListDetail, TierListPage } from '@manhwa/shared/types/models';

import { fetchSiteHtml, fetchSiteJson } from '../scrape/client';
import {
  parseTierListDetail,
  parseTierListsApiResponse,
  parseTierListsIndex,
} from '../scrape/rankings';

export const TIER_LIST_PAGE_SIZE = 24;

export async function listTierLists(page = 1): Promise<TierListPage> {
  if (page <= 1) {
    const html = await fetchSiteHtml('/tier-lists', 'the tier lists');
    return parseTierListsIndex(html, 1);
  }

  // The SSR /tier-lists page always renders the first batch regardless of
  // query params, so subsequent pages come from the site's public list JSON.
  const offset = (page - 1) * TIER_LIST_PAGE_SIZE;
  const payload = await fetchSiteJson(
    `/api/tier-lists?offset=${offset}&limit=${TIER_LIST_PAGE_SIZE}`,
    'the tier lists',
  );
  return parseTierListsApiResponse(payload, page, TIER_LIST_PAGE_SIZE);
}

export async function getTierList(username: string, slug: string): Promise<TierListDetail> {
  const path = `/tier-lists/${encodeURIComponent(username)}/${encodeURIComponent(slug)}`;
  const html = await fetchSiteHtml(path, 'the tier list');
  return parseTierListDetail(html);
}
