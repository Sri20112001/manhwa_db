import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  toChapterDetail,
  toChapterHit,
  toChapterTag,
  toCreatorDetail,
  toFeedReview,
  toUserCharacterOpinion,
} from '@manhwa/logic/mappers/community';

const chapter = {
  id: 19,
  pornhwaId: 7,
  chapterStart: 12,
  chapterEnd: 13,
  description: 'Synopsis',
  tags: ['Public'],
  characters: [],
};

test('chapter search rows keep the chapter and the series it belongs to', () => {
  const hit = toChapterHit({
    chapter,
    pornhwa: { id: 7, title: 'Series', slug: 'series', coverImage: 'https://x/c.jpg', status: 'Completed' },
  });
  assert.equal(hit.chapter.id, 19);
  assert.equal(hit.chapter.pornhwaId, 7);
  assert.equal(hit.series.slug, 'series');
  assert.equal(hit.series.status, 'Completed');
});

test('chapter detail takes the series from the embedded pornhwa', () => {
  const detail = toChapterDetail({ ...chapter, pornhwa: { id: 7, title: 'Series', slug: 'series' } });
  assert.equal(detail.chapter.pornhwaId, 7);
  assert.equal(detail.series.title, 'Series');
  assert.equal(detail.series.coverImage, null);
});

test('chapter tags accept objects with counts and plain strings', () => {
  assert.deepEqual(toChapterTag({ name: 'Public', count: 4 }), { name: 'Public', count: 4 });
  assert.deepEqual(toChapterTag('Public'), { name: 'Public', count: 0 });
});

test('creator detail keeps only https social links', () => {
  const creator = toCreatorDetail({
    id: 42,
    canonicalName: 'Luv P',
    aliases: ['LP'],
    types: ['author', 'artist'],
    totalWorks: 3,
    socialLinks: [
      { id: 1, platform: 'x', url: 'https://x.com/luvp', label: null },
      { id: 2, platform: 'bad', url: 'javascript:alert(1)', label: null },
    ],
  });
  assert.deepEqual(creator.roles, ['author', 'artist']);
  assert.equal(creator.socialLinks.length, 1);
  assert.equal(creator.socialLinks[0]?.url, 'https://x.com/luvp');
});

test('feed reviews carry their series and fall back to an anonymous name', () => {
  const review = toFeedReview({
    id: 1,
    pornhwaId: 7,
    pornhwa: { id: 7, title: 'Series', slug: 'series', coverImage: null },
    reviewText: 'Great',
    isEdited: false,
    userDisplayName: null as unknown as string,
    userRating: 4.5,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  });
  assert.equal(review.series?.slug, 'series');
  assert.equal(review.userDisplayName, 'Anonymous');
  assert.equal(review.rating, 4.5);
});

test('character ratings have no review text; character reviews do', () => {
  const base = {
    characterId: 3,
    characterName: 'Hana',
    characterImage: null,
    pornhwaId: 7,
    pornhwaTitle: 'Series',
    pornhwaSlug: 'series',
    pornhwaListing: 'public' as const,
    createdAt: '2026-01-01T00:00:00Z',
  };
  assert.equal(toUserCharacterOpinion({ ...base, rating: 5 }).reviewText, null);
  const review = toUserCharacterOpinion({ ...base, rating: null, reviewText: 'Nice', isEdited: true });
  assert.equal(review.reviewText, 'Nice');
  assert.equal(review.isEdited, true);
});
