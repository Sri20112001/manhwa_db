import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import JSZip from 'jszip';

import { isSupportedImageName, parseTitleAndChapter, sortImageNames } from './naming';
import { useLocalLibraryStore, type LocalEntry, type LocalPage } from './store';

const ROOT_DIR_NAME = 'local-library';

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

/**
 * Prompts the user to pick a .cbz or .zip archive, extracts all images in
 * natural page order into app storage, and adds it to the Local Library.
 */
export async function importCbzArchive(): Promise<LocalEntry | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/x-cbz', 'application/zip', 'application/octet-stream', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];
  const id = createId();

  let buffer: ArrayBuffer | Uint8Array;
  if (Platform.OS === 'web') {
    const response = await fetch(asset.uri);
    buffer = await response.arrayBuffer();
  } else {
    const sourceFile = new File(asset.uri);
    buffer = await sourceFile.bytes();
  }

  const zip = await JSZip.loadAsync(buffer);
  const imagePaths = sortImageNames(
    Object.keys(zip.files).filter((name) => {
      const entry = zip.files[name];
      if (!entry || entry.dir) return false;
      if (name.startsWith('__MACOSX/') || name.split('/').some((p) => p.startsWith('.'))) {
        return false;
      }
      return isSupportedImageName(name);
    }),
  );

  if (imagePaths.length === 0) {
    throw new Error('No images found inside the selected archive.');
  }

  const pages: LocalPage[] = [];
  let totalBytes = 0;

  if (Platform.OS !== 'web') {
    const dir = entryDir(id);
    dir.create({ intermediates: true, idempotent: true });

    for (let i = 0; i < imagePaths.length; i++) {
      const zipPath = imagePaths[i]!;
      const fileData = await zip.files[zipPath]!.async('uint8array');
      totalBytes += fileData.byteLength;
      const outName = `page-${String(i + 1).padStart(4, '0')}${extensionOf(zipPath)}`;
      const outFile = new File(dir, outName);
      outFile.create({ overwrite: true });
      outFile.write(fileData);
      pages.push({ ordinal: i + 1, uri: outFile.uri, width: 800, height: 1200 });
    }
  } else {
    for (let i = 0; i < imagePaths.length; i++) {
      const zipPath = imagePaths[i]!;
      const blob = await zip.files[zipPath]!.async('blob');
      totalBytes += blob.size;
      const uri = URL.createObjectURL(blob);
      pages.push({ ordinal: i + 1, uri, width: 800, height: 1200 });
    }
  }

  const parsed = parseTitleAndChapter(asset.name || 'Imported CBZ');
  const entry: LocalEntry = {
    id,
    title: parsed.title,
    sourceType: 'cbz',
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

/**
 * Imports a folder of images (on native via SAF Directory picker, or via
 * multi-image DocumentPicker on web/fallback) into the Local Library.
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

    const entries = pickedDir.list();
    const imageFiles = entries
      .filter((item): item is File => item instanceof File && isSupportedImageName(item.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    if (imageFiles.length === 0) {
      throw new Error('No image files found in the selected folder.');
    }

    const destDir = entryDir(id);
    destDir.create({ intermediates: true, idempotent: true });

    const pages: LocalPage[] = [];
    let totalBytes = 0;

    for (let i = 0; i < imageFiles.length; i++) {
      const src = imageFiles[i]!;
      const outName = `page-${String(i + 1).padStart(4, '0')}${extensionOf(src.name)}`;
      const destFile = new File(destDir, outName);
      src.copy(destFile);
      totalBytes += src.size ?? 0;
      pages.push({ ordinal: i + 1, uri: destFile.uri, width: 800, height: 1200 });
    }

    const parsed = parseTitleAndChapter(pickedDir.name || 'Imported Folder');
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

  // Fallback / Web: multi-select images
  const picked = await DocumentPicker.getDocumentAsync({
    type: 'image/*',
    multiple: true,
    copyToCacheDirectory: true,
  });

  if (picked.canceled || picked.assets.length === 0) return null;

  const sortedAssets = [...picked.assets].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
  );

  const pages: LocalPage[] = [];
  let totalBytes = 0;

  if (Platform.OS !== 'web') {
    const destDir = entryDir(id);
    destDir.create({ intermediates: true, idempotent: true });

    for (let i = 0; i < sortedAssets.length; i++) {
      const asset = sortedAssets[i]!;
      const outName = `page-${String(i + 1).padStart(4, '0')}${extensionOf(asset.name)}`;
      const destFile = new File(destDir, outName);
      new File(asset.uri).copy(destFile);
      totalBytes += asset.size ?? 0;
      pages.push({ ordinal: i + 1, uri: destFile.uri, width: 800, height: 1200 });
    }
  } else {
    sortedAssets.forEach((asset, i) => {
      totalBytes += asset.size ?? 0;
      pages.push({ ordinal: i + 1, uri: asset.uri, width: 800, height: 1200 });
    });
  }

  const parsed = parseTitleAndChapter(sortedAssets[0]?.name ?? 'Imported Images');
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
