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

function coverFileRank(fileName: string): number {
  if (!isSupportedImageName(fileName)) return 0;
  const stem = fileName.replace(/\.[^.]+$/, '').trim().toLowerCase();
  if (stem === 'cover') return 3;
  if (stem === 'thumbnail') return 2;
  if (stem === 'thumb') return 1;
  return 0;
}

function buildFolderCoverMap(
  items: { relativePath: string; name: string; uri: string }[],
  stripFirstSegment: boolean,
): Map<string, string> {
  const best = new Map<string, { rank: number; uri: string }>();
  for (const item of items) {
    const rank = coverFileRank(item.name);
    if (rank === 0) continue;
    const parts = item.relativePath.split('/').filter(Boolean);
    const relParts = stripFirstSegment ? parts.slice(1) : parts;
    // Key by top-level series subfolder (or '' for the picked root folder itself).
    const key = relParts.length > 1 ? (relParts[0] ?? '') : '';
    const prev = best.get(key);
    if (!prev || rank > prev.rank) {
      best.set(key, { rank, uri: item.uri });
    }
  }
  const out = new Map<string, string>();
  for (const [k, v] of best.entries()) out.set(k, v.uri);
  return out;
}

interface IndexCbzOptions {
  name: string;
  buffer?: ArrayBuffer | Uint8Array;
  sourceUri?: string;
  keepSourceUri?: boolean;
  archiveBytes?: number;
  seriesTitleHint?: string;
  coverUriOverride?: string;
}

function cleanFolderName(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // keep raw if malformed percent-encoding
  }
  const colonIdx = decoded.lastIndexOf(':');
  if (colonIdx !== -1 && colonIdx < decoded.length - 1) {
    decoded = decoded.slice(colonIdx + 1);
  }
  const slashIdx = decoded.lastIndexOf('/');
  if (slashIdx !== -1 && slashIdx < decoded.length - 1) {
    decoded = decoded.slice(slashIdx + 1);
  }
  const trimmed = decoded.trim();
  return trimmed || undefined;
}

