import type { ChapterDetailDTO } from '@manhwa/api/endpoints/characters';
import type { CreatorDetailDTO, CreatorDTO } from '@manhwa/api/endpoints/creators';
import type { ReviewFeedDTO } from '@manhwa/api/endpoints/reviews';
import type { ChapterSearchHitDTO, ChapterTagDTO } from '@manhwa/api/endpoints/search';
import type {
  UserCharacterRatingDTO,
  UserCharacterReviewDTO,
} from '@manhwa/api/endpoints/users';
import type {
  ChapterHit,
  ChapterTag,
  CreatorDetail,
  CreatorSummary,
  FeedReview,
  SeriesReference,
  UserCharacterOpinion,
} from '@manhwa/shared/types/models';
import type { PublicationStatus } from '@manhwa/shared/constants/status';

import { toChapter } from './chapter';

function asStatus(value: string | null | undefined): PublicationStatus | null {
  if (value === 'On Going' || value === 'Completed' || value === 'Hiatus') return value;
  return null;
}

export function toChapterHit(dto: ChapterSearchHitDTO): ChapterHit {
  const pornhwaId = dto.pornhwa?.id ?? dto.chapter?.pornhwaId ?? 0;
  return {
    chapter: toChapter(dto.chapter, pornhwaId),
    series: {
      id: pornhwaId,
      title: dto.pornhwa?.title ?? 'Untitled',
      slug: dto.pornhwa?.slug ?? '',
      coverImage: dto.pornhwa?.coverImage ?? null,
      status: asStatus(dto.pornhwa?.status),
    },
  };
}

export function toChapterDetail(dto: ChapterDetailDTO): ChapterHit {
  return {
    chapter: toChapter(dto, dto.pornhwa?.id ?? 0),
    series: {
      id: dto.pornhwa?.id ?? 0,
      title: dto.pornhwa?.title ?? 'Untitled',
      slug: dto.pornhwa?.slug ?? '',
      coverImage: dto.pornhwa?.coverImage ?? null,
    },
  };
}

export function toChapterTag(dto: ChapterTagDTO | string): ChapterTag {
  if (typeof dto === 'string') return { name: dto, count: 0 };
  return { name: dto.name ?? '', count: dto.count ?? 0 };
}

export function toCreatorSummary(dto: CreatorDTO): CreatorSummary {
  return {
    id: dto.id ?? 0,
    name: dto.canonicalName ?? 'Unknown',
    aliases: dto.aliases ?? [],
    roles: dto.role === 'author' ? ['author'] : ['artist'],
    matchedAlias: dto.matchedAlias ?? null,
    totalWorks: dto.totalWorks ?? null,
  };
}

export function toCreatorDetail(dto: CreatorDetailDTO): CreatorDetail {
  return {
    id: dto.id ?? 0,
    name: dto.canonicalName ?? dto.name ?? 'Unknown',
    aliases: dto.aliases ?? [],
    roles: (dto.types ?? []).filter((t) => t === 'artist' || t === 'author'),
    matchedAlias: null,
    totalWorks: dto.totalWorks ?? null,
    socialLinks: (dto.socialLinks ?? [])
      .filter((link) => typeof link.url === 'string' && link.url.startsWith('https://'))
      .map((link) => ({ platform: link.platform ?? '', url: link.url, label: link.label ?? null })),
  };
}

export function toFeedReview(dto: ReviewFeedDTO): FeedReview {
  const series: SeriesReference | null = dto.pornhwa
    ? {
        id: dto.pornhwa.id,
        title: dto.pornhwa.title ?? dto.pornhwaTitle ?? 'Untitled',
        slug: dto.pornhwa.slug ?? '',
        coverImage: dto.pornhwa.coverImage ?? null,
      }
    : null;
  return {
    id: dto.id ?? 0,
    series,
    pornhwaId: dto.pornhwaId ?? series?.id ?? 0,
    reviewText: dto.reviewText ?? '',
    isEdited: dto.isEdited ?? false,
    userDisplayName: dto.userDisplayName ?? 'Anonymous',
    avatarImage: dto.avatarImage ?? null,
    rating: dto.userRating ?? null,
    createdAt: dto.createdAt ?? '',
  };
}

export function toUserCharacterOpinion(
  dto: UserCharacterRatingDTO | UserCharacterReviewDTO,
): UserCharacterOpinion {
  const review = 'reviewText' in dto ? dto : null;
  return {
    characterId: dto.characterId ?? 0,
    characterName: dto.characterName ?? 'Unknown',
    characterImage: dto.characterImage ?? null,
    pornhwaId: dto.pornhwaId ?? 0,
    pornhwaTitle: dto.pornhwaTitle ?? 'Untitled',
    pornhwaSlug: dto.pornhwaSlug ?? '',
    rating: dto.rating ?? null,
    reviewText: review?.reviewText ?? null,
    isEdited: review?.isEdited ?? false,
    createdAt: dto.createdAt ?? '',
  };
}
