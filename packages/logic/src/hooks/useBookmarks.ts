import { useCallback, useMemo } from 'react';

import {
  activeBookmarkFilterCount,
  bookmarkKey,
  bookmarkSeriesOptions,
  bookmarkTagOptions,
  filterAndSortBookmarks,
} from '@manhwa/logic/bookmarks/selectors';
import { useRootStore } from '@manhwa/logic/store';
import type { ChapterBookmark } from '@manhwa/shared/types/models';

export interface ChapterBookmarkInput {
  pornhwaId: number;
  slug: string;
  seriesTitle: string;
  coverImage: string | null;
  chapterStart: number;
  chapterEnd?: number | null;
  chapterTitle?: string | null;
  description?: string | null;
  tags?: string[];
  /** Zero-based page index when bookmarked inside the reader. */
  page?: number;
}

/**
 * Reactive bookmark state + toggle for a single chapter.
 * The bookmark snapshots the series/chapter metadata so the saved list can
 * render (and deep-link) even when the catalogue query is not in memory.
 */
export function useChapterBookmark(input: ChapterBookmarkInput) {
  const uid = useRootStore((state) => state.uid);
  const id = bookmarkKey(input.pornhwaId, input.chapterStart);
  const existingBookmark = useRootStore((state) =>
    state.bookmarks.find((item) => item.id === id && item.accountId === uid),
  );
  const isBookmarked = Boolean(existingBookmark);
  const toggleChapterBookmark = useRootStore((state) => state.toggleChapterBookmark);
  const pushToast = useRootStore((state) => state.pushToast);

  const enabled =
    input.pornhwaId > 0 &&
    input.chapterStart > 0 &&
    input.slug.length > 0 &&
    input.seriesTitle.length > 0;

  const toggle = useCallback(() => {
    if (!enabled) return;

    const bookmark: ChapterBookmark = {
      id,
      accountId: uid,
      pornhwaId: input.pornhwaId,
      slug: input.slug,
      seriesTitle: input.seriesTitle,
      coverImage: input.coverImage,
      chapterStart: input.chapterStart,
      chapterEnd: input.chapterEnd ?? null,
      chapterTitle: input.chapterTitle ?? null,
      description: input.description ?? null,
      tags: input.tags ? [...input.tags] : [],
      ...(input.page !== undefined ? { page: input.page } : {}),
      bookmarkedAt: Date.now(),
    };

    const added = toggleChapterBookmark(bookmark);
    pushToast(added ? 'Chapter bookmarked' : 'Bookmark removed', added ? 'success' : 'info');
  }, [
    enabled,
    id,
    uid,
    input.pornhwaId,
    input.slug,
    input.seriesTitle,
    input.coverImage,
    input.chapterStart,
    input.chapterEnd,
    input.chapterTitle,
    input.description,
    input.tags,
    input.page,
    toggleChapterBookmark,
    pushToast,
  ]);

  return { isBookmarked, bookmarkedPage: existingBookmark?.page, toggle, enabled };
}

export function useBookmarks() {
  const uid = useRootStore((state) => state.uid);
  const allBookmarks = useRootStore((state) => state.bookmarks);
  const sort = useRootStore((state) => state.bookmarkSort);
  const filters = useRootStore((state) => state.bookmarkFilters);
  const setSort = useRootStore((state) => state.setBookmarkSort);
  const viewMode = useRootStore((state) => state.bookmarkViewMode);
  const setViewMode = useRootStore((state) => state.setBookmarkViewMode);
  const collection = useRootStore((state) => state.bookmarkCollection);
  const setCollection = useRootStore((state) => state.setBookmarkCollection);
  const favoriteChapterIds = useRootStore((state) => state.favoriteChapterIds);
  const toggleFavoriteChapter = useRootStore((state) => state.toggleFavoriteChapter);
  const customCovers = useRootStore((state) => state.customChapterCovers);
  const patchFilters = useRootStore((state) => state.patchBookmarkFilters);
  const toggleSeriesFilter = useRootStore((state) => state.toggleBookmarkSeriesFilter);
  const toggleTagFilter = useRootStore((state) => state.toggleBookmarkTagFilter);
  const resetFilters = useRootStore((state) => state.resetBookmarkFilters);
  const removeChapterBookmark = useRootStore((state) => state.removeChapterBookmark);
  const pushToast = useRootStore((state) => state.pushToast);

  const favoriteIds = useMemo(() => new Set(favoriteChapterIds), [favoriteChapterIds]);

  const bookmarks = useMemo(
    () => allBookmarks.filter((bookmark) => bookmark.accountId === uid),
    [allBookmarks, uid],
  );

  const favoriteBookmarks = useMemo(
    () => bookmarks.filter((bookmark) => favoriteIds.has(bookmark.id)),
    [bookmarks, favoriteIds],
  );

  const visibleBookmarks = useMemo(() => {
    const base = collection === 'favorites' ? favoriteBookmarks : bookmarks;
    return filterAndSortBookmarks(base, filters, sort);
  }, [collection, favoriteBookmarks, bookmarks, filters, sort]);

  const seriesOptions = useMemo(() => bookmarkSeriesOptions(bookmarks), [bookmarks]);
  const tagOptions = useMemo(() => bookmarkTagOptions(bookmarks), [bookmarks]);
  const activeFilterCount = activeBookmarkFilterCount(filters);

  const toggleFavorite = useCallback(
    (bookmark: ChapterBookmark) => {
      const added = toggleFavoriteChapter(bookmark.id);
      pushToast(added ? 'Added to favorite chapters' : 'Removed from favorite chapters', added ? 'success' : 'info');
    },
    [toggleFavoriteChapter, pushToast],
  );

  const removeBookmark = useCallback(
    (bookmark: ChapterBookmark) => {
      removeChapterBookmark(bookmark.id, bookmark.accountId);
      pushToast('Bookmark removed', 'info');
    },
    [removeChapterBookmark, pushToast],
  );

  return {
    bookmarks,
    favoriteBookmarks,
    visibleBookmarks,
    total: bookmarks.length,
    favoritesCount: favoriteBookmarks.length,
    seriesOptions,
    tagOptions,
    sort,
    viewMode,
    collection,
    favoriteIds,
    customCovers,
    filters,
    activeFilterCount,
    setSort,
    setViewMode,
    setCollection,
    toggleFavorite,
    patchFilters,
    toggleSeriesFilter,
    toggleTagFilter,
    resetFilters,
    removeBookmark,
  };
}
