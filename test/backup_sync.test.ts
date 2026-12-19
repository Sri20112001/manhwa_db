import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BACKUP_SCHEMA_VERSION,
  buildBackupPayload,
  mergeBackupIntoState,
  parseBackupJson,
  type BackupSourceState,
} from '@manhwa/logic/backup/schema';
import type { LocalEntry } from '@manhwa/logic/localLibrary/store';
import type { ChapterBookmark } from '@manhwa/shared/types/models';

function makeSource(overrides: Partial<BackupSourceState> = {}): BackupSourceState {
  return {
    uid: 'user-1',
    bookmarks: [],
    favoriteChapterIds: [],
    bookmarkViewMode: 'flat',
    bookmarkCollection: 'all',
    readingHistory: [],
    lastChapter: {},
    themeMode: 'dark',
    textSize: 'default',
    accentColor: 'sapphire',
    localItems: {},
    ...overrides,
  };
}

test('Backup - exports and parses portable JSON payload', () => {
  const bookmark: ChapterBookmark = {
    id: '10:5',
    accountId: 'user-1',
    pornhwaId: 10,
    slug: 'solo-leveling',
    seriesTitle: 'Solo Leveling',
    coverImage: 'https://example.com/cover.jpg',
    chapterStart: 5,
    chapterEnd: 5,
    chapterTitle: 'Chapter 5',
    description: null,
    tags: ['action'],
    bookmarkedAt: 1700000000000,
  };

  const localEntry: LocalEntry = {
    id: 'local-1',
    title: 'Solo Leveling',
    sourceType: 'cbz',
    chapterNumber: 5,
    pageCount: 20,
    bytes: 1024,
    importedAt: 1700000000000,
    coverUri: 'file:///local/page-1.jpg',
    pages: [{ ordinal: 1, uri: 'file:///local/page-1.jpg', width: 800, height: 1200 }],
    mappedSeries: {
      id: 10,
      slug: 'solo-leveling',
      title: 'Solo Leveling',
      coverImage: 'https://example.com/cover.jpg',
    },
  };

  const payload = buildBackupPayload(
    makeSource({
      bookmarks: [bookmark],
      favoriteChapterIds: ['10:5'],
      bookmarkViewMode: 'series',
      lastChapter: { 'solo-leveling': 5 },
      localItems: { 'local-1': localEntry },
    }),
  );

  const json = JSON.stringify(payload);
  const parsed = parseBackupJson(json);

  assert.equal(parsed.schema, BACKUP_SCHEMA_VERSION);
  assert.equal(parsed.bookmarks.length, 1);
  assert.equal(parsed.favoriteChapterIds[0], '10:5');
  assert.equal(parsed.bookmarkViewMode, 'series');
  assert.equal(parsed.localMappings.length, 1);
  assert.equal(parsed.localMappings[0]?.mappedSeries?.slug, 'solo-leveling');
});

test('Backup - merges bookmarks, history, and local mappings onto another device', () => {
  const deviceA = buildBackupPayload(
    makeSource({
      uid: 'user-a',
      bookmarks: [
        {
          id: '10:5',
          accountId: 'user-a',
          pornhwaId: 10,
          slug: 'solo-leveling',
          seriesTitle: 'Solo Leveling',
          coverImage: null,
          chapterStart: 5,
          chapterEnd: 5,
          chapterTitle: 'Ch 5',
          description: null,
          tags: [],
          bookmarkedAt: 2000,
        },
      ],
      favoriteChapterIds: ['10:5'],
      readingHistory: [
        {
          slug: 'solo-leveling',
          seriesTitle: 'Solo Leveling',
          coverImage: null,
          pornhwaId: 10,
          chapter: 5,
          chapterTitle: 'Ch 5',
          page: 12,
          pageCount: 20,
          finished: false,
          nextChapter: 6,
          readAt: 2000,
        },
      ],
      lastChapter: { 'solo-leveling': 5 },
      localItems: {
        'local-a': {
          id: 'local-a',
          title: 'Solo Leveling',
          sourceType: 'cbz',
          chapterNumber: 5,
          pageCount: 20,
          bytes: 1024,
          importedAt: 1000,
          coverUri: null,
          pages: [],
          mappedSeries: {
            id: 10,
            slug: 'solo-leveling',
            title: 'Solo Leveling',
            coverImage: null,
          },
        },
      },
    }),
  );

  const deviceB = makeSource({
    uid: 'user-b',
    lastChapter: { 'solo-leveling': 3 },
    localItems: {
      'local-b': {
        id: 'local-b',
        title: '  solo   leveling ',
        sourceType: 'cbz',
        chapterNumber: 5,
        pageCount: 20,
        bytes: 1024,
        importedAt: 1500,
        coverUri: 'file:///device-b/page-1.jpg',
        pages: [{ ordinal: 1, uri: 'file:///device-b/page-1.jpg', width: 800, height: 1200 }],
        mappedSeries: null,
      },
    },
  });

  const merged = mergeBackupIntoState(deviceB, deviceA);

  assert.equal(merged.stats.bookmarksAdded, 1);
  assert.equal(merged.stats.historyMerged, 1);
  assert.equal(merged.stats.localMappingsApplied, 1);
  assert.equal(merged.bookmarks[0]?.accountId, 'user-b');
  assert.equal(merged.lastChapter['solo-leveling'], 5);
  assert.equal(merged.localItems['local-b']?.mappedSeries?.slug, 'solo-leveling');
});

