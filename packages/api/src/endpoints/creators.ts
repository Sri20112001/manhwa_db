import { apiRequest } from '../client';
import type { Paginated, Single } from '../envelope';
import type { CreatorDto } from '../generated';
import type { QueryParams } from './catalogue';

export type CreatorDTO = CreatorDto & { matchedAlias?: string | null; totalWorks?: number };

export interface CreatorDetailDTO {
  id: number;
  name?: string;
  canonicalName: string;
  aliases: string[];
  types: ('author' | 'artist')[];
  totalWorks: number;
  socialLinks: { id: number; platform: string; url: string; label: string | null }[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreatorSearchParams extends QueryParams {
  name?: string;
  type?: 'author' | 'artist' | 'all';
  page?: number;
  limit?: number;
  sort?: 'name' | 'works';
  order?: 'asc' | 'desc';
}

export function listCreators(params: CreatorSearchParams = {}) {
  return apiRequest<Paginated<CreatorDTO>>({ url: '/creators', params });
}

export function getCreator(id: number) {
  return apiRequest<Single<CreatorDetailDTO>>({ url: `/creators/${id}` });
}
