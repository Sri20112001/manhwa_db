import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import JSZip from 'jszip';

import { useRootStore } from '@manhwa/logic/store';

import { getNativeLocalZip } from './nativeZip';
import { isSupportedImageName, parseTitleAndChapter, sortImageNames } from './naming';
import { localHistorySlug } from './series';
import { useLocalLibraryStore, type LocalEntry, type LocalPage } from './store';

const ROOT_DIR_NAME = 'local-library';
const EXTRACT_BATCH_SIZE = 16;
const ARCHIVE_CONCURRENCY = 3;

interface FlattenedNativeFile {
  file: File;
  relativePath: string;
}

interface WebPickedFile {
  file: globalThis.File;
  relativePath: string;
}

function naturalPathCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function isHiddenSegment(name: string): boolean {
  return name.startsWith('.') || name === '__MACOSX';
}

function collectFilesRecursively(
  dir: Directory,
  prefix: string,
  predicate: (name: string) => boolean,
  out: FlattenedNativeFile[] = [],
): FlattenedNativeFile[] {
  for (const item of dir.list()) {
    if (isHiddenSegment(item.name)) continue;
    const rel = prefix ? `${prefix}/${item.name}` : item.name;
    if (item instanceof File) {
      if (predicate(item.name)) {
        out.push({ file: item, relativePath: rel });
      }
    } else if (item instanceof Directory) {
      collectFilesRecursively(item, rel, predicate, out);
    }
  }
  return out;
}

