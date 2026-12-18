import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import JSZip from 'jszip';

import { isSupportedImageName, parseTitleAndChapter, sortImageNames } from './naming';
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
  buffer: ArrayBuffer | Uint8Array;
  sourceUri?: string;
  keepSourceUri?: boolean;
  archiveBytes?: number;
}

/**
 * Indexes a .cbz / .zip archive by reading only its ZIP central directory
 * and extracting just the first page for the cover thumbnail. Remaining pages
 * are extracted lazily when the entry is opened in LocalReaderScreen.
 */
async function indexCbzArchive({
  name,
  buffer,
  sourceUri,
  keepSourceUri = false,
  archiveBytes,
}: IndexCbzOptions): Promise<LocalEntry> {
  const id = createId();
  const zip = await JSZip.loadAsync(buffer, { createFolders: false });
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
  const dir = entryDir(id);

  if (Platform.OS !== 'web') {
    dir.create({ intermediates: true, idempotent: true });
    if (!keepSourceUri || !persistedArchiveUri) {
      const archiveOut = new File(dir, 'archive.cbz');
      archiveOut.create({ overwrite: true });
      archiveOut.write(buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer));
      persistedArchiveUri = archiveOut.uri;
    }
  } else if (!persistedArchiveUri) {
    const webBytes = buffer instanceof Uint8Array ? Uint8Array.from(buffer) : new Uint8Array(buffer);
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

  const parsed = parseTitleAndChapter(name || 'Imported CBZ');
  const entry: LocalEntry = {
    id,
    title: parsed.title,
    sourceType: 'cbz',
    chapterNumber: parsed.chapterNumber,
    pageCount: pages.length,
    bytes: archiveBytes ?? buffer.byteLength,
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
 * Commits the first batch immediately so reading starts without waiting
 * for the entire archive to finish decompressing.
 */
export function ensureLocalEntryPagesExtracted(id: string): Promise<void> {
  const existingTask = pendingExtractions.get(id);
  if (existingTask) return existingTask;

  const task = (async () => {
    const entry = useLocalLibraryStore.getState().items[id];
    if (!entry || entry.sourceType !== 'cbz' || !entry.archiveUri) return;
    if (entry.pages.every((p) => Boolean(p.uri))) return;

    let buffer: ArrayBuffer | Uint8Array;
    if (Platform.OS === 'web') {
      const response = await fetch(entry.archiveUri);
      buffer = await response.arrayBuffer();
    } else {
      buffer = await new File(entry.archiveUri).bytes();
    }

    const zip = await JSZip.loadAsync(buffer, { createFolders: false });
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
    let buffer: ArrayBuffer | Uint8Array;
    if (Platform.OS === 'web') {
      const response = await fetch(asset.uri);
      buffer = await response.arrayBuffer();
    } else {
      const sourceFile = new File(asset.uri);
      buffer = await sourceFile.bytes();
    }
    created.push(
      await indexCbzArchive({
        name: asset.name || 'Imported CBZ',
        buffer,
        sourceUri: Platform.OS === 'web' ? asset.uri : undefined,
        archiveBytes: asset.size ?? buffer.byteLength,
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

    const candidates = collectFilesRecursively(pickedDir, '', isArchiveName).sort((a, b) =>
      naturalPathCompare(a.relativePath, b.relativePath),
    );

    if (candidates.length === 0) {
      throw new Error('No .cbz or .zip files found in the selected folder.');
    }

    const created: LocalEntry[] = [];
    for (let i = 0; i < candidates.length; i += ARCHIVE_CONCURRENCY) {
      const batch = candidates.slice(i, i + ARCHIVE_CONCURRENCY);
      const entries = await Promise.all(
        batch.map(async ({ file }) => {
          const buffer = await file.bytes();
          return indexCbzArchive({
            name: file.name,
            buffer,
            sourceUri: file.uri,
            keepSourceUri: true,
            archiveBytes: file.size ?? buffer.byteLength,
          });
        }),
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

    const created: LocalEntry[] = [];
    for (let i = 0; i < archives.length; i += ARCHIVE_CONCURRENCY) {
      const batch = archives.slice(i, i + ARCHIVE_CONCURRENCY);
      const entries = await Promise.all(
        batch.map(async ({ file }) => {
          const buffer = await file.arrayBuffer();
          return indexCbzArchive({
            name: file.name,
            buffer,
            sourceUri: URL.createObjectURL(file),
            keepSourceUri: true,
            archiveBytes: file.size,
          });
        }),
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
}
