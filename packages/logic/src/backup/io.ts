import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { useDownloadsStore } from '@manhwa/logic/downloads/store';
import { useLocalLibraryStore } from '@manhwa/logic/localLibrary/store';
import { useRootStore } from '@manhwa/logic/store';

import {
  buildKotatsuBackupZipBytes,
  mergeKotatsuBackupIntoState,
  parseKotatsuBackupZip,
} from './kotatsu';
import {
  buildBackupPayload,
  mergeBackupIntoState,
  parseBackupJson,
  type PortableDownload,
} from './schema';

export interface BackupImportSummary {
  bookmarksAdded: number;
  historyMerged: number;
  localMappingsApplied: number;
  galleryFavoritesAdded: number;
  readerSettingsRestored: boolean;
  /** Chapters that were downloaded on the old device; the app offers to download them again. */
  downloadsToRestore: PortableDownload[];
}

function backupFileName(): string {
  const date = new Date().toISOString().slice(0, 10);
  return `inkshelf-backup-${date}.json`;
}

function getCurrentSourceState() {
  const root = useRootStore.getState();
  const local = useLocalLibraryStore.getState();
  return {
    uid: root.uid,
    bookmarks: root.bookmarks,
    favoriteChapterIds: root.favoriteChapterIds,
    bookmarkViewMode: root.bookmarkViewMode,
    bookmarkCollection: root.bookmarkCollection,
    readingHistory: root.readingHistory,
    lastChapter: root.lastChapter,
    themeMode: root.themeMode,
    textSize: root.textSize,
    accentColor: root.accentColor,
    localItems: local.items,
    readerSettings: root.readerSettings,
    favoritePanels: root.favoritePanels,
    chapterAlertsEnabled: root.chapterAlertsEnabled,
    downloads: Object.values(useDownloadsStore.getState().items).map((item) => ({
      slug: item.slug,
      chapter: item.chapter,
      seriesTitle: item.seriesTitle,
    })),
  };
}

/**
 * Exports bookmarks, favorites, reading history, app and reader settings, gallery favorites,
 * the list of downloaded chapters, and local series mappings
 * as a portable `.json` backup file for saving or transferring to another device.
 */
export async function exportBackupToJsonFile(): Promise<{ filename: string }> {
  const payload = buildBackupPayload(getCurrentSourceState());
  const json = JSON.stringify(payload, null, 2);
  const filename = backupFileName();

  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return { filename };
  }

  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(json);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('File sharing is not available on this device.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Export InkShelf JSON Backup',
    UTI: 'public.json',
  });

  return { filename };
}

/**
 * Picks an InkShelf `.json` backup file and merges its bookmarks, favorites,
 * reading history, settings, and matching local series mappings into this device.
 */
export async function importBackupFromJsonFile(): Promise<BackupImportSummary | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];

  let raw: string;
  if (Platform.OS === 'web') {
    const response = await fetch(asset.uri);
    raw = await response.text();
  } else {
    raw = await new File(asset.uri).text();
  }

  const backup = parseBackupJson(raw);
  const merged = mergeBackupIntoState(getCurrentSourceState(), backup);

  useRootStore.setState({
    bookmarks: merged.bookmarks,
    favoriteChapterIds: merged.favoriteChapterIds,
    bookmarkViewMode: merged.bookmarkViewMode,
    bookmarkCollection: merged.bookmarkCollection,
    readingHistory: merged.readingHistory,
    lastChapter: merged.lastChapter,
    themeMode: merged.settings.themeMode,
    textSize: merged.settings.textSize,
    accentColor: merged.settings.accentColor,
    favoritePanels: merged.favoritePanels,
    ...(merged.readerSettings ? { readerSettings: merged.readerSettings } : {}),
    ...(merged.chapterAlertsEnabled !== null
      ? { chapterAlertsEnabled: merged.chapterAlertsEnabled }
      : {}),
  });

  useLocalLibraryStore.setState({
    items: merged.localItems,
  });

  return {
    ...merged.stats,
    readerSettingsRestored: merged.readerSettings !== null,
    downloadsToRestore: merged.downloadsToRestore,
  };
}

/**
 * Exports reading history and bookmarks as a Kotatsu-compatible `.bk.zip` archive
 * that can be restored directly inside Kotatsu / Kotatsu-Redo.
 */
export async function exportKotatsuBackupFile(): Promise<{ filename: string }> {
  const root = useRootStore.getState();
  const local = useLocalLibraryStore.getState();
  const bytes = await buildKotatsuBackupZipBytes({
    readingHistory: root.readingHistory,
    bookmarks: root.bookmarks,
    localItems: local.items,
  });
  const date = new Date().toISOString().slice(0, 10);
  const filename = `inkshelf-kotatsu-${date}.bk.zip`;

  if (Platform.OS === 'web') {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return { filename };
  }

  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(bytes);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('File sharing is not available on this device.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/zip',
    dialogTitle: 'Export Kotatsu Backup (.bk.zip)',
    UTI: 'public.zip-archive',
  });

  return { filename };
}

/**
 * Imports a Kotatsu / Kotatsu-Redo `.bk.zip` (or `.zip`) backup archive and
 * merges its reading history and bookmarks into InkShelf.
 */
export async function importKotatsuBackupFile(): Promise<{
  bookmarksAdded: number;
  historyMerged: number;
} | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/zip', 'application/octet-stream', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];

  let bytes: ArrayBuffer | Uint8Array;
  if (Platform.OS === 'web') {
    const response = await fetch(asset.uri);
    bytes = await response.arrayBuffer();
  } else {
    bytes = await new File(asset.uri).bytes();
  }

  const localItems = useLocalLibraryStore.getState().items;
  const parsed = await parseKotatsuBackupZip(bytes, localItems);
  const root = useRootStore.getState();
  const merged = mergeKotatsuBackupIntoState(parsed, {
    uid: root.uid,
    bookmarks: root.bookmarks,
    readingHistory: root.readingHistory,
  });

  useRootStore.setState({
    bookmarks: merged.bookmarks,
    readingHistory: merged.readingHistory,
  });

  return {
    bookmarksAdded: merged.bookmarksAdded,
    historyMerged: merged.historyMerged,
  };
}