function resolveSeriesTitleAndChapter(
  fileName: string,
  seriesTitleHint?: string,
  fallbackIndex = 1,
): { title: string; chapterNumber: number } {
  const parsed = parseTitleAndChapter(fileName || 'Imported CBZ');
  if (!seriesTitleHint) return parsed;
  return {
    title: seriesTitleHint,
    chapterNumber: Number.isFinite(parsed.chapterNumber) ? parsed.chapterNumber : fallbackIndex,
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
  coverUriOverride,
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

    const coverUri = coverUriOverride ?? (indexed.coverExtracted ? coverOut.uri : null);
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
    coverUri: coverUriOverride ?? firstPage.uri,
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

    const scanned = collectFilesRecursively(
      pickedDir,
      '',
      (name) => isArchiveName(name) || coverFileRank(name) > 0,
    );
    const candidates = scanned
      .filter(({ file }) => isArchiveName(file.name))
      .sort((a, b) => naturalPathCompare(a.relativePath, b.relativePath));

    if (candidates.length === 0) {
      throw new Error('No .cbz or .zip files found in the selected folder.');
    }

    const coverMap = buildFolderCoverMap(
      scanned
        .filter(({ file }) => coverFileRank(file.name) > 0)
        .map(({ file, relativePath }) => ({ relativePath, name: file.name, uri: file.uri })),
      false,
    );

    const rootTitle = cleanFolderName(pickedDir.name) ?? cleanFolderName(pickedDir.uri);
    const created: LocalEntry[] = [];
    for (let i = 0; i < candidates.length; i += ARCHIVE_CONCURRENCY) {
      const batch = candidates.slice(i, i + ARCHIVE_CONCURRENCY);
      const entries = await Promise.all(
        batch.map(({ file, relativePath }) => {
          const parts = relativePath.split('/').filter(Boolean);
          const seriesHint =
            parts.length > 1 ? cleanFolderName(parts[0]) : rootTitle;
          const coverKey = parts.length > 1 ? (parts[0] ?? '') : '';
          return indexCbzArchive({
            name: file.name,
            sourceUri: file.uri,
            keepSourceUri: true,
            archiveBytes: file.size ?? undefined,
            seriesTitleHint: seriesHint,
            coverUriOverride: coverMap.get(coverKey) ?? coverMap.get(''),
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

    const coverMap = buildFolderCoverMap(
      picked
        .filter((item) => !item.relativePath.split('/').some(isHiddenSegment) && coverFileRank(item.file.name) > 0)
        .map((item) => ({
          relativePath: item.relativePath,
          name: item.file.name,
          uri: URL.createObjectURL(item.file),
        })),
      true,
    );

    const created: LocalEntry[] = [];
    for (let i = 0; i < archives.length; i += ARCHIVE_CONCURRENCY) {
      const batch = archives.slice(i, i + ARCHIVE_CONCURRENCY);
      const entries = await Promise.all(
        batch.map(({ file, relativePath }) => {
          const parts = relativePath.split('/').filter(Boolean);
          // Web webkitRelativePath always starts with the picked root folder name.
          const seriesHint =
            parts.length > 2
              ? cleanFolderName(parts[1])
              : cleanFolderName(parts[0]);
          const coverKey = parts.length > 2 ? (parts[1] ?? '') : '';
          return indexCbzArchive({
            name: file.name,
            sourceUri: URL.createObjectURL(file),
            keepSourceUri: true,
            archiveBytes: file.size,
            seriesTitleHint: seriesHint,
            coverUriOverride: coverMap.get(coverKey) ?? coverMap.get(''),
          });
        }),
      );
      created.push(...entries);
    }
    return created;
  }

  return importCbzArchive();
}

function parseChapterNumberFromLabel(label: string, fallback: number): number {
  const clean = label.replace(/[_]+/g, ' ').trim();
  const explicit = clean.match(/(?:ch(?:apter)?\.?|ep(?:isode)?\.?|c\.?|#)\s*(\d+(?:\.\d+)?)/i);
  if (explicit?.[1]) {
    const n = Number(explicit[1]);
    if (Number.isFinite(n)) return n;
  }
  const anyNum = clean.match(/(\d+(?:\.\d+)?)/);
  if (anyNum?.[1]) {
    const n = Number(anyNum[1]);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

/**
 * Imports a folder as a Series following the Kotatsu-Redo layout:
 * - Nested chapter subfolders of images -> one chapter entry per subfolder under the series.
 * - Direct images at the folder root -> single-chapter series entry.
 * - Nested .cbz / .zip archives -> one chapter entry per archive under the series.
 */
export async function importImageFolder(): Promise<LocalEntry[]> {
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

    const seriesTitle =
      cleanFolderName(pickedDir.name) || cleanFolderName(pickedDir.uri) || 'Imported Series';
    const allArchives = collectFilesRecursively(pickedDir, '', isArchiveName).sort((a, b) =>
      naturalPathCompare(a.relativePath, b.relativePath),
    );
    const allImages = collectFilesRecursively(pickedDir, '', isSupportedImageName).sort((a, b) =>
      naturalPathCompare(a.relativePath, b.relativePath),
    );

    if (allArchives.length === 0 && allImages.length === 0) {
      throw new Error('No image files or .cbz archives found in the selected folder.');
    }

    const rootCoverItem = allImages
      .filter((item) => !item.relativePath.includes('/') && coverFileRank(item.file.name) > 0)
      .sort((a, b) => coverFileRank(b.file.name) - coverFileRank(a.file.name))[0];
    const anyCoverItem =
      rootCoverItem ??
      allImages
        .filter((item) => coverFileRank(item.file.name) > 0)
        .sort((a, b) => coverFileRank(b.file.name) - coverFileRank(a.file.name))[0];
    const seriesCoverUri = anyCoverItem?.file.uri ?? undefined;

    const contentImages =
      rootCoverItem && allImages.length > 1
        ? allImages.filter((item) => item.file.uri !== rootCoverItem.file.uri)
        : allImages;

    const created: LocalEntry[] = [];

    if (allArchives.length > 0) {
      for (let i = 0; i < allArchives.length; i += ARCHIVE_CONCURRENCY) {
        const batch = allArchives.slice(i, i + ARCHIVE_CONCURRENCY);
        const entries = await Promise.all(
          batch.map(({ file }) =>
            indexCbzArchive({
              name: file.name,
              sourceUri: file.uri,
              keepSourceUri: true,
              archiveBytes: file.size ?? undefined,
              seriesTitleHint: seriesTitle,
              coverUriOverride: seriesCoverUri,
            }),
          ),
        );
        created.push(...entries);
      }
    }

    if (contentImages.length > 0) {
      const byChapterFolder = new Map<string, FlattenedNativeFile[]>();
      for (const item of contentImages) {
        const lastSlash = item.relativePath.lastIndexOf('/');
        const folderKey = lastSlash === -1 ? '' : item.relativePath.slice(0, lastSlash);
        const list = byChapterFolder.get(folderKey);
        if (list) list.push(item);
        else byChapterFolder.set(folderKey, [item]);
      }

      const sortedGroups = [...byChapterFolder.entries()].sort(([a], [b]) =>
        naturalPathCompare(a, b),
      );

      sortedGroups.forEach(([folderKey, files], idx) => {
        let totalBytes = 0;
        const pages: LocalPage[] = files.map(({ file }, pageIdx) => {
          totalBytes += file.size ?? 0;
          return {
            ordinal: pageIdx + 1,
            uri: file.uri,
            width: 800,
            height: 1200,
          };
        });
        const chapterLabel = folderKey.split('/').filter(Boolean).pop() || '';
        const chapterNumber = folderKey
          ? parseChapterNumberFromLabel(chapterLabel, idx + 1)
          : idx + 1;
        const entry: LocalEntry = {
          id: createId(),
          title: seriesTitle,
          sourceType: 'folder',
          chapterNumber,
          pageCount: pages.length,
          bytes: totalBytes,
          importedAt: Date.now() + idx,
          coverUri: seriesCoverUri ?? pages[0]?.uri ?? null,
          pages,
          mappedSeries: null,
        };
        useLocalLibraryStore.getState().addItem(entry);
        created.push(entry);
      });
    }

    return created;
  }

  if (Platform.OS === 'web') {
    const picked = await pickWebDirectoryFiles();
    if (!picked) return [];

    const archives = picked
      .filter((item) => !item.relativePath.split('/').some(isHiddenSegment) && isArchiveName(item.file.name))
      .sort((a, b) => naturalPathCompare(a.relativePath, b.relativePath));
    const images = picked
      .filter(
        (item) =>
          !item.relativePath.split('/').some(isHiddenSegment) &&
          isSupportedImageName(item.file.name),
      )
      .sort((a, b) => naturalPathCompare(a.relativePath, b.relativePath));

    if (archives.length === 0 && images.length === 0) {
      throw new Error('No image files or .cbz archives found in the selected folder.');
    }

    const firstRel = archives[0]?.relativePath ?? images[0]?.relativePath ?? '';
    const seriesTitle = firstRel.split('/')[0]?.trim() || 'Imported Series';
    const rootCoverWeb = images
      .filter((item) => item.relativePath.split('/').filter(Boolean).length === 2 && coverFileRank(item.file.name) > 0)
      .sort((a, b) => coverFileRank(b.file.name) - coverFileRank(a.file.name))[0];
    const anyCoverWeb =
      rootCoverWeb ??
      images
        .filter((item) => coverFileRank(item.file.name) > 0)
        .sort((a, b) => coverFileRank(b.file.name) - coverFileRank(a.file.name))[0];
    const seriesCoverUri = anyCoverWeb ? URL.createObjectURL(anyCoverWeb.file) : undefined;
    const contentImages =
      rootCoverWeb && images.length > 1
        ? images.filter((item) => item !== rootCoverWeb)
        : images;

    const created: LocalEntry[] = [];

    if (archives.length > 0) {
      for (let i = 0; i < archives.length; i += ARCHIVE_CONCURRENCY) {
        const batch = archives.slice(i, i + ARCHIVE_CONCURRENCY);
        const entries = await Promise.all(
          batch.map(({ file }) =>
            indexCbzArchive({
              name: file.name,
              sourceUri: URL.createObjectURL(file),
              keepSourceUri: true,
              archiveBytes: file.size,
              seriesTitleHint: seriesTitle,
              coverUriOverride: seriesCoverUri,
            }),
          ),
        );
        created.push(...entries);
      }
    }

    if (contentImages.length > 0) {
      const byChapterFolder = new Map<string, WebPickedFile[]>();
      for (const item of contentImages) {
        const parts = item.relativePath.split('/').filter(Boolean);
        // Strip the root series folder segment and the filename segment.
        const chapterKey = parts.length > 2 ? parts.slice(1, -1).join('/') : '';
        const list = byChapterFolder.get(chapterKey);
        if (list) list.push(item);
        else byChapterFolder.set(chapterKey, [item]);
      }

      const sortedGroups = [...byChapterFolder.entries()].sort(([a], [b]) =>
        naturalPathCompare(a, b),
      );

      sortedGroups.forEach(([chapterKey, files], idx) => {
        let totalBytes = 0;
        const pages: LocalPage[] = files.map(({ file }, pageIdx) => {
          totalBytes += file.size;
          return {
            ordinal: pageIdx + 1,
            uri: URL.createObjectURL(file),
            width: 800,
            height: 1200,
          };
        });
        const chapterLabel = chapterKey.split('/').filter(Boolean).pop() || '';
        const chapterNumber = chapterKey
          ? parseChapterNumberFromLabel(chapterLabel, idx + 1)
          : idx + 1;
        const entry: LocalEntry = {
          id: createId(),
          title: seriesTitle,
          sourceType: 'folder',
          chapterNumber,
          pageCount: pages.length,
          bytes: totalBytes,
          importedAt: Date.now() + idx,
          coverUri: seriesCoverUri ?? pages[0]?.uri ?? null,
          pages,
          mappedSeries: null,
        };
        useLocalLibraryStore.getState().addItem(entry);
        created.push(entry);
      });
    }

    return created;
  }

  // Fallback: multi-select images
  const picked = await DocumentPicker.getDocumentAsync({
    type: 'image/*',
    multiple: true,
    copyToCacheDirectory: false,
  });

  if (picked.canceled || picked.assets.length === 0) return [];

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
    id: createId(),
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
  return [entry];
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
async function scanSingleWatchedFolder(
  folder: { uri: string; name: string },
  existingUris: Set<string>,
): Promise<{ added: number; skipped: number }> {
  const rootDir = new Directory(folder.uri);
  const nativeZip = Platform.OS === 'android' ? getNativeLocalZip() : null;
  if (nativeZip) {
    await nativeZip.takePersistablePermission(folder.uri).catch(() => {});
  }

  const scanned = collectFilesRecursively(
    rootDir,
    '',
    (name) => isArchiveName(name) || coverFileRank(name) > 0,
  );
  const candidates = scanned
    .filter(({ file }) => isArchiveName(file.name))
    .sort((a, b) => naturalPathCompare(a.relativePath, b.relativePath));
  const coverMap = buildFolderCoverMap(
    scanned
      .filter(({ file }) => coverFileRank(file.name) > 0)
      .map(({ file, relativePath }) => ({ relativePath, name: file.name, uri: file.uri })),
    false,
  );

  const toImport = candidates.filter(({ file }) => !existingUris.has(file.uri));
  const skipped = candidates.length - toImport.length;
  if (toImport.length === 0) return { added: 0, skipped };

  for (let i = 0; i < toImport.length; i += ARCHIVE_CONCURRENCY) {
    const batch = toImport.slice(i, i + ARCHIVE_CONCURRENCY);
    await Promise.all(
      batch.map(({ file, relativePath }) => {
        existingUris.add(file.uri);
        const parts = relativePath.split('/').filter(Boolean);
        const seriesHint =
          parts.length > 1
            ? cleanFolderName(parts[0])
            : cleanFolderName(folder.name) || cleanFolderName(rootDir.name) || undefined;
        const coverKey = parts.length > 1 ? (parts[0] ?? '') : '';
        return indexCbzArchive({
          name: file.name,
          sourceUri: file.uri,
          keepSourceUri: true,
          archiveBytes: file.size ?? undefined,
          seriesTitleHint: seriesHint,
          coverUriOverride: coverMap.get(coverKey) ?? coverMap.get(''),
        });
      }),
    );
  }

  return { added: toImport.length, skipped };
}

/**
 * Scans all saved auto-scan folders (or a specific folder URI) for new .cbz / .zip
 * archives that are not already indexed in useLocalLibraryStore.
 */
export async function rescanWatchedFolders(
  targetUri?: string,
): Promise<{ added: number; skipped: number }> {
  const { watchedFolders, items } = useLocalLibraryStore.getState();
  const targets = targetUri
    ? watchedFolders.filter((f) => f.uri === targetUri)
    : watchedFolders;
  if (targets.length === 0) {
    throw new Error('No auto-scan folders configured yet.');
  }
  if (Platform.OS === 'web') {
    throw new Error('Auto-rescan is available on Android/iOS native builds.');
  }

  const existingUris = new Set(
    Object.values(items)
      .map((entry) => entry.archiveUri)
      .filter((uri): uri is string => Boolean(uri)),
  );

  let totalAdded = 0;
  let totalSkipped = 0;
  for (const folder of targets) {
    const { added, skipped } = await scanSingleWatchedFolder(folder, existingUris);
    totalAdded += added;
    totalSkipped += skipped;
  }

  return { added: totalAdded, skipped: totalSkipped };
}

/**
 * Prompts the user to pick a Comics/Manga folder, persists SAF read access,
 * adds it to the watched folders list, and immediately scans it for new archives.
 */
export async function addAndScanWatchedFolder(): Promise<{
  folderName: string;
  added: number;
  skipped: number;
} | null> {
  if (Platform.OS === 'web' || typeof Directory.pickDirectoryAsync !== 'function') {
    throw new Error('Auto-scan folders are supported on Android/iOS.');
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

  const folderName =
    cleanFolderName(pickedDir.name) || cleanFolderName(pickedDir.uri) || 'Local Comics';
  useLocalLibraryStore.getState().addWatchedFolder({ uri: pickedDir.uri, name: folderName });
  const { added, skipped } = await rescanWatchedFolders(pickedDir.uri);
  return { folderName, added, skipped };
}
