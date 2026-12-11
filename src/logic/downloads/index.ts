import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

import type { ReaderChapterDetail, ReaderChapterPage } from '@/api/endpoints/reader';

import { downloadId, useDownloadsStore, type DownloadedChapter } from './store';

export { downloadId, useDownloadsStore, type DownloadedChapter } from './store';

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
  const match = /\.(webp|jpe?g|png|gif|avif)(?:[?#]|$)/i.exec(url);
  return match ? `.${match[1]!.toLowerCase()}` : '.img';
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

const inFlight = new Map<string, Promise<void>>();

/**
 * Saves every page of a chapter to the device, plus the chapter details with
 * local file paths, so it opens without a connection. Throws if any page
 * fails; partial downloads are removed.
 */
export function downloadChapter(detail: ReaderChapterDetail, slug: string): Promise<void> {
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

      const localPages: ReaderChapterPage[] = new Array(total);
      await runPool(
        detail.pages.map((page, index) => ({ page, index })),
        CONCURRENCY,
        async ({ page, index }) => {
          const name = `${String(index + 1).padStart(4, '0')}${extensionOf(page.url)}`;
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
