import type { StateCreator } from 'zustand';

import { toggleBookmarkInList } from '@manhwa/logic/bookmarks/selectors';
import { DEFAULT_BOOKMARK_FILTERS } from '@manhwa/shared/types/filters';
import type { BookmarkFilters, BookmarkSort } from '@manhwa/shared/types/filters';
import type { ChapterBookmark } from '@manhwa/shared/types/models';

import type { RootState } from './index';

export type BookmarkViewMode = 'flat' | 'series';
export type BookmarkCollection = 'all' | 'favorites';

export interface BookmarksSlice {
  bookmarks: ChapterBookmark[];
  bookmarkSort: BookmarkSort;
  bookmarkFilters: BookmarkFilters;
  bookmarkViewMode: BookmarkViewMode;
  bookmarkCollection: BookmarkCollection;
  favoriteChapterIds: string[];
  customChapterCovers: Record<string, string>;
  /** Toggles a bookmark and reports whether the chapter is now saved. */
  toggleChapterBookmark: (bookmark: ChapterBookmark) => boolean;
  removeChapterBookmark: (id: string, accountId: string | null) => void;
  clearAccountBookmarks: (accountId: string | null) => void;
  setBookmarkSort: (sort: BookmarkSort) => void;
  setBookmarkViewMode: (mode: BookmarkViewMode) => void;
  setBookmarkCollection: (collection: BookmarkCollection) => void;
  toggleFavoriteChapter: (id: string) => boolean;
  setCustomChapterCover: (key: string, uri: string | null) => void;
  patchBookmarkFilters: (patch: Partial<BookmarkFilters>) => void;
  toggleBookmarkSeriesFilter: (slug: string) => void;
  toggleBookmarkTagFilter: (tag: string) => void;
  resetBookmarkFilters: () => void;
}

function toggleValue(values: string[], value: string): string[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

export const createBookmarksSlice: StateCreator<RootState, [], [], BookmarksSlice> = (
  set,
  get,
) => ({
  bookmarks: [],
  bookmarkSort: 'recent',
  bookmarkFilters: { ...DEFAULT_BOOKMARK_FILTERS },
  bookmarkViewMode: 'flat',
  bookmarkCollection: 'all',
  favoriteChapterIds: [],
  customChapterCovers: {},
  toggleChapterBookmark: (bookmark) => {
    const exists = get().bookmarks.some(
      (item) => item.id === bookmark.id && item.accountId === bookmark.accountId,
    );
    set((state) => ({ bookmarks: toggleBookmarkInList(state.bookmarks, bookmark) }));
    return !exists;
  },
  removeChapterBookmark: (id, accountId) =>
    set((state) => ({
      bookmarks: state.bookmarks.filter(
        (item) => !(item.id === id && item.accountId === accountId),
      ),
    })),
  clearAccountBookmarks: (accountId) =>
    set((state) => ({
      bookmarks: state.bookmarks.filter((item) => item.accountId !== accountId),
    })),
  setBookmarkSort: (bookmarkSort) => set({ bookmarkSort }),
  setBookmarkViewMode: (bookmarkViewMode) => set({ bookmarkViewMode }),
  setBookmarkCollection: (bookmarkCollection) => set({ bookmarkCollection }),
  toggleFavoriteChapter: (id) => {
    const exists = get().favoriteChapterIds.includes(id);
    set((state) => ({
      favoriteChapterIds: toggleValue(state.favoriteChapterIds, id),
    }));
    return !exists;
  },
  setCustomChapterCover: (key, uri) =>
    set((state) => {
      const next = { ...state.customChapterCovers };
      if (uri) next[key] = uri;
      else delete next[key];
      return { customChapterCovers: next };
    }),
  patchBookmarkFilters: (patch) =>
    set((state) => ({ bookmarkFilters: { ...state.bookmarkFilters, ...patch } })),
  toggleBookmarkSeriesFilter: (slug) =>
    set((state) => ({
      bookmarkFilters: {
        ...state.bookmarkFilters,
        series: toggleValue(state.bookmarkFilters.series, slug),
      },
    })),
  toggleBookmarkTagFilter: (tag) =>
    set((state) => ({
      bookmarkFilters: {
        ...state.bookmarkFilters,
        tags: toggleValue(state.bookmarkFilters.tags, tag),
      },
    })),
  resetBookmarkFilters: () => set({ bookmarkFilters: { ...DEFAULT_BOOKMARK_FILTERS } }),
});
