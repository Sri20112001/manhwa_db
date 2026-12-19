import './setup';
import test from 'node:test';
import assert from 'node:assert/strict';

import { buildBackupPayload, mergeBackupIntoState } from '@manhwa/logic/backup/schema';
import {
  localHistorySlug,
  localSeriesSequence,
  withoutOrphanLocalHistory,
} from '@manhwa/logic/localLibrary/series';
import {
  registerLocalLibraryManifestHandlers,
  resetLocalLibraryManifestSyncForTests,
  useLocalLibraryStore,
  type LocalEntry,
} from '@manhwa/logic/localLibrary/store';
import type { ReadingHistoryEntry } from '@manhwa/logic/reading/history';

function entry(
  id: string,
  title: string,
  chapterNumber: number,
  importedAt: number,
  extra: Partial<LocalEntry> = {},
): LocalEntry {
  return {
    id,
    title,
    sourceType: 'cbz',
    chapterNumber,
    pageCount: 1,
    bytes: 0,
    importedAt,
    coverUri: null,
    pages: [],
    mappedSeries: null,
    ...extra,
  };
}

function history(slug: string, chapter: number): ReadingHistoryEntry {
  return {
    slug,
    seriesTitle: 'x',
    coverImage: null,
    pornhwaId: 0,
    chapter,
    chapterTitle: null,
    page: 0,
    pageCount: 1,
    finished: false,
    nextChapter: null,
    readAt: 1,
  } as ReadingHistoryEntry;
}

test('Local reader sequence - stays inside the series and orders by chapter, not import time', () => {
  const items = Object.fromEntries(
    [
      entry('a3', 'Tower', 3, 100), // finished first in a parallel folder import
      entry('b1', 'Other Series', 1, 150),
      entry('a1', 'Tower', 1, 200),
      entry('a2', 'tower ', 2, 300),
    ].map((e) => [e.id, e]),
  );
  const seq = localSeriesSequence(items, items.a1!).map((e) => e.id);
  assert.deepEqual(seq, ['a1', 'a2', 'a3']);
  assert.deepEqual(
    localSeriesSequence(items, items.b1!).map((e) => e.id),
    ['b1'],
  );
});

test('Local reader sequence - mapped chapters group by catalogue series', () => {
  const mapped = { id: 1, slug: 'tower', title: 'Tower', coverImage: null };
  const items = Object.fromEntries(
    [
      entry('x2', 'Tower raw', 2, 1, { mappedSeries: mapped }),
      entry('x1', 'Tower scan', 1, 2, { mappedSeries: mapped }),
      entry('y1', 'Tower raw', 1, 3),
    ].map((e) => [e.id, e]),
  );
  assert.deepEqual(
    localSeriesSequence(items, items.x2!).map((e) => e.id),
    ['x1', 'x2'],
  );
});

test('Continue Reading - drops history for local items that are not on this device', () => {
  const rows = [
    history('solo', 1),
    history(localHistorySlug('kept'), 1),
    history(localHistorySlug('gone'), 2),
  ];
  const visible = withoutOrphanLocalHistory(rows, { kept: entry('kept', 'K', 1, 1) });
  assert.deepEqual(
    visible.map((r) => r.slug),
    ['solo', 'local::kept'],
  );
});

test('Backup restore - skips local history from another device', () => {
  const base = {
    uid: 'u',
    bookmarks: [],
    favoriteChapterIds: [],
    bookmarkViewMode: 'flat' as const,
    bookmarkCollection: 'all' as const,
    readingHistory: [],
    lastChapter: {},
    themeMode: 'dark' as const,
    textSize: 'default' as const,
    accentColor: 'crimson' as const,
  };
  const backup = buildBackupPayload({
    ...base,
    readingHistory: [
      history('solo', 1),
      history('local::other-phone', 1),
      history('local::here', 2),
    ],
    lastChapter: { 'local::other-phone': 1, solo: 1 },
    localItems: {},
  });
  const merged = mergeBackupIntoState(
    { ...base, localItems: { here: entry('here', 'H', 2, 1) } },
    backup,
  );
  assert.deepEqual(merged.readingHistory.map((h) => h.slug).sort(), ['local::here', 'solo']);
  assert.equal(merged.lastChapter['local::other-phone'], undefined);
});

async function waitForHydration(): Promise<void> {
  if (useLocalLibraryStore.persist.hasHydrated()) return;
  await new Promise<void>((resolve) => {
    const unsub = useLocalLibraryStore.persist.onFinishHydration(() => {
      unsub();
      resolve();
    });
  });
}

const flush = () => new Promise((r) => setTimeout(r, 10));

test('Library manifest - restores from disk when registered after hydration', async () => {
  await waitForHydration();
  useLocalLibraryStore.setState({ items: {} });
  resetLocalLibraryManifestSyncForTests();

  const onDisk = { d1: entry('d1', 'Disk', 1, 1) };
  const writes: Record<string, LocalEntry>[] = [];
  let release!: () => void;
  const readGate = new Promise<void>((r) => (release = r));

  registerLocalLibraryManifestHandlers({
    read: async () => {
      await readGate;
      return onDisk;
    },
    write: async (items) => {
      writes.push(items);
    },
  });

  // An import lands before the manifest read finishes: it must not overwrite the file.
  useLocalLibraryStore.getState().addItem(entry('n1', 'New', 1, 2));
  await flush();
  assert.equal(writes.length, 0);

  release();
  await flush();
  const ids = Object.keys(useLocalLibraryStore.getState().items).sort();
  assert.deepEqual(ids, ['d1', 'n1']);
  assert.deepEqual(Object.keys(writes.at(-1) ?? {}).sort(), ['d1', 'n1']);

  // Later changes are written through as before.
  useLocalLibraryStore.getState().removeItem('n1');
  await flush();
  assert.deepEqual(Object.keys(writes.at(-1) ?? {}), ['d1']);

  resetLocalLibraryManifestSyncForTests();
  useLocalLibraryStore.setState({ items: {} });
});
