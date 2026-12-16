import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import type { ReaderChapterDetail } from '@manhwa/api/endpoints/reader';
import { getTrackingEntry } from '@manhwa/api/endpoints/tracking';
import { toTrackingEntry } from '@manhwa/logic/mappers/pornhwa';
import { queryKeys } from '@manhwa/logic/query/keys';
import { findHistory } from '@manhwa/logic/reading/history';
import { buildProgressUpdate } from '@manhwa/logic/reading/progress';
import { useRootStore } from '@manhwa/logic/store';
import { DEFAULT_READER_SETTINGS, type ReaderSettings } from '@manhwa/logic/store/readerPrefs.slice';
import { enqueueTrackingProgress } from '@manhwa/logic/usecases/queueTrackingWrite';
import type { TrackingEntry } from '@manhwa/shared/types/models';

import { prefetchReaderChapter } from './useReaderChapter';

/** Reader settings merged over the defaults, so new options get a value. */
export function useReaderSettings(): ReaderSettings {
  const stored = useRootStore((state) => state.readerSettings);
  return { ...DEFAULT_READER_SETTINGS, ...stored };
}

const SAVE_INTERVAL_MS = 1_500;
/** Start preloading the next chapter once this share of pages is behind the reader. */
const PREFETCH_AT = 0.6;

interface ReadingSessionOptions {
  slug: string;
  detail: ReaderChapterDetail | null;
  /** Cover and title from the catalogue, used when the reader page lacks them. */
  fallbackTitle?: string;
  fallbackCover?: string | null;
  fallbackPornhwaId?: number;
}

/**
 * Everything the reader remembers while a chapter is open: the page for
 * "continue reading", the history entry, preloading the next chapter, and
 * updating library progress once the chapter is finished.
 */
export function useReadingSession({
  slug,
  detail,
  fallbackTitle,
  fallbackCover,
  fallbackPornhwaId,
}: ReadingSessionOptions) {
  const queryClient = useQueryClient();
  const recordReading = useRootStore((state) => state.recordReading);
  const hasKey = useRootStore((state) => state.hasKey);
  const settings = useReaderSettings();

  const pageRef = useRef(0);
  const lastSavedAt = useRef(0);
  const prefetched = useRef<number | null>(null);
  const tracked = useRef<string | null>(null);
  const finishedRef = useRef(false);

  const chapterNumber = detail?.number ?? null;

  /** Saved page for this chapter, read once when it opens. */
  const initialPage = useMemo(() => {
    if (chapterNumber == null) return 0;
    const saved = findHistory(useRootStore.getState().readingHistory, slug, chapterNumber);
    return saved && !saved.finished ? saved.page : 0;
  }, [slug, chapterNumber]);

  const save = useCallback(
    (finished: boolean) => {
      if (!detail) return;
      recordReading({
        slug,
        chapter: detail.number,
        chapterTitle: detail.title,
        seriesTitle: detail.series.title || fallbackTitle || slug,
        coverImage: detail.series.cover || fallbackCover || null,
        pornhwaId: detail.series.pornhwaId || fallbackPornhwaId || 0,
        page: pageRef.current,
        pageCount: detail.pages.length,
        finished,
        nextChapter: detail.next?.number ?? null,
      });
      lastSavedAt.current = Date.now();
    },
    [detail, fallbackCover, fallbackPornhwaId, fallbackTitle, recordReading, slug],
  );

  // Start each chapter from its saved page and record it as soon as it opens.
  useEffect(() => {
    pageRef.current = initialPage;
    finishedRef.current = false;
  }, [initialPage, chapterNumber]);

  useEffect(() => {
    if (detail) save(false);
  }, [detail, save]);

  // Save the last page when leaving the chapter.
  useEffect(
    () => () => {
      if (detail && !finishedRef.current) save(false);
    },
    [detail, save],
  );

  const syncProgress = useCallback(async () => {
    if (!detail || !hasKey || !settings.autoTrack) return;
    const key = `${slug}:${detail.number}`;
    if (tracked.current === key) return;
    tracked.current = key;
    try {
      const entry = await queryClient.fetchQuery<TrackingEntry | null>({
        queryKey: queryKeys.trackingEntry(slug),
        queryFn: async () => {
          try {
            return toTrackingEntry((await getTrackingEntry(slug)).data);
          } catch (error) {
            if (error && typeof error === 'object' && 'status' in error && error.status === 404) {
              return null;
            }
            throw error;
          }
        },
        staleTime: 30_000,
      });
      const body = buildProgressUpdate(entry, detail.number);
      if (body) enqueueTrackingProgress(slug, body);
    } catch {
      // Could not read the library entry (offline or signed out); allow a later retry.
      tracked.current = null;
    }
  }, [detail, hasKey, queryClient, settings.autoTrack, slug]);

  /** Call whenever the visible page changes. */
  const onPageChange = useCallback(
    (page: number) => {
      if (!detail) return;
      pageRef.current = page;
      const total = detail.pages.length;

      if (
        detail.next &&
        prefetched.current !== detail.next.number &&
        total > 0 &&
        (page + 1) / total >= PREFETCH_AT
      ) {
        prefetched.current = detail.next.number;
        void prefetchReaderChapter(queryClient, slug, detail.next.number);
      }

      if (Date.now() - lastSavedAt.current > SAVE_INTERVAL_MS) save(finishedRef.current);
    },
    [detail, queryClient, save, slug],
  );

  /** Call when the end of the chapter comes into view. */
  const onChapterEnd = useCallback(() => {
    if (!detail || finishedRef.current) return;
    finishedRef.current = true;
    pageRef.current = Math.max(0, detail.pages.length - 1);
    save(true);
    void syncProgress();
    if (detail.next && prefetched.current !== detail.next.number) {
      prefetched.current = detail.next.number;
      void prefetchReaderChapter(queryClient, slug, detail.next.number);
    }
  }, [detail, queryClient, save, slug, syncProgress]);

  return {
    initialPage,
    onPageChange,
    onChapterEnd,
    settings,
  };
}
