import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

import type { ReaderChapterDetail, ReaderChapterPage } from '@manhwa/api/endpoints/reader';

import { gallerySupported, saveChapterToGallery } from './gallery';
import { downloadId, useDownloadsStore, type DownloadedChapter } from './store';

export { downloadId, useDownloadsStore, type DownloadedChapter } from './store';
export {
  galleryLocationLabel,
  gallerySupported,
  openGallery,
  saveGalleryPanelsToLibrary,
} from './gallery';

export interface DownloadResult {
  /** True when the chapter was also copied into the phone's gallery. */
  gallerySaved: boolean;
  /** True when the gallery copy failed; the offline copy is still fine. */
  galleryFailed: boolean;
}

/** Mirrors a saved chapter into the phone's gallery. Never throws. */
async function copyToGallery(localDetail: ReaderChapterDetail): Promise<DownloadResult> {
  if (!gallerySupported) return { gallerySaved: false, galleryFailed: false };
  const gallerySaved = await saveChapterToGallery(localDetail);
  return { gallerySaved, galleryFailed: !gallerySaved };
}

/** The web build has no app file system to save chapters into. */
export const downloadsSupported = Platform.OS !== 'web';

const CONCURRENCY = 3;
const META_FILE = 'chapter.json';

function safeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, '_') || '_';
}

function rootDir(): Directory {
  return new Directory(Paths.document, 'downloads');
}

function chapterDir(slug: string, chapter: number): Directory {
  return new Directory(rootDir(), safeSegment(slug.toLowerCase()), safeSegment(String(chapter)));
}

function extensionOf(url: string): string {
  const match = /\.(webp|jpe?g|png|gif|avif|heic|heif)(?:[?#]|$)/i.exec(url);
  // MediaLibrary and expo-image recognise real image extensions; ".jpg" is a
  // safe fallback for the rare extension-less page URL.
  return match ? `.${match[1]!.toLowerCase()}` : '.jpg';
}

async function runPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++] as T;
      await worker(item);
    }
  });
  await Promise.all(runners);
}

const inFlight = new Map<string, Promise<DownloadResult>>();

/**
 * Saves every page of a chapter to the device, plus the chapter details with
 * local file paths, so it opens without a connection. Throws if any page
 * fails; partial downloads are removed. The pages are also mirrored into the
 * phone's gallery automatically (see `gallery.ts`).
 */
export function downloadChapter(detail: ReaderChapterDetail, slug: string): Promise<DownloadResult> {
  const id = downloadId(slug, detail.number);
  const existing = inFlight.get(id);
  if (existing) return existing;

  const task = (async () => {
    const store = useDownloadsStore.getState();
    const dir = chapterDir(slug, detail.number);
    const total = detail.pages.length;
    let done = 0;
    store.setProgress(id, { done, total });

    try {
      if (dir.exists) dir.delete();
      dir.create({ intermediates: true });

      // Readable, unique file names (series-chapter-page.jpg) so the gallery
      // copy is easy to identify and never collides inside an album.
      const prefix = `${safeSegment(slug)}-${safeSegment(String(detail.number))}`;
      const localPages: ReaderChapterPage[] = new Array(total);
      await runPool(
        detail.pages.map((page, index) => ({ page, index })),
        CONCURRENCY,
        async ({ page, index }) => {
          const name = `${prefix}-${String(index + 1).padStart(3, '0')}${extensionOf(page.url)}`;
          const file = await File.downloadFileAsync(page.url, new File(dir, name));
          localPages[index] = { ...page, url: file.uri, placeholder: undefined, lead: undefined };
          done += 1;
          useDownloadsStore.getState().setProgress(id, { done, total });
        },
      );

      const localDetail: ReaderChapterDetail = { ...detail, pages: localPages };
      const meta = new File(dir, META_FILE);
      meta.create({ overwrite: true });
      meta.write(JSON.stringify(localDetail));

      const item: DownloadedChapter = {
        id,
        slug,
        chapter: detail.number,
        chapterTitle: detail.title,
        seriesTitle: detail.series.title,
        coverImage: detail.series.cover || null,
        pageCount: total,
        bytes: dir.size ?? 0,
        downloadedAt: Date.now(),
      };
      useDownloadsStore.getState().setItem(item);
      return await copyToGallery(localDetail);
    } catch (error) {
      try {
        if (dir.exists) dir.delete();
      } catch {
        // Nothing more to clean up.
      }
      throw error;
    } finally {
      useDownloadsStore.getState().setProgress(id, null);
      inFlight.delete(id);
    }
  })();

  inFlight.set(id, task);
  return task;
}

/** The saved copy of a chapter, or null when it is not downloaded. */
export async function getDownloadedChapter(
  slug: string,
  chapter: number | string,
): Promise<ReaderChapterDetail | null> {
  if (!downloadsSupported) return null;
  const id = downloadId(slug, chapter);
  if (!useDownloadsStore.getState().items[id]) return null;
  try {
    const meta = new File(chapterDir(slug, Number(chapter)), META_FILE);
    if (!meta.exists) {
      useDownloadsStore.getState().removeItem(id);
      return null;
    }
    return JSON.parse(await meta.text()) as ReaderChapterDetail;
  } catch {
    return null;
  }
}

export function deleteDownload(slug: string, chapter: number): void {
  const id = downloadId(slug, chapter);
  try {
    const dir = chapterDir(slug, chapter);
    if (dir.exists) dir.delete();
  } catch {
    // The files may already be gone; drop the record regardless.
  }
  useDownloadsStore.getState().removeItem(id);
}

export function deleteAllDownloads(): void {
  try {
    const dir = rootDir();
    if (dir.exists) dir.delete();
  } catch {
    // Ignore; the index is cleared below.
  }
  useDownloadsStore.getState().clearItems();
}
