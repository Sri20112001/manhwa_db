import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

import { useRootStore } from '@manhwa/logic/store';

export function chapterCoverKey(slug: string, chapterNumber: number): string {
  return `${slug.trim().toLowerCase()}::${chapterNumber}`;
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot !== -1 ? name.slice(dot).toLowerCase() : '.jpg';
}

/**
 * Lets the user pick a local photo and saves it as a custom thumbnail/cover
 * for the given chapter. Returns the saved URI or null if cancelled.
 */
export async function pickAndSaveChapterCover(
  slug: string,
  chapterNumber: number,
): Promise<string | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: 'image/*',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];
  const key = chapterCoverKey(slug, chapterNumber);

  let finalUri = asset.uri;
  if (Platform.OS !== 'web') {
    const dir = new Directory(Paths.document, 'custom-covers');
    dir.create({ intermediates: true, idempotent: true });
    const safeName = `${key.replace(/[^a-z0-9_-]/gi, '_')}-${Date.now()}${extensionOf(asset.name)}`;
    const dest = new File(dir, safeName);
    new File(asset.uri).copy(dest);
    finalUri = dest.uri;
  }

  useRootStore.getState().setCustomChapterCover(key, finalUri);
  return finalUri;
}

export function clearChapterCover(slug: string, chapterNumber: number): void {
  const key = chapterCoverKey(slug, chapterNumber);
  useRootStore.getState().setCustomChapterCover(key, null);
}
