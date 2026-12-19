import { localIdFromHistorySlug } from '@manhwa/logic/localLibrary/series';
import type { LocalEntry, MappedSeriesRef } from '@manhwa/logic/localLibrary/store';
import { upsertHistory, type ReadingHistoryEntry } from '@manhwa/logic/reading/history';
import type { BookmarkCollection, BookmarkViewMode } from '@manhwa/logic/store/bookmarks.slice';
import type { AccentColor, TextSize, ThemeMode } from '@manhwa/shared/types/filters';
import type { ChapterBookmark } from '@manhwa/shared/types/models';

export const BACKUP_SCHEMA_VERSION = 'inkshelf.backup.v1' as const;

export interface PortableLocalMapping {
  title: string;
  sourceType: 'cbz' | 'folder';
  chapterNumber: number;
  pageCount: number;
  mappedSeries: MappedSeriesRef | null;
}

export interface InkShelfBackupV1 {
  schema: typeof BACKUP_SCHEMA_VERSION;
  exportedAt: string;
  accountId: string | null;
  bookmarks: ChapterBookmark[];
  favoriteChapterIds: string[];
  bookmarkViewMode: BookmarkViewMode;
  bookmarkCollection: BookmarkCollection;
  readingHistory: ReadingHistoryEntry[];
  lastChapter: Record<string, number>;
  settings: {
    themeMode: ThemeMode;
    textSize: TextSize;
    accentColor: AccentColor;
  };
  localMappings: PortableLocalMapping[];
}

export interface BackupSourceState {
  uid: string | null;
  bookmarks: ChapterBookmark[];
  favoriteChapterIds: string[];
  bookmarkViewMode: BookmarkViewMode;
  bookmarkCollection: BookmarkCollection;
  readingHistory: ReadingHistoryEntry[];
  lastChapter: Record<string, number>;
  themeMode: ThemeMode;
  textSize: TextSize;
  accentColor: AccentColor;
  localItems: Record<string, LocalEntry>;
}

export interface BackupMergeResult {
  bookmarks: ChapterBookmark[];
  favoriteChapterIds: string[];
  bookmarkViewMode: BookmarkViewMode;
  bookmarkCollection: BookmarkCollection;
  readingHistory: ReadingHistoryEntry[];
  lastChapter: Record<string, number>;
  settings: {
    themeMode: ThemeMode;
    textSize: TextSize;
    accentColor: AccentColor;
  };
  localItems: Record<string, LocalEntry>;
  stats: {
    bookmarksAdded: number;
    historyMerged: number;
    localMappingsApplied: number;
  };
}

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

function localMatchKey(title: string, chapterNumber: number): string {
  return `${normalizeTitle(title)}::${chapterNumber}`;
}

export function buildBackupPayload(source: BackupSourceState): InkShelfBackupV1 {
  const activeBookmarks = source.bookmarks.filter(
    (b) => !source.uid || b.accountId === source.uid || b.accountId === null,
  );

  const localMappings: PortableLocalMapping[] = Object.values(source.localItems).map((item) => ({
    title: item.title,
    sourceType: item.sourceType,
    chapterNumber: item.chapterNumber,
    pageCount: item.pageCount,
    mappedSeries: item.mappedSeries ?? null,
  }));

  return {
    schema: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    accountId: source.uid,
    bookmarks: activeBookmarks,
    favoriteChapterIds: [...source.favoriteChapterIds],
    bookmarkViewMode: source.bookmarkViewMode,
    bookmarkCollection: source.bookmarkCollection,
    readingHistory: [...source.readingHistory],
    lastChapter: { ...source.lastChapter },
    settings: {
      themeMode: source.themeMode,
      textSize: source.textSize,
      accentColor: source.accentColor,
    },
    localMappings,
  };
}