test('Backup - rejects invalid or unknown JSON schema', () => {
  assert.throws(() => parseBackupJson('not json'), /valid JSON/i);
  assert.throws(() => parseBackupJson('{"schema":"other.v1"}'), /Unsupported backup format/i);
});

test('backup carries reader settings, gallery favorites, alerts and the download list', () => {
  const panel = { id: 7 } as unknown as import('@manhwa/api/endpoints/gallery').GalleryPanel;
  const payload = buildBackupPayload(
    makeSource({
      readerSettings: {
        readMode: 'paged',
        fitToScreen: false,
        keepAwake: true,
        pageGap: 8,
        dim: 0.2,
        tapZones: false,
        swipeChapters: true,
        autoTrack: true,
        volumeKeys: true,
        autoScrollSpeed: 'fast',
      },
      favoritePanels: [panel],
      chapterAlertsEnabled: true,
      downloads: [{ slug: 'series-a', chapter: 3, seriesTitle: 'Series A' }],
    }),
  );
  const parsed = parseBackupJson(JSON.stringify(payload));
  assert.equal(parsed.readerSettings?.readMode, 'paged');
  assert.equal(parsed.readerSettings?.autoScrollSpeed, 'fast');
  assert.equal(parsed.chapterAlertsEnabled, true);

  const merged = mergeBackupIntoState(
    makeSource({ downloads: [], favoritePanels: [] }),
    parsed,
  );
  assert.equal(merged.readerSettings?.volumeKeys, true);
  assert.equal(merged.readerSettings?.pageGap, 8);
  assert.equal(merged.stats.galleryFavoritesAdded, 1);
  assert.equal(merged.chapterAlertsEnabled, true);
  assert.deepEqual(merged.downloadsToRestore, [
    { slug: 'series-a', chapter: 3, seriesTitle: 'Series A' },
  ]);

  // Chapters already downloaded here are not offered again.
  const again = mergeBackupIntoState(
    makeSource({ downloads: [{ slug: 'Series-A', chapter: 3, seriesTitle: 'Series A' }] }),
    parsed,
  );
  assert.deepEqual(again.downloadsToRestore, []);
});

test('older backups without the new fields still import and leave settings alone', () => {
  const legacy = JSON.stringify({ schema: BACKUP_SCHEMA_VERSION, bookmarks: [] });
  const merged = mergeBackupIntoState(makeSource(), parseBackupJson(legacy));
  assert.equal(merged.readerSettings, null);
  assert.equal(merged.chapterAlertsEnabled, null);
  assert.deepEqual(merged.downloadsToRestore, []);
});

test('unknown or mistyped reader settings in a backup are dropped', () => {
  const raw = JSON.stringify({
    schema: BACKUP_SCHEMA_VERSION,
    readerSettings: { readMode: 'paged', dim: 'lots', hacked: true },
  });
  assert.deepEqual(parseBackupJson(raw).readerSettings, { readMode: 'paged' });
});
