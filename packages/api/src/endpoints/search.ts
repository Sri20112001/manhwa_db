import { apiRequest } from '../client';
import type { Paginated, SearchEnvelope, Single } from '../envelope';
import type { ChapterSearchChapterDto } from '../generated';
import type { QueryParams } from './catalogue';

export type ChapterSearchDTO = ChapterSearchChapterDto;

/** Series summary that chapter search results carry next to each chapter. */
export interface ChapterSearchSeriesDTO {
  id: number;
  title: string;
  slug: string;
  coverImage: string | null;
  status: string | null;
  averageRating?: number | null;
  updatedAt?: string | null;
}

/** One row of /chapters/search and /chapters/tag/{tag}. */
export interface ChapterSearchHitDTO {
  chapter: ChapterSearchDTO;
  pornhwa: ChapterSearchSeriesDTO;
}

export interface ChapterTagDTO {
  name: string;
  count: number;
  synonyms?: string[];
}

export interface ChapterSearchParams extends QueryParams {
  page?: number;
  limit?: number;
  tags?: string;
  tagMode?: 'any' | 'all';
  characterTags?: string;
  status?: string;
  minRating?: number;
  sort?: 'default' | 'tag-matches' | 'release-newest' | 'release-oldest' | 'added-newest' | 'added-oldest';
}

export interface GlobalSearchParams extends QueryParams {
  q: string;
  type?: 'pornhwa' | 'character' | 'all';
  page?: number;
  limit?: number;
}

export function searchGlobal(params: GlobalSearchParams) {
  return apiRequest<SearchEnvelope>({ url: '/search', params });
}

export function searchChapters(params: ChapterSearchParams) {
  return apiRequest<Paginated<ChapterSearchHitDTO>>({ url: '/chapters/search', params });
}

export interface ChapterTagParams extends QueryParams {
  tags?: string;
  tagMode?: 'any' | 'all';
  status?: string;
  search?: string;
}

export function getChapterTags(params: { minRating?: number } = {}) {
  return apiRequest<Single<ChapterTagDTO[]>>({ url: '/chapters/tags', params });
}

export function getChaptersByTag(tag: string, params: QueryParams = {}) {
  return apiRequest<Paginated<ChapterSearchHitDTO>>({
    url: `/chapters/tag/${encodeURIComponent(tag)}`,
    params,
  });
}
