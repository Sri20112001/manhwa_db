import type { Character, Orientation, Series } from '@manhwa/shared/types/models';

export interface OfflineSeries extends Series {
  createdAt: string | null;
}

export interface OfflineCharacter {
  id: number;
  name: string;
  image: string | null;
  role: 'Main' | 'Supporting' | null;
  tags: string[];
  seriesId: number | null;
  seriesSlug: string | null;
  seriesTitle: string | null;
  averageRating: number | null;
  totalRatings: number | null;
}

export interface OfflineTagGroups {
  genre: string[];
  character: string[];
  chapter: string[];
}

export interface OfflineCatalogue {
  version: number;
  generatedAt: string;
  source: string;
  schemaVersion: string | null;
  counts: {
    series: number;
    characters: number;
    tags: number;
    genreTags: number;
    characterTags: number;
    chapterTags: number;
  };
  series: OfflineSeries[];
  characters: OfflineCharacter[];
  tags: OfflineTagGroups;
}

export function toOfflineCharacterModel(
  character: OfflineCharacter,
  series?: OfflineSeries | null,
): Character {
  return {
    id: character.id,
    name: character.name,
    image: character.image,
    role: character.role,
    tags: character.tags,
    alternativeNames: [],
    description: null,
    series:
      series || character.seriesSlug
        ? {
            id: series?.id ?? character.seriesId ?? 0,
            title: series?.title ?? character.seriesTitle ?? '',
            slug: series?.slug ?? character.seriesSlug ?? '',
            coverImage: series?.coverImage ?? null,
            status: series?.status ?? null,
            totalChapters: series?.totalChapters ?? null,
            genreTags: series?.genreTags ?? [],
            listing: series?.listing ?? 'public',
          }
        : null,
  };
}

export function normalizeOrientation(value: string | null | undefined): Orientation {
  return value === 'yaoi' || value === 'yuri' ? value : null;
}