export function parseBackupJson(raw: string): InkShelfBackupV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file must be a JSON object.');
  }

  const obj = parsed as Partial<InkShelfBackupV1>;
  if (obj.schema !== BACKUP_SCHEMA_VERSION) {
    throw new Error('Unsupported backup format. Expected an InkShelf backup JSON file.');
  }

  return {
    schema: BACKUP_SCHEMA_VERSION,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    accountId: typeof obj.accountId === 'string' || obj.accountId === null ? obj.accountId : null,
    bookmarks: Array.isArray(obj.bookmarks) ? obj.bookmarks : [],
    favoriteChapterIds: Array.isArray(obj.favoriteChapterIds) ? obj.favoriteChapterIds : [],
    bookmarkViewMode: obj.bookmarkViewMode === 'series' ? 'series' : 'flat',
    bookmarkCollection: obj.bookmarkCollection === 'favorites' ? 'favorites' : 'all',
    readingHistory: Array.isArray(obj.readingHistory) ? obj.readingHistory : [],
    lastChapter:
      obj.lastChapter && typeof obj.lastChapter === 'object' ? obj.lastChapter : {},
    settings: {
      themeMode:
        obj.settings?.themeMode === 'light' || obj.settings?.themeMode === 'amoled'
          ? obj.settings.themeMode
          : 'dark',
      textSize:
        obj.settings?.textSize === 'compact' || obj.settings?.textSize === 'large'
          ? obj.settings.textSize
          : 'default',
      accentColor: obj.settings?.accentColor ?? 'crimson',
    },
    localMappings: Array.isArray(obj.localMappings) ? obj.localMappings : [],
  };
}

export function mergeBackupIntoState(
  current: BackupSourceState,
  backup: InkShelfBackupV1,
): BackupMergeResult {
  const targetAccountId = current.uid ?? backup.accountId ?? null;
  const existingKeys = new Set(
    current.bookmarks.map((b) => `${b.accountId ?? 'anon'}::${b.id}`),
  );

  let bookmarksAdded = 0;
  const mergedBookmarks = [...current.bookmarks];
  for (const item of backup.bookmarks) {
    const normalized: ChapterBookmark = { ...item, accountId: targetAccountId };
    const key = `${normalized.accountId ?? 'anon'}::${normalized.id}`;
    if (!existingKeys.has(key)) {
      existingKeys.add(key);
      mergedBookmarks.push(normalized);
      bookmarksAdded += 1;
    }
  }
  mergedBookmarks.sort((a, b) => b.bookmarkedAt - a.bookmarkedAt);

  const favoriteSet = new Set([...current.favoriteChapterIds, ...backup.favoriteChapterIds]);

  let mergedHistory = [...current.readingHistory];
  let historyMerged = 0;
  for (const entry of backup.readingHistory) {
    // Local items have device-specific ids; skip history for ones not on this device.
    const localId = localIdFromHistorySlug(entry.slug);
    if (localId !== null && !current.localItems[localId]) continue;
    const exists = mergedHistory.some(
      (h) => h.slug === entry.slug && h.chapter === entry.chapter && h.readAt >= entry.readAt,
    );
    if (!exists) {
      mergedHistory = upsertHistory(mergedHistory, entry);
      historyMerged += 1;
    }
  }

  const mergedLastChapter: Record<string, number> = { ...current.lastChapter };
  for (const [slug, ch] of Object.entries(backup.lastChapter)) {
    const localId = localIdFromHistorySlug(slug);
    if (localId !== null && !current.localItems[localId]) continue;
    if (typeof ch === 'number' && Number.isFinite(ch)) {
      mergedLastChapter[slug] = Math.max(mergedLastChapter[slug] ?? 0, ch);
    }
  }

  const mappingByKey = new Map<string, PortableLocalMapping>();
  for (const mapping of backup.localMappings) {
    if (mapping.mappedSeries) {
      mappingByKey.set(localMatchKey(mapping.title, mapping.chapterNumber), mapping);
    }
  }

  let localMappingsApplied = 0;
  const nextLocalItems: Record<string, LocalEntry> = {};
  for (const [id, entry] of Object.entries(current.localItems)) {
    const match = mappingByKey.get(localMatchKey(entry.title, entry.chapterNumber));
    if (match?.mappedSeries && !entry.mappedSeries) {
      nextLocalItems[id] = { ...entry, mappedSeries: match.mappedSeries };
      localMappingsApplied += 1;
    } else {
      nextLocalItems[id] = entry;
    }
  }

  return {
    bookmarks: mergedBookmarks,
    favoriteChapterIds: Array.from(favoriteSet),
    bookmarkViewMode: backup.bookmarkViewMode,
    bookmarkCollection: backup.bookmarkCollection,
    readingHistory: mergedHistory,
    lastChapter: mergedLastChapter,
    settings: backup.settings,
    localItems: nextLocalItems,
    stats: {
      bookmarksAdded,
      historyMerged,
      localMappingsApplied,
    },
  };
}
