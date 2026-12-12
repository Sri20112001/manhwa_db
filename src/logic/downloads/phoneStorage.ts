import { Alert, Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

import type { ReaderChapterDetail } from '@/api/endpoints/reader';

import {
  PHONE_ROOT_NAME,
  chapterDisplayPath,
  chapterFolderName,
  folderName,
  mimeTypeFor,
  nameFromUri,
  pageFileName,
} from './phoneNames';
import { useDownloadsStore } from './store';

/**
 * Saves downloaded chapters as ordinary image files on the phone, organised as
 * ManhwaDB/<Series>/Chapter 012/001.jpg, so they stay on the device and show up
 * in the Files app and galleries, not only inside this app.
 *
 * Android: the user picks a folder once (Storage Access Framework); the app keeps
 * permission to write there. iOS: files go to the app's folder in the Files app
 * ("On My iPhone > Pornhwa DB > ManhwaDB").
 */

export const phoneStorageSupported = Platform.OS === 'android' || Platform.OS === 'ios';
export const phoneFolderNeedsPicking = Platform.OS === 'android';

const ANDROID_DOWNLOAD_URI =
  'content://com.android.externalstorage.documents/document/primary%3ADownload';

export class PhoneFolderMissingError extends Error {
  constructor() {
    super('No phone folder chosen for downloads');
    this.name = 'PhoneFolderMissingError';
  }
}

export function hasPhoneFolder(): boolean {
  if (!phoneStorageSupported) return false;
  if (!phoneFolderNeedsPicking) return true;
  return Boolean(useDownloadsStore.getState().phoneFolderUri);
}

/** A readable label for the chosen folder, e.g. "Download/ManhwaDB". */
export function phoneFolderLabel(uri: string | null): string | null {
  if (Platform.OS === 'ios') return `Files > On My iPhone > ${PHONE_ROOT_NAME}`;
  if (!uri) return null;
  const last = uri.slice(uri.lastIndexOf('/') + 1);
  try {
    const decoded = decodeURIComponent(last);
    const path = decoded.includes(':') ? decoded.slice(decoded.indexOf(':') + 1) : decoded;
    const base = path || 'Internal storage';
    return nameFromUri(uri).toLowerCase() === PHONE_ROOT_NAME.toLowerCase()
      ? base
      : `${base}/${PHONE_ROOT_NAME}`;
  } catch {
    return PHONE_ROOT_NAME;
  }
}

/** Opens the system folder picker (Android). Resolves false if the user cancels. */
export async function pickPhoneFolder(): Promise<boolean> {
  if (!phoneFolderNeedsPicking) return true;
  try {
    const dir = await Directory.pickDirectoryAsync(ANDROID_DOWNLOAD_URI);
    useDownloadsStore.getState().setPhoneFolder(dir.uri);
    return true;
  } catch {
    return false;
  }
}

/**
 * Before the first download on Android, explains and asks for a folder.
 * Choosing "Not now" turns phone saving off (it can be turned on in Settings).
 */
export function ensurePhoneFolder(): Promise<void> {
  const { saveToPhone } = useDownloadsStore.getState();
  if (!saveToPhone || hasPhoneFolder() || !phoneFolderNeedsPicking) return Promise.resolve();
  return new Promise((resolve) => {
    Alert.alert(
      'Save chapters to your phone?',
      `Pick a folder for your downloads. Chapters are saved there as images, sorted into ${PHONE_ROOT_NAME}/Series/Chapter folders.\n\nTip: open Download, create a folder called ${PHONE_ROOT_NAME}, then select it.`,
      [
        {
          text: 'Not now',
          style: 'cancel',
          onPress: () => {
            useDownloadsStore.getState().setSaveToPhone(false);
            resolve();
          },
        },
        {
          text: 'Choose folder',
          onPress: () => {
            void pickPhoneFolder().then(() => resolve());
          },
        },
      ],
      { cancelable: false },
    );
  });
}

function isSaf(dir: Directory): boolean {
  return dir.uri.startsWith('content://');
}

function childDir(parent: Directory, name: string, cacheKey: string): Directory {
  if (!isSaf(parent)) {
    const dir = new Directory(parent, name);
    dir.create({ intermediates: true, idempotent: true });
    return dir;
  }
  const store = useDownloadsStore.getState();
  const cached = store.phoneFolderCache[cacheKey];
  if (cached) {
    try {
      const dir = new Directory(cached);
      if (dir.exists) return dir;
    } catch {
      // Stale entry; look it up again below.
    }
  }
  const found = parent
    .list()
    .find((entry): entry is Directory => entry instanceof Directory && nameFromUri(entry.uri) === name);
  const dir = found ?? parent.createDirectory(name);
  store.cachePhoneFolder(cacheKey, dir.uri);
  return dir;
}

function rootDir(): Directory {
  if (Platform.OS === 'ios') {
    const dir = new Directory(Paths.document, PHONE_ROOT_NAME);
    dir.create({ intermediates: true, idempotent: true });
    return dir;
  }
  const uri = useDownloadsStore.getState().phoneFolderUri;
  if (!uri) throw new PhoneFolderMissingError();
  const picked = new Directory(uri);
  if (!picked.exists) throw new PhoneFolderMissingError();
  if (nameFromUri(uri).toLowerCase() === PHONE_ROOT_NAME.toLowerCase()) return picked;
  return childDir(picked, PHONE_ROOT_NAME, PHONE_ROOT_NAME);
}

/**
 * Copies a downloaded chapter (whose page URLs are local files) into
 * ManhwaDB/<Series>/Chapter NNN/ on the phone, replacing any earlier copy of
 * the same pages. Returns the folder path for display.
 */
export async function saveChapterToPhone(localDetail: ReaderChapterDetail): Promise<string> {
  if (!phoneStorageSupported) throw new PhoneFolderMissingError();
  const seriesName = folderName(localDetail.series.title, localDetail.series.slug || 'Series');
  const chapterName = chapterFolderName(localDetail.number);

  const root = rootDir();
  const seriesDir = childDir(root, seriesName, `${PHONE_ROOT_NAME}/${seriesName}`);
  const chapterDir = childDir(seriesDir, chapterName, `${PHONE_ROOT_NAME}/${seriesName}/${chapterName}`);

  const saf = isSaf(chapterDir);
  const existing = new Map<string, File>();
  if (saf) {
    for (const entry of chapterDir.list()) {
      if (entry instanceof File) existing.set(nameFromUri(entry.uri), entry);
    }
  }

  const total = localDetail.pages.length;
  for (let index = 0; index < total; index += 1) {
    const page = localDetail.pages[index];
    if (!page) continue;
    const source = new File(page.url);
    const dot = page.url.lastIndexOf('.');
    const name = pageFileName(index, total, dot > page.url.lastIndexOf('/') ? page.url.slice(dot) : '.jpg');

    if (saf) {
      existing.get(name)?.delete();
      const target = chapterDir.createFile(name, mimeTypeFor(name));
      await target.write(await source.bytes());
    } else {
      const target = new File(chapterDir, name);
      if (target.exists) target.delete();
      await source.copy(target);
    }
  }

  return chapterDisplayPath(localDetail.series.title, localDetail.number);
}
