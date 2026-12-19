import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import type { ReadingHistoryEntry } from '@manhwa/logic/reading/history';
import {
  collectWatchedSeries,
  describeAlerts,
  diffChapterCounts,
  mergeChapterAlerts,
  MAX_CHAPTER_ALERTS,
  type ChapterAlert,
} from '@manhwa/logic/updates/chapterWatch';
import type { ChapterBookmark } from '@manhwa/shared/types/models';

function history(overrides: Partial<ReadingHistoryEntry>): ReadingHistoryEntry {
  return {
    slug: 'series-a',
    chapter: 1,
    chapterTitle: null,
    seriesTitle: 'Series A',
    coverImage: null,
    pornhwaId: 1,
    page: 0,
    pageCount: 10,
    finished: false,
    nextChapter: null,
    readAt: 1,
    ...overrides,
  };
}

function bookmark(overrides: Partial<ChapterBookmark>): ChapterBookmark {
  return {
    id: '2:1',
    accountId: null,
    pornhwaId: 2,
    slug: 'series-b',
    seriesTitle: 'Series B',
    coverImage: null,
    chapterStart: 1,
    chapterEnd: null,
    chapterTitle: null,
    description: null,
    tags: [],
    bookmarkedAt: 1,
    ...overrides,
  };
}

test('watched series merge history and bookmarks, skipping local files and unknown ids', () => {
  const watched = collectWatchedSeries(
    [
      history({ pornhwaId: 1, readAt: 5 }),
      history({ pornhwaId: 1, chapter: 2, readAt: 9 }),
      history({ pornhwaId: 0, slug: 'unknown' }),
      history({ pornhwaId: 7, slug: 'local::abc' }),
    ],
    [bookmark({ pornhwaId: 2 }), bookmark({ pornhwaId: 1, slug: 'series-a' })],
  );
  assert.deepEqual(
    watched.map((w) => w.pornhwaId),
    [1, 2],
  );
});

test('first check only records counts; later increases raise alerts', () => {
  const watched = collectWatchedSeries([history({ pornhwaId: 1 })], []);
  const first = diffChapterCounts({}, watched, [{ pornhwaId: 1, chapterCount: 10 }], 100);
  assert.equal(first.alerts.length, 0);
  assert.deepEqual(first.counts, { '1': 10 });

  const same = diffChapterCounts(first.counts, watched, [{ pornhwaId: 1, chapterCount: 10 }], 200);
  assert.equal(same.alerts.length, 0);

  const next = diffChapterCounts(first.counts, watched, [{ pornhwaId: 1, chapterCount: 12 }], 300);
  assert.equal(next.alerts.length, 1);
  assert.equal(next.alerts[0]!.id, '1:12');
  assert.equal(next.alerts[0]!.previousCount, 10);
  assert.equal(next.alerts[0]!.slug, 'series-a');
  assert.deepEqual(next.counts, { '1': 12 });
});

test('merging alerts drops duplicates and caps the list', () => {
  const make = (id: string): ChapterAlert => ({
    id,
    pornhwaId: 1,
    slug: 's',
    title: 'S',
    coverImage: null,
    previousCount: 1,
    chapterCount: 2,
    foundAt: 0,
  });
  const merged = mergeChapterAlerts([make('a'), make('b')], [make('b'), make('c')]);
  assert.deepEqual(
    merged.map((a) => a.id),
    ['b', 'c', 'a'],
  );
  const many = Array.from({ length: MAX_CHAPTER_ALERTS + 5 }, (_, i) => make(String(i)));
  assert.equal(mergeChapterAlerts([], many).length, MAX_CHAPTER_ALERTS);
});

test('notification text covers one or many series', () => {
  const base = { pornhwaId: 1, slug: 's', coverImage: null, previousCount: 3, foundAt: 0 };
  assert.deepEqual(describeAlerts([{ ...base, id: '1', title: 'Solo', chapterCount: 4 }]), {
    title: 'Solo',
    body: 'A new chapter is out.',
  });
  const many = describeAlerts(
    ['A', 'B', 'C', 'D'].map((title, i) => ({ ...base, id: String(i), title, chapterCount: 5 })),
  );
  assert.equal(many.title, 'New chapters in 4 series');
  assert.equal(many.body, 'A, B, C and 1 more');
});
