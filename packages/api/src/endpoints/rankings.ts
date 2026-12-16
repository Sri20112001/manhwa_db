import type { RankingsData, RankingPeriod, RankingTab } from '@manhwa/shared/types/models';

import { fetchSiteHtml } from '../scrape/client';
import { parseRankingsPage } from '../scrape/rankings';

function rankingPath(tab: RankingTab, period?: RankingPeriod): string {
  switch (tab) {
    case 'characters':
      return '/rankings/characters';
    case 'toptoon':
      if (period === 'monthly' || period === 'yearly') {
        return `/rankings/toptoon?period=${period}`;
      }
      return '/rankings/toptoon';
    case 'lezhin':
      return '/rankings/lezhin';
    default:
      return '/rankings';
  }
}

export async function getRankings(
  tab: RankingTab,
  period?: RankingPeriod,
): Promise<RankingsData> {
  const html = await fetchSiteHtml(rankingPath(tab, period), 'the rankings');
  return parseRankingsPage(html, tab);
}
