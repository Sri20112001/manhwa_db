import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  chapterProgress,
  latestPerSeries,
  removeHistory,
  resumeTarget,
  upsertHistory,
  type ReadingHistoryEntry,
} from '@manhwa/logic/reading/history';
import { buildManualProgressUpdate, buildProgressUpdate } from '@manhwa/logic/reading/progress';
import type { TrackingEntry } from '@manhwa/shared/types/models';

function entry(overrides: Partial<ReadingHistoryEntry> = {}): ReadingHistoryEntry {
  return {
    slug: 'series-a',
    chapter: 1,
    chapterTitle: 'Chapter 1',
    seriesTitle: 'Series A',
    coverImage: null,
    pornhwaId: 1,
    page: 0,
    pageCount: 10,
    finished: false,
    nextChapter: null,
    readAt: 1_000,
    ...overrides,
  };
}

test('History - upsert moves the chapter to the front without duplicates', () => {
  let list = upsertHistory([], entry({ chapter: 1, readAt: 1 }));
  list = upsertHistory(list, entry({ chapter: 2, readAt: 2 }));
  list = upsertHistory(list, entry({ chapter: 1, page: 5, readAt: 3 }));
  assert.deepEqual(
    list.map((item) => [item.chapter, item.page]),
    [
      [1, 5],
      [2, 0],
    ],
  );
});

test('History - a finished chapter stays finished when scrolled again', () => {
  let list = upsertHistory([], entry({ finished: true, nextChapter: 2 }));
  list = upsertHistory(list, entry({ page: 3, finished: false, nextChapter: null }));
  assert.equal(list[0]?.finished, true);
  assert.equal(list[0]?.nextChapter, 2);
});

test('History - caps the list length', () => {
  let list: ReadingHistoryEntry[] = [];
  for (let i = 1; i <= 10; i++) list = upsertHistory(list, entry({ chapter: i }), 4);
  assert.equal(list.length, 4);
  assert.equal(list[0]?.chapter, 10);
});

test('History - remove and latest per series', () => {
  const list = [
    entry({ slug: 'b', chapter: 3, readAt: 30 }),
    entry({ slug: 'a', chapter: 2, readAt: 20 }),
    entry({ slug: 'b', chapter: 2, readAt: 10 }),
  ];
  assert.deepEqual(
    latestPerSeries(list).map((item) => `${item.slug}:${item.chapter}`),
    ['b:3', 'a:2'],
  );
  assert.equal(removeHistory(list, 'b', 3).length, 2);
});

test('History - resume target continues, advances, or re-reads', () => {
  assert.equal(resumeTarget([], 'series-a'), null);

  const mid = resumeTarget([entry({ chapter: 4, page: 6 })], 'series-a');
  assert.deepEqual([mid?.kind, mid?.chapter, mid?.page], ['continue', 4, 6]);

  const done = resumeTarget([entry({ chapter: 4, finished: true, nextChapter: 5 })], 'series-a');
  assert.deepEqual([done?.kind, done?.chapter, done?.page], ['next', 5, 0]);

  const caughtUp = resumeTarget([entry({ chapter: 4, finished: true })], 'series-a');
  assert.deepEqual([caughtUp?.kind, caughtUp?.chapter], ['reread', 4]);
});

test('History - chapter progress ratio', () => {
  assert.equal(chapterProgress({ page: 0, pageCount: 11, finished: false }), 0);
  assert.equal(chapterProgress({ page: 5, pageCount: 11, finished: false }), 0.5);
  assert.equal(chapterProgress({ page: 0, pageCount: 11, finished: true }), 1);
});

function tracking(overrides: Partial<TrackingEntry> = {}): TrackingEntry {
  return {
    id: 7,
    series: {
      id: 1,
      title: 'Series A',
      slug: 'series-a',
      coverImage: null,
      status: null,
      totalChapters: null,
      genreTags: [],
      listing: 'public',
    },
    status: 'reading',
    currentChapter: 3,
    startedAt: '2026-01-02T10:00:00.000Z',
    finishedAt: null,
    notes: 'keep me',
    timesCompleted: 2,
    priority: 4,
    isPrivate: true,
    hasReview: false,
    updatedAt: '2026-01-02T10:00:00.000Z',
    ...overrides,
  };
}

const TODAY = new Date('2026-12-11T12:00:00.000Z');

test('Progress - starts tracking an untracked series', () => {
  assert.deepEqual(buildProgressUpdate(null, 1, TODAY), {
    status: 'reading',
    currentChapter: 1,
    startedAt: '2026-12-11',
    timesCompleted: 0,
    isPrivate: false,
  });
});

test('Progress - moves forward and keeps every user field', () => {
  assert.deepEqual(buildProgressUpdate(tracking(), 4, TODAY), {
    status: 'reading',
    currentChapter: 4,
    startedAt: '2026-01-02',
    finishedAt: null,
    notes: 'keep me',
    timesCompleted: 2,
    priority: 4,
    isPrivate: true,
  });
});

test('Progress - never moves backwards or touches completed series', () => {
  assert.equal(buildProgressUpdate(tracking({ currentChapter: 9 }), 4, TODAY), null);
  assert.equal(buildProgressUpdate(tracking({ currentChapter: 4 }), 4, TODAY), null);
  assert.equal(buildProgressUpdate(tracking({ status: 'completed', currentChapter: 1 }), 4, TODAY), null);
  assert.equal(buildProgressUpdate(tracking(), 0, TODAY), null);
});

test('Progress - plan to read, on hold and dropped switch to reading', () => {
  for (const status of ['plan_to_read', 'on_hold', 'dropped'] as const) {
    assert.equal(buildProgressUpdate(tracking({ status }), 4, TODAY)?.status, 'reading');
  }
  assert.equal(buildProgressUpdate(tracking({ status: 're_reading' }), 4, TODAY)?.status, 're_reading');
});

test('Manual progress - sets an exact count, backwards too, keeping user fields', () => {
  assert.deepEqual(buildManualProgressUpdate(tracking({ currentChapter: 9 }), 4, TODAY), {
    status: 'reading',
    currentChapter: 4,
    startedAt: '2026-01-02',
    finishedAt: null,
    notes: 'keep me',
    timesCompleted: 2,
    priority: 4,
    isPrivate: true,
  });
  assert.equal(buildManualProgressUpdate(tracking(), 25, TODAY)?.currentChapter, 25);
  assert.equal(buildManualProgressUpdate(tracking(), 12.5, TODAY)?.currentChapter, 12.5);
});

test('Manual progress - rejects invalid or unchanged counts', () => {
  assert.equal(buildManualProgressUpdate(tracking({ currentChapter: 3 }), 3, TODAY), null);
  assert.equal(buildManualProgressUpdate(tracking({ currentChapter: null }), 0, TODAY), null);
  assert.equal(buildManualProgressUpdate(tracking(), -1, TODAY), null);
  assert.equal(buildManualProgressUpdate(tracking(), Number.NaN, TODAY), null);
});

test('Manual progress - statuses', () => {
  for (const status of ['plan_to_read', 'on_hold', 'dropped'] as const) {
    assert.equal(buildManualProgressUpdate(tracking({ status }), 7, TODAY)?.status, 'reading');
  }
  assert.equal(
    buildManualProgressUpdate(tracking({ status: 'completed', currentChapter: 50 }), 40, TODAY)
      ?.status,
    'completed',
  );
  assert.deepEqual(buildManualProgressUpdate(null, 10, TODAY), {
    status: 'reading',
    currentChapter: 10,
    startedAt: '2026-12-11',
    timesCompleted: 0,
    isPrivate: false,
  });
});
