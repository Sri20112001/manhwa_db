import { localIdFromHistorySlug } from '@manhwa/logic/localLibrary/series';
import type { LocalEntry, MappedSeriesRef } from '@manhwa/logic/localLibrary/store';
import { upsertHistory, type ReadingHistoryEntry } from '@manhwa/logic/reading/history';
import type { GalleryPanel } from '@manhwa/api/endpoints/gallery';
import type { BookmarkCollection, BookmarkViewMode } from '@manhwa/logic/store/bookmarks.slice';
import {
  DEFAULT_READER_SETTINGS,
  type ReaderSettings,
} from '@manhwa/logic/store/readerPrefs.slice';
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

/** A downloaded chapter, so a restore can download it again on the new device. */
export interface PortableDownload {
  slug: string;
  chapter: number;
  seriesTitle: string;
}

/**
 * Version 1 backups. Fields added later (reader settings, gallery favorites, alerts, downloads)
 * are optional, so older backup files still import.
 */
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
  readerSettings?: Partial<ReaderSettings>;
  favoritePanels?: GalleryPanel[];
  chapterAlertsEnabled?: boolean;
  downloads?: PortableDownload[];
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
  readerSettings?: ReaderSettings;
  favoritePanels?: GalleryPanel[];
  chapterAlertsEnabled?: boolean;
  downloads?: PortableDownload[];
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
  /** Present when the backup carried reader settings. */
  readerSettings: ReaderSettings | null;
  favoritePanels: GalleryPanel[];
  chapterAlertsEnabled: boolean | null;
  /** Chapters downloaded on the old device that are not downloaded here. */
  downloadsToRestore: PortableDownload[];
  stats: {
    bookmarksAdded: number;
    historyMerged: number;
    localMappingsApplied: number;
    galleryFavoritesAdded: number;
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
    readerSettings: source.readerSettings ? { ...source.readerSettings } : undefined,
    favoritePanels: source.favoritePanels ? [...source.favoritePanels] : undefined,
    chapterAlertsEnabled: source.chapterAlertsEnabled,
    downloads: source.downloads ? [...source.downloads] : undefined,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Keeps only reader settings this version knows, with values of the right type. */
function sanitizeReaderSettings(value: unknown): Partial<ReaderSettings> | undefined {
  if (!isObject(value)) return undefined;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(DEFAULT_READER_SETTINGS) as (keyof ReaderSettings)[]) {
    if (key in value && typeof value[key] === typeof DEFAULT_READER_SETTINGS[key]) {
      out[key] = value[key];
    }
  }
  return out as Partial<ReaderSettings>;
}

function sanitizeDownloads(value: unknown): PortableDownload[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter(
    (item): item is PortableDownload =>
      isObject(item) &&
      typeof item.slug === 'string' &&
      item.slug.length > 0 &&
      typeof item.chapter === 'number' &&
      Number.isFinite(item.chapter) &&
      typeof item.seriesTitle === 'string',
  );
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
    readerSettings: sanitizeReaderSettings(obj.readerSettings),
    favoritePanels: Array.isArray(obj.favoritePanels)
      ? obj.favoritePanels.filter((panel) => isObject(panel) && typeof panel.id === 'number')
      : undefined,
    chapterAlertsEnabled:
      typeof obj.chapterAlertsEnabled === 'boolean' ? obj.chapterAlertsEnabled : undefined,
    downloads: sanitizeDownloads(obj.downloads),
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

  const currentPanels = current.favoritePanels ?? [];
  const panelIds = new Set(currentPanels.map((panel) => panel.id));
  const addedPanels = (backup.favoritePanels ?? []).filter((panel) => !panelIds.has(panel.id));

  const downloaded = new Set(
    (current.downloads ?? []).map((d) => `${d.slug.trim().toLowerCase()}::${d.chapter}`),
  );
  const restoreKeys = new Set<string>();
  const downloadsToRestore = (backup.downloads ?? []).filter((d) => {
    const key = `${d.slug.trim().toLowerCase()}::${d.chapter}`;
    if (downloaded.has(key) || restoreKeys.has(key)) return false;
    restoreKeys.add(key);
    return true;
  });

  return {
    readerSettings: backup.readerSettings
      ? { ...DEFAULT_READER_SETTINGS, ...current.readerSettings, ...backup.readerSettings }
      : null,
    favoritePanels: [...currentPanels, ...addedPanels],
    chapterAlertsEnabled: backup.chapterAlertsEnabled ?? null,
    downloadsToRestore,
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
      galleryFavoritesAdded: addedPanels.length,
    },
  };
}
