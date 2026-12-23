import assert from 'node:assert/strict';
import test from 'node:test';
import JSZip from 'jszip';

import {
  buildKotatsuBackupZipBytes,
  mergeKotatsuBackupIntoState,
  parseKotatsuBackupZip,
} from '../packages/logic/src/backup/kotatsu';

test('Kotatsu backup - exports .bk.zip with index, history, bookmarks, categories, favourites', async () => {
  const bytes = await buildKotatsuBackupZipBytes({
    readingHistory: [
      {
        slug: 'solo-leveling',
        chapter: 12,
        chapterTitle: 'Ch. 12',
        seriesTitle: 'Solo Leveling',
        coverImage: 'https://example.com/cover.jpg',
        pornhwaId: 42,
        page: 7,
        pageCount: 20,
        finished: false,
        nextChapter: 13,
        readAt: 1700000000000,
      },
    ],
    bookmarks: [
      {
        id: '42:12',
        accountId: 'u1',
        pornhwaId: 42,
        slug: 'solo-leveling',
        seriesTitle: 'Solo Leveling',
        coverImage: 'https://example.com/cover.jpg',
        chapterStart: 12,
        chapterEnd: null,
        chapterTitle: 'Chapter 12',
        description: null,
        tags: ['Action'],
        page: 9,
        bookmarkedAt: 1700000001000,
      },
    ],
    localItems: {},
  });

  const zip = await JSZip.loadAsync(bytes);
  assert.ok(zip.file('index'));
  assert.ok(zip.file('history'));
  assert.ok(zip.file('bookmarks'));
  assert.ok(zip.file('categories'));
  assert.ok(zip.file('favourites'));

  const parsed = await parseKotatsuBackupZip(bytes, {});
  assert.equal(parsed.history.length, 1);
  assert.equal(parsed.history[0]!.slug, 'solo-leveling');
  assert.equal(parsed.history[0]!.chapter, 12);
  assert.equal(parsed.history[0]!.page, 7);

  assert.equal(parsed.bookmarks.length, 1);
  assert.equal(parsed.bookmarks[0]!.chapterStart, 12);
  assert.equal(parsed.bookmarks[0]!.page, 9);

  const merged = mergeKotatsuBackupIntoState(parsed, {
    uid: 'u2',
    bookmarks: [],
    readingHistory: [],
  });
  assert.equal(merged.historyMerged, 1);
  assert.equal(merged.bookmarksAdded, 1);
  assert.equal(merged.bookmarks[0]!.accountId, 'u2');
});
