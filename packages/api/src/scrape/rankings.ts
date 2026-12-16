import type {
  RankingCharacterEntry,
  RankingSeriesEntry,
  RankingsData,
  RankingTab,
  RankingTabLink,
  SeriesReference,
  TierListCollaborator,
  TierListDetail,
  TierListItem,
  TierListPage,
  TierListSummary,
} from '@manhwa/shared/types/models';

import {
  decodeNextFlight,
  extractBalanced,
  extractFlightArray,
  extractFlightValue,
  parseFlightJson,
  parseFlightString,
} from './flight';

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === 'string');
}

function asStatus(value: unknown): SeriesReference['status'] {
  if (value === 'On Going' || value === 'Completed' || value === 'Hiatus') return value;
  return null;
}

function asRole(value: unknown): 'Main' | 'Supporting' | null {
  if (value === 'Main' || value === 'Supporting') return value;
  return null;
}

const DEFAULT_TITLES: Record<RankingTab, string> = {
  pornhwa: 'Top Rated Pornhwa',
  characters: 'Top Characters',
  toptoon: 'Toptoon Rankings',
  lezhin: 'Lezhin Rankings',
};

function readTitleAndDescription(flight: string, tab: RankingTab): {
  title: string;
  description: string;
} {
  const match =
    /"title":"((?:[^"\\]|\\.)*)","description":"((?:[^"\\]|\\.)*)"/.exec(flight);
  if (!match) return { title: DEFAULT_TITLES[tab], description: '' };
  const title = parseFlightString(match[1] ?? '').trim();
  const description = parseFlightString(match[2] ?? '').trim();
  return {
    title: title || DEFAULT_TITLES[tab],
    description,
  };
}

function parseSeriesRows(flight: string): RankingSeriesEntry[] {
  const entries: RankingSeriesEntry[] = [];
  const seen = new Set<string>();
  const marker = '"pornhwa":';
  let cursor = 0;

  while (cursor < flight.length) {
    const markerIndex = flight.indexOf(marker, cursor);
    if (markerIndex === -1) break;
    cursor = markerIndex + marker.length;

    const objectStart = flight.indexOf('{', markerIndex + marker.length);
    if (objectStart === -1) break;
    if (flight.slice(markerIndex + marker.length, objectStart).trim() !== '') continue;

    const objectRaw = extractBalanced(flight, objectStart);
    if (!objectRaw) {
      cursor = objectStart + 1;
      continue;
    }

    const after = flight.slice(objectStart + objectRaw.length);
    const rest =
      /^\s*,\s*"rank":(\d+)(?:\s*,\s*"averageRating":(null|-?[\d.]+))?(?:\s*,\s*"totalRatings":(null|\d+))?/.exec(
        after,
      );
    if (!rest) continue;

    let dto: Record<string, unknown>;
    try {
      dto = parseFlightJson<Record<string, unknown>>(objectRaw);
    } catch {
      continue;
    }

    const id = asNumber(dto.id);
    const slug = asString(dto.slug);
    if (id == null || !slug) continue;

    const rank = Number(rest[1]);
    const key = `${rank}:${id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const averageRating =
      rest[2] != null && rest[2] !== 'null' ? asNumber(rest[2]) : asNumber(dto.averageRating);
    const totalRatings =
      rest[3] != null && rest[3] !== 'null' ? asNumber(rest[3]) : asNumber(dto.totalRatings);

    entries.push({
      rank,
      averageRating,
      totalRatings,
      series: {
        id,
        title: asString(dto.title) ?? 'Untitled',
        slug,
        coverImage: asString(dto.coverImage),
        status: asStatus(dto.status),
        genreTags: asStringArray(dto.genreTags),
        totalChapters: asNumber(dto.totalChapters),
      },
    });
  }

  return entries.sort((a, b) => a.rank - b.rank);
}

function parseCharacterRows(flight: string): RankingCharacterEntry[] {
  const entries: RankingCharacterEntry[] = [];
  const seen = new Set<string>();
  const rowRe = /"rank":(\d+),"priority":(?:true|false)\}/g;
  let match: RegExpExecArray | null;

  while ((match = rowRe.exec(flight))) {
    const rank = Number(match[1]);
    const objectEnd = match.index + match[0].length;
    const objectStart = flight.lastIndexOf('{"id":', match.index);
    if (objectStart === -1) continue;

    const raw = flight.slice(objectStart, objectEnd);
    if (!raw.startsWith('{"id":') || !raw.endsWith('}')) continue;

    let dto: Record<string, unknown>;
    try {
      dto = parseFlightJson<Record<string, unknown>>(raw);
    } catch {
      continue;
    }

    const id = asNumber(dto.id);
    const name = asString(dto.name);
    if (id == null || !name) continue;
    if (asNumber(dto.rank) != null && asNumber(dto.rank) !== rank) continue;

    const key = `${rank}:${id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    entries.push({
      rank,
      id,
      name,
      image: asString(dto.image),
      seriesTitle: asString(dto.pornhwaTitle),
      role: asRole(dto.role),
      averageRating: asNumber(dto.averageRating),
      totalRatings: asNumber(dto.totalRatings),
    });
  }

  return entries.sort((a, b) => a.rank - b.rank);
}

export function parseRankingsPage(html: string, tab: RankingTab): RankingsData {
  const flight = decodeNextFlight(html);
  const tabs = extractFlightArray<RankingTabLink>(flight, '"tabs":') ?? [];
  const periodTabs = extractFlightArray<RankingTabLink>(flight, '"periodTabs":') ?? [];
  const { title, description } = readTitleAndDescription(flight, tab);

  const series = tab === 'characters' ? [] : parseSeriesRows(flight);
  const characters = tab === 'characters' ? parseCharacterRows(flight) : [];

  return {
    tab,
    title,
    description,
    tabs: tabs.map((entry) => ({
      href: typeof entry.href === 'string' ? entry.href : '',
      label: typeof entry.label === 'string' ? entry.label : '',
      isActive: Boolean(entry.isActive),
    })),
    periodTabs: periodTabs.map((entry) => ({
      href: typeof entry.href === 'string' ? entry.href : '',
      label: typeof entry.label === 'string' ? entry.label : '',
      isActive: Boolean(entry.isActive),
    })),
    series,
    characters,
  };
}

function toTierListSummary(raw: Record<string, unknown>): TierListSummary {
  return {
    id: asNumber(raw.id) ?? 0,
    userId: asString(raw.userId) ?? '',
    username: asString(raw.username) ?? 'Unknown',
    avatarImage: asString(raw.avatarImage),
    slug: asString(raw.slug) ?? '',
    title: asString(raw.title) ?? 'Untitled tier list',
    description: asString(raw.description),
    isPublic: raw.isPublic !== false,
    likeCount: asNumber(raw.likeCount) ?? 0,
    itemCount: asNumber(raw.itemCount) ?? 0,
    coverImages: asStringArray(raw.coverImages),
    createdAt: asString(raw.createdAt) ?? '',
    updatedAt: asString(raw.updatedAt) ?? '',
    userHasLiked: Boolean(raw.userHasLiked),
  };
}

export function parseTierListsIndex(html: string, page = 1): TierListPage {
  const flight = decodeNextFlight(html);
  const trending = extractFlightValue<{
    lists?: unknown[];
    total?: unknown;
    hasMore?: unknown;
  }>(flight, '"initialTrending":');

  if (!trending || !Array.isArray(trending.lists)) {
    throw new Error('Could not find tier lists in the page data.');
  }

  const lists = trending.lists
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
    .map(toTierListSummary);
  const total = asNumber(trending.total) ?? lists.length;
  const hasMore =
    typeof trending.hasMore === 'boolean' ? trending.hasMore : page * lists.length < total;

  return { lists, total, hasMore, page };
}

function toTierListItem(raw: unknown, fallbackPosition: number): TierListItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const characterId = asNumber(item.characterId ?? item.id);
  const name = asString(item.name);
  if (characterId == null || !name) return null;

  return {
    id: asNumber(item.id) ?? 0,
    characterId,
    name,
    image: asString(item.image),
    role: asString(item.role),
    tier: (asString(item.tier) ?? 'unranked').toLowerCase(),
    position: asNumber(item.position) ?? fallbackPosition,
    pornhwaId: asNumber(item.pornhwaId),
    pornhwaTitle: asString(item.pornhwaTitle),
    pornhwaSlug: asString(item.pornhwaSlug),
    pornhwaListing: asString(item.pornhwaListing),
    addedAt: asString(item.addedAt) ?? '',
  };
}

function toCollaborator(raw: unknown): TierListCollaborator | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Record<string, unknown>;
  const username = asString(entry.username);
  if (!username) return null;
  return {
    uid: asString(entry.uid) ?? asString(entry.userId) ?? '',
    username,
    avatarImage: asString(entry.avatarImage),
  };
}

export function parseTierListDetail(html: string): TierListDetail {
  const flight = decodeNextFlight(html);
  const value = extractFlightValue<Record<string, unknown>>(
    flight,
    '"initialData":{"list":',
  );

  if (!value || typeof value.slug !== 'string') {
    throw new Error('Could not find the tier list in the page data.');
  }

  const summary = toTierListSummary(value);
  const items = Array.isArray(value.items)
    ? value.items
        .map((entry, index) => toTierListItem(entry, index))
        .filter((entry): entry is TierListItem => entry !== null)
    : [];
  const collaborators = Array.isArray(value.collaborators)
    ? value.collaborators
        .map(toCollaborator)
        .filter((entry): entry is TierListCollaborator => entry !== null)
    : [];

  return {
    ...summary,
    itemCount: summary.itemCount > 0 ? summary.itemCount : items.length,
    items,
    collaborators,
    isCollaborative: Boolean(value.isCollaborative),
  };
}

/** Parses pages beyond the first, served by the public tier-lists endpoint. */
export function parseTierListsApiResponse(
  payload: unknown,
  page: number,
  limit: number,
): TierListPage {
  const root =
    payload && typeof payload === 'object' && 'data' in payload
      ? (payload as { data?: unknown }).data
      : payload;
  const record =
    root && typeof root === 'object' ? (root as Record<string, unknown>) : {};
  const rawLists = Array.isArray(record.lists) ? record.lists : [];
  const lists = rawLists
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === 'object')
    .map(toTierListSummary);
  const total = asNumber(record.total) ?? lists.length;
  const hasMore =
    typeof record.hasMore === 'boolean'
      ? record.hasMore
      : (page - 1) * limit + lists.length < total;

  return { lists, total, hasMore, page };
}