function pickWebDirectoryFiles(): Promise<WebPickedFile[] | null> {
  if (typeof document === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.setAttribute('webkitdirectory', '');
    input.setAttribute('directory', '');
    input.style.display = 'none';

    let settled = false;
    const finish = (result: WebPickedFile[] | null) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('focus', onFocus);
      input.remove();
      resolve(result);
    };

    const onFocus = () => {
      setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          finish(null);
        }
      }, 300);
    };

    input.addEventListener('change', () => {
      const files = Array.from(input.files ?? []);
      if (files.length === 0) {
        finish(null);
        return;
      }
      finish(
        files.map((file) => ({
          file,
          relativePath:
            (file as globalThis.File & { webkitRelativePath?: string }).webkitRelativePath ||
            file.name,
        })),
      );
    });

    input.addEventListener('cancel', () => finish(null));
    window.addEventListener('focus', onFocus, { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

function isArchiveName(name: string): boolean {
  const lower = name.toLowerCase();
  return lower.endsWith('.cbz') || lower.endsWith('.zip');
}

function entryDir(id: string): Directory {
  return new Directory(Paths.document, ROOT_DIR_NAME, id);
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot !== -1 ? name.slice(dot).toLowerCase() : '.jpg';
}

function createId(): string {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const pendingExtractions = new Map<string, Promise<void>>();

async function writeExtractedPage(
  dir: Directory,
  zip: JSZip,
  zipPath: string,
  index: number,
): Promise<{ uri: string; bytes: number }> {
  const zipEntry = zip.files[zipPath];
  if (!zipEntry) {
    throw new Error(`Missing archive page "${zipPath}".`);
  }
  if (Platform.OS !== 'web') {
    const fileData = await zipEntry.async('uint8array');
    const outName = `page-${String(index + 1).padStart(4, '0')}${extensionOf(zipPath)}`;
    const outFile = new File(dir, outName);
    outFile.create({ overwrite: true });
    outFile.write(fileData);
    return { uri: outFile.uri, bytes: fileData.byteLength };
  }
  const blob = await zipEntry.async('blob');
  return { uri: URL.createObjectURL(blob), bytes: blob.size };
}

interface IndexCbzOptions {
  name: string;
  buffer?: ArrayBuffer | Uint8Array;
  sourceUri?: string;
  keepSourceUri?: boolean;
  archiveBytes?: number;
  seriesTitleHint?: string;
}

function resolveSeriesTitleAndChapter(
  fileName: string,
  seriesTitleHint?: string,
  fallbackIndex = 1,
): { title: string; chapterNumber: number } {
  const parsed = parseTitleAndChapter(fileName || 'Imported CBZ');
  if (!seriesTitleHint) return parsed;
  const base = fileName.replace(/\.(cbz|zip|cbr)$/i, '').replace(/[_]+/g, ' ').trim();
  const explicitNum = base.match(/(?:ch(?:apter)?\.?|ep(?:isode)?\.?|c\.?|#)?\s*(\d+(?:\.\d+)?)/i);
  const chapterNumber = explicitNum?.[1]
    ? Number(explicitNum[1])
    : parsed.chapterNumber || fallbackIndex;
  return {
    title: seriesTitleHint,
    chapterNumber: Number.isFinite(chapterNumber) ? chapterNumber : fallbackIndex,
  };
}

/**
 * Indexes a .cbz / .zip archive by reading only its ZIP central directory
 * and extracting just the first page for the cover thumbnail. On Android native
 * builds, uses LocalZipModule (java.util.zip.ZipFile on Dispatchers.IO) without
 * loading archive bytes into JS memory; falls back to JSZip elsewhere.
 */
async function indexCbzArchive({
  name,
  buffer,
  sourceUri,
  keepSourceUri = false,
  archiveBytes,
  seriesTitleHint,
}: IndexCbzOptions): Promise<LocalEntry> {
  const id = createId();
  const dir = entryDir(id);
  const nativeZip = Platform.OS === 'android' ? getNativeLocalZip() : null;
  const resolvedMeta = resolveSeriesTitleAndChapter(name, seriesTitleHint);

  if (nativeZip && sourceUri) {
    dir.create({ intermediates: true, idempotent: true });
    let persistedArchiveUri = sourceUri;
    if (!keepSourceUri) {
      const archiveOut = new File(dir, 'archive.cbz');
      new File(sourceUri).copy(archiveOut);
      persistedArchiveUri = archiveOut.uri;
    }

    const coverOut = new File(dir, 'cover.jpg');
    const indexed = await nativeZip.indexArchive(persistedArchiveUri, coverOut.uri);
    if (indexed.entries.length === 0) {
      throw new Error(`No images found inside "${name}".`);
    }

    const coverUri = indexed.coverExtracted ? coverOut.uri : null;
    const pages: LocalPage[] = indexed.entries.map((zipPath, i) => ({
      ordinal: i + 1,
      uri: i === 0 && coverUri ? coverUri : '',
      archivePath: zipPath,
      width: 800,
      height: 1200,
    }));

    const entry: LocalEntry = {
      id,
      title: resolvedMeta.title,
      sourceType: 'cbz',
      chapterNumber: resolvedMeta.chapterNumber,
      pageCount: pages.length,
      bytes: archiveBytes ?? 0,
      importedAt: Date.now(),
      coverUri,
      archiveUri: persistedArchiveUri,
      pages,
      mappedSeries: null,
    };

    useLocalLibraryStore.getState().addItem(entry);
    return entry;
  }

  let resolvedBuffer = buffer;
  if (!resolvedBuffer) {
    if (!sourceUri) throw new Error(`Missing archive source for "${name}".`);
    if (Platform.OS === 'web') {
      resolvedBuffer = await (await fetch(sourceUri)).arrayBuffer();
    } else {
      resolvedBuffer = await new File(sourceUri).bytes();
    }
  }

  const zip = await JSZip.loadAsync(resolvedBuffer, { createFolders: false });
  const imagePaths = sortImageNames(
    Object.keys(zip.files).filter((entryName) => {
      const entry = zip.files[entryName];
      if (!entry || entry.dir) return false;
      if (entryName.startsWith('__MACOSX/') || entryName.split('/').some((p) => p.startsWith('.'))) {
        return false;
      }
      return isSupportedImageName(entryName);
    }),
  );

  if (imagePaths.length === 0) {
    throw new Error(`No images found inside "${name}".`);
  }

  let persistedArchiveUri: string | null = sourceUri ?? null;
  if (Platform.OS !== 'web') {
    dir.create({ intermediates: true, idempotent: true });
    if (!keepSourceUri || !persistedArchiveUri) {
      const archiveOut = new File(dir, 'archive.cbz');
      archiveOut.create({ overwrite: true });
      archiveOut.write(
        resolvedBuffer instanceof Uint8Array ? resolvedBuffer : new Uint8Array(resolvedBuffer),
      );
      persistedArchiveUri = archiveOut.uri;
    }
  } else if (!persistedArchiveUri) {
    const webBytes =
      resolvedBuffer instanceof Uint8Array
        ? Uint8Array.from(resolvedBuffer)
        : new Uint8Array(resolvedBuffer);
    persistedArchiveUri = URL.createObjectURL(new Blob([webBytes], { type: 'application/zip' }));
  }

  const firstPage = await writeExtractedPage(dir, zip, imagePaths[0]!, 0);
  const pages: LocalPage[] = imagePaths.map((zipPath, i) => ({
    ordinal: i + 1,
    uri: i === 0 ? firstPage.uri : '',
    archivePath: zipPath,
    width: 800,
    height: 1200,
  }));

  const entry: LocalEntry = {
    id,
    title: resolvedMeta.title,
    sourceType: 'cbz',
    chapterNumber: resolvedMeta.chapterNumber,
    pageCount: pages.length,
    bytes: archiveBytes ?? resolvedBuffer.byteLength,
    importedAt: Date.now(),
    coverUri: firstPage.uri,
    archiveUri: persistedArchiveUri,
    pages,
    mappedSeries: null,
  };

  useLocalLibraryStore.getState().addItem(entry);
  return entry;
}

/**
 * Lazily extracts unextracted CBZ pages for a LocalEntry when opened.
 * Uses native LocalZipModule on Android when available; falls back to JSZip.
 */
export function ensureLocalEntryPagesExtracted(id: string): Promise<void> {
  const existingTask = pendingExtractions.get(id);
  if (existingTask) return existingTask;

  const task = (async () => {
    const entry = useLocalLibraryStore.getState().items[id];
    if (!entry || entry.sourceType !== 'cbz' || !entry.archiveUri) return;
    if (entry.pages.every((p) => Boolean(p.uri))) return;

    const dir = entryDir(id);
    if (Platform.OS !== 'web') {
      dir.create({ intermediates: true, idempotent: true });
    }

    const nextPages = entry.pages.map((p) => ({ ...p }));
    const missingIndices: number[] = [];
    for (let i = 0; i < nextPages.length; i++) {
      if (!nextPages[i]!.uri && nextPages[i]!.archivePath) {
        missingIndices.push(i);
      }
    }

    const nativeZip = Platform.OS === 'android' ? getNativeLocalZip() : null;
    if (nativeZip) {
      for (let start = 0; start < missingIndices.length; start += EXTRACT_BATCH_SIZE) {
        const batch = missingIndices.slice(start, start + EXTRACT_BATCH_SIZE);
        const targets = batch.map((pageIdx) => {
          const archivePath = nextPages[pageIdx]!.archivePath!;
          const outName = `page-${String(pageIdx + 1).padStart(4, '0')}${extensionOf(archivePath)}`;
          return { archivePath, outPath: new File(dir, outName).uri };
        });
        const extractedMap = await nativeZip.extractEntries(entry.archiveUri, targets);
        for (const pageIdx of batch) {
          const page = nextPages[pageIdx]!;
          const uri = page.archivePath ? extractedMap[page.archivePath] : undefined;
          if (uri) {
            nextPages[pageIdx] = { ...page, uri };
          }
        }
        useLocalLibraryStore.getState().updatePages(id, [...nextPages]);
      }
      return;
    }

    let buffer: ArrayBuffer | Uint8Array;
    if (Platform.OS === 'web') {
      const response = await fetch(entry.archiveUri);
      buffer = await response.arrayBuffer();
    } else {
      buffer = await new File(entry.archiveUri).bytes();
    }

    const zip = await JSZip.loadAsync(buffer, { createFolders: false });

    for (let start = 0; start < missingIndices.length; start += EXTRACT_BATCH_SIZE) {
      const batch = missingIndices.slice(start, start + EXTRACT_BATCH_SIZE);
      await Promise.all(
        batch.map(async (pageIdx) => {
          const page = nextPages[pageIdx]!;
          if (!page.archivePath) return;
          const extracted = await writeExtractedPage(dir, zip, page.archivePath, pageIdx);
          nextPages[pageIdx] = { ...page, uri: extracted.uri };
        }),
      );
      useLocalLibraryStore.getState().updatePages(id, [...nextPages]);
    }
  })().finally(() => {
    pendingExtractions.delete(id);
  });

  pendingExtractions.set(id, task);
  return task;
}

/**
 * Prompts the user to pick one or more .cbz / .zip archives, indexes their
 * headers + cover thumbnail immediately, and defers remaining page extraction.
 */
export async function importCbzArchive(): Promise<LocalEntry[]> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/x-cbz', 'application/zip', 'application/octet-stream', '*/*'],
    copyToCacheDirectory: true,
    multiple: true,
  });

  if (picked.canceled || picked.assets.length === 0) return [];

  const created: LocalEntry[] = [];
  for (const asset of picked.assets) {
    created.push(
      await indexCbzArchive({
        name: asset.name || 'Imported CBZ',
        sourceUri: asset.uri,
        archiveBytes: asset.size ?? undefined,
      }),
    );
  }
  return created;
}

/**
 * Picks a folder containing .cbz / .zip archives (on native via SAF Directory picker,
 * or directory picker on web) and indexes every archive's headers in natural path order.
 */
export async function importCbzFolder(): Promise<LocalEntry[]> {
  if (Platform.OS !== 'web' && typeof Directory.pickDirectoryAsync === 'function') {
    let pickedDir: Directory;
    try {
      pickedDir = await Directory.pickDirectoryAsync();
    } catch {
      return [];
    }

    const nativeZip = Platform.OS === 'android' ? getNativeLocalZip() : null;
    if (nativeZip) {
      await nativeZip.takePersistablePermission(pickedDir.uri).catch(() => {});
    }

    const candidates = collectFilesRecursively(pickedDir, '', isArchiveName).sort((a, b) =>
      naturalPathCompare(a.relativePath, b.relativePath),
    );

    if (candidates.length === 0) {
      throw new Error('No .cbz or .zip files found in the selected folder.');
    }

    const rootTitle = pickedDir.name || undefined;
    const created: LocalEntry[] = [];
    for (let i = 0; i < candidates.length; i += ARCHIVE_CONCURRENCY) {
      const batch = candidates.slice(i, i + ARCHIVE_CONCURRENCY);
      const entries = await Promise.all(
        batch.map(({ file }) =>
          indexCbzArchive({
            name: file.name,
            sourceUri: file.uri,
            keepSourceUri: true,
            archiveBytes: file.size ?? undefined,
            seriesTitleHint: rootTitle,
          }),
        ),
      );
      created.push(...entries);
    }
    return created;
  }

  if (Platform.OS === 'web') {
    const picked = await pickWebDirectoryFiles();
    if (!picked) return [];
    const archives = picked
      .filter((item) => !item.relativePath.split('/').some(isHiddenSegment) && isArchiveName(item.file.name))
      .sort((a, b) => naturalPathCompare(a.relativePath, b.relativePath));

    if (archives.length === 0) {
      throw new Error('No .cbz or .zip files found in the selected folder.');
    }

    const rootTitle = archives[0]?.relativePath.split('/')[0] || undefined;
    const created: LocalEntry[] = [];
    for (let i = 0; i < archives.length; i += ARCHIVE_CONCURRENCY) {
      const batch = archives.slice(i, i + ARCHIVE_CONCURRENCY);
      const entries = await Promise.all(
        batch.map(({ file }) =>
          indexCbzArchive({
            name: file.name,
            sourceUri: URL.createObjectURL(file),
            keepSourceUri: true,
            archiveBytes: file.size,
            seriesTitleHint: rootTitle,
          }),
        ),
      );
      created.push(...entries);
    }
    return created;
  }

  return importCbzArchive();
}

/**
 * Imports a folder as a single series by recursively flattening all nested images
 * in natural path order and indexing their URIs in-place without copying files.
 */
export async function importImageFolder(): Promise<LocalEntry | null> {
  const id = createId();

  if (Platform.OS !== 'web' && typeof Directory.pickDirectoryAsync === 'function') {
    let pickedDir: Directory;
    try {
      pickedDir = await Directory.pickDirectoryAsync();
    } catch {
      return null;
    }

    const nativeZip = Platform.OS === 'android' ? getNativeLocalZip() : null;
    if (nativeZip) {
      await nativeZip.takePersistablePermission(pickedDir.uri).catch(() => {});
    }

    const imageFiles = collectFilesRecursively(pickedDir, '', isSupportedImageName).sort((a, b) =>
      naturalPathCompare(a.relativePath, b.relativePath),
    );

    if (imageFiles.length === 0) {
      throw new Error('No image files found in the selected folder.');
    }

    let totalBytes = 0;
    const pages: LocalPage[] = imageFiles.map(({ file }, index) => {
      totalBytes += file.size ?? 0;
      return {
        ordinal: index + 1,
        uri: file.uri,
        width: 800,
        height: 1200,
      };
    });

    const parsed = parseTitleAndChapter(pickedDir.name || 'Imported Series');
    const entry: LocalEntry = {
      id,
      title: parsed.title,
      sourceType: 'folder',
      chapterNumber: parsed.chapterNumber,
      pageCount: pages.length,
      bytes: totalBytes,
      importedAt: Date.now(),
      coverUri: pages[0]?.uri ?? null,
      pages,
      mappedSeries: null,
    };

    useLocalLibraryStore.getState().addItem(entry);
    return entry;
  }

  if (Platform.OS === 'web') {
    const picked = await pickWebDirectoryFiles();
    if (!picked) return null;
    const images = picked
      .filter(
        (item) =>
          !item.relativePath.split('/').some(isHiddenSegment) &&
          isSupportedImageName(item.file.name),
      )
      .sort((a, b) => naturalPathCompare(a.relativePath, b.relativePath));

    if (images.length === 0) {
      throw new Error('No image files found in the selected folder.');
    }

    let totalBytes = 0;
    const pages: LocalPage[] = images.map(({ file }, index) => {
      totalBytes += file.size;
      return {
        ordinal: index + 1,
        uri: URL.createObjectURL(file),
        width: 800,
        height: 1200,
      };
    });

    const rootFolderName = images[0]?.relativePath.split('/')[0] || 'Imported Series';
    const parsed = parseTitleAndChapter(rootFolderName);
    const entry: LocalEntry = {
      id,
      title: parsed.title,
      sourceType: 'folder',
      chapterNumber: parsed.chapterNumber,
      pageCount: pages.length,
      bytes: totalBytes,
      importedAt: Date.now(),
      coverUri: pages[0]?.uri ?? null,
      pages,
      mappedSeries: null,
    };

    useLocalLibraryStore.getState().addItem(entry);
    return entry;
  }

  // Fallback: multi-select images
  const picked = await DocumentPicker.getDocumentAsync({
    type: 'image/*',
    multiple: true,
    copyToCacheDirectory: false,
  });

  if (picked.canceled || picked.assets.length === 0) return null;

  const sortedAssets = [...picked.assets].sort((a, b) => naturalPathCompare(a.name, b.name));

  let totalBytes = 0;
  const pages: LocalPage[] = sortedAssets.map((asset, index) => {
    totalBytes += asset.size ?? 0;
    return {
      ordinal: index + 1,
      uri: asset.uri,
      width: 800,
      height: 1200,
    };
  });

  const parsed = parseTitleAndChapter(sortedAssets[0]?.name ?? 'Imported Series');
  const entry: LocalEntry = {
    id,
    title: parsed.title,
    sourceType: 'folder',
    chapterNumber: parsed.chapterNumber,
    pageCount: pages.length,
    bytes: totalBytes,
    importedAt: Date.now(),
    coverUri: pages[0]?.uri ?? null,
    pages,
    mappedSeries: null,
  };

  useLocalLibraryStore.getState().addItem(entry);
  return entry;
}

export function deleteLocalEntry(id: string): void {
  if (Platform.OS !== 'web') {
    try {
      const dir = entryDir(id);
      if (dir.exists) dir.delete();
    } catch {
      // Ignore cleanup errors
    }
  }
  useLocalLibraryStore.getState().removeItem(id);
  // Drop reading history for the deleted item so Continue Reading never points at it.
  const slug = localHistorySlug(id);
  useRootStore.setState((state) => {
    const { [slug]: _removed, ...lastChapter } = state.lastChapter;
    return {
      readingHistory: state.readingHistory.filter((h) => h.slug !== slug),
      lastChapter,
    };
  });
}

/**
 * Scans the saved root directory for new .cbz / .zip archives that are not
 * already indexed in useLocalLibraryStore, grouping each subfolder as its own series.
 */
export async function rescanWatchedFolder(): Promise<{ added: number; skipped: number }> {
  const { watchedFolderUri, watchedFolderName, items } = useLocalLibraryStore.getState();
  if (!watchedFolderUri) {
    throw new Error('No root folder configured yet.');
  }
  if (Platform.OS === 'web') {
    throw new Error('Auto-rescan is available on Android/iOS native builds.');
  }

  const rootDir = new Directory(watchedFolderUri);
  const nativeZip = Platform.OS === 'android' ? getNativeLocalZip() : null;
  if (nativeZip) {
    await nativeZip.takePersistablePermission(watchedFolderUri).catch(() => {});
  }

  const existingUris = new Set(
    Object.values(items)
      .map((entry) => entry.archiveUri)
      .filter((uri): uri is string => Boolean(uri)),
  );

  const candidates = collectFilesRecursively(rootDir, '', isArchiveName).sort((a, b) =>
    naturalPathCompare(a.relativePath, b.relativePath),
  );

  const toImport = candidates.filter(({ file }) => !existingUris.has(file.uri));
  const skipped = candidates.length - toImport.length;
  if (toImport.length === 0) return { added: 0, skipped };

  for (let i = 0; i < toImport.length; i += ARCHIVE_CONCURRENCY) {
    const batch = toImport.slice(i, i + ARCHIVE_CONCURRENCY);
    await Promise.all(
      batch.map(({ file, relativePath }) => {
        const parts = relativePath.split('/').filter(Boolean);
        const seriesHint =
          parts.length > 1 ? parts[0] : watchedFolderName || rootDir.name || undefined;
        return indexCbzArchive({
          name: file.name,
          sourceUri: file.uri,
          keepSourceUri: true,
          archiveBytes: file.size ?? undefined,
          seriesTitleHint: seriesHint,
        });
      }),
    );
  }

  return { added: toImport.length, skipped };
}

/**
 * Prompts the user to pick a root Comics/Manga folder, persists SAF read access,
 * saves it as the watched root folder, and immediately scans it for new archives.
 */
export async function setAndScanWatchedFolder(): Promise<{
  folderName: string;
  added: number;
  skipped: number;
} | null> {
  if (Platform.OS === 'web' || typeof Directory.pickDirectoryAsync !== 'function') {
    throw new Error('Watched root folder is supported on Android/iOS.');
  }
  let pickedDir: Directory;
  try {
    pickedDir = await Directory.pickDirectoryAsync();
  } catch {
    return null;
  }

  const nativeZip = Platform.OS === 'android' ? getNativeLocalZip() : null;
  if (nativeZip) {
    await nativeZip.takePersistablePermission(pickedDir.uri).catch(() => {});
  }

  const folderName = pickedDir.name || 'Local Comics';
  useLocalLibraryStore.getState().setWatchedFolder(pickedDir.uri, folderName);
  const { added, skipped } = await rescanWatchedFolder();
  return { folderName, added, skipped };
}
