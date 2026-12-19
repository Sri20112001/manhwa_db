import { persist, createJSONStorage } from 'zustand/middleware';
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { setAccountIdProvider } from '@manhwa/api/client';
import { STORAGE_KEYS } from '@manhwa/shared/lib/storage';

import { createAuthSlice, type AuthSlice } from './auth.slice';
import { createBookmarksSlice, type BookmarksSlice } from './bookmarks.slice';
import { createChapterAlertsSlice, type ChapterAlertsSlice } from './chapterAlerts.slice';
import { createBrowseFiltersSlice, type BrowseFiltersSlice } from './browseFilters.slice';
import {
  createGalleryFavoritesSlice,
  type GalleryFavoritesSlice,
} from './galleryFavorites.slice';
import { createLibraryUiSlice, type LibraryUiSlice } from './libraryUi.slice';
import { createListEditorSlice, type ListEditorSlice } from './listEditor.slice';
import { createNotificationsSlice, type NotificationsSlice } from './notifications.slice';
import { createReaderPrefsSlice, type ReaderPrefsSlice } from './readerPrefs.slice';
import { createReadingHistorySlice, type ReadingHistorySlice } from './readingHistory.slice';
import { createReviewEditorSlice, type ReviewEditorSlice } from './reviewEditor.slice';
import { createSearchSlice, type SearchSlice } from './search.slice';
import { createSettingsSlice, type SettingsSlice } from './settings.slice';
import { createToastSlice, type ToastSlice } from './toast.slice';

export type RootState = AuthSlice &
  SettingsSlice &
  BookmarksSlice &
  BrowseFiltersSlice &
  SearchSlice &
  LibraryUiSlice &
  ListEditorSlice &
  ReviewEditorSlice &
  ReaderPrefsSlice &
  ReadingHistorySlice &
  NotificationsSlice &
  GalleryFavoritesSlice &
  ChapterAlertsSlice &
  ToastSlice;

export const useRootStore = create<RootState>()(
  persist(
    (...args) => ({
      ...createAuthSlice(...args),
      ...createSettingsSlice(...args),
      ...createBookmarksSlice(...args),
      ...createBrowseFiltersSlice(...args),
      ...createSearchSlice(...args),
      ...createLibraryUiSlice(...args),
      ...createListEditorSlice(...args),
      ...createReviewEditorSlice(...args),
      ...createReaderPrefsSlice(...args),
      ...createReadingHistorySlice(...args),
      ...createNotificationsSlice(...args),
      ...createGalleryFavoritesSlice(...args),
      ...createChapterAlertsSlice(...args),
      ...createToastSlice(...args),
    }),
    {
      name: STORAGE_KEYS.rootStore,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        hasKey: state.hasKey,
        uid: state.uid,
        username: state.username,
        scopes: state.scopes,
        savedAccounts: state.savedAccounts,
        themeMode: state.themeMode,
        textSize: state.textSize,
        accentColor: state.accentColor,
        biometricLockEnabled: state.biometricLockEnabled,
        favoritePanels: state.favoritePanels,
        bookmarks: state.bookmarks,
        bookmarkSort: state.bookmarkSort,
        bookmarkFilters: state.bookmarkFilters,
        bookmarkViewMode: state.bookmarkViewMode,
        bookmarkCollection: state.bookmarkCollection,
        favoriteChapterIds: state.favoriteChapterIds,
        customChapterCovers: state.customChapterCovers,
        browseFilters: state.browseFilters,
        recentSearches: state.recentSearches,
        searchSegment: state.searchSegment,
        activeStatusTab: state.activeStatusTab,
        librarySort: state.librarySort,
        libraryViewMode: state.libraryViewMode,
        listDraft: state.listDraft,
        readerView: state.readerView,
        lastChapter: state.lastChapter,
        readerSettings: state.readerSettings,
        readingHistory: state.readingHistory,
        readNotificationIds: state.readNotificationIds,
        notificationsLastSeenAt: state.notificationsLastSeenAt,
        chapterAlertsEnabled: state.chapterAlertsEnabled,
        chapterCounts: state.chapterCounts,
        chapterAlerts: state.chapterAlerts,
        seenChapterAlertIds: state.seenChapterAlertIds,
        chapterCheckAt: state.chapterCheckAt,
      }),
    },
  ),
);

export const store = {
  getState: () => useRootStore.getState(),
  setState: useRootStore.setState,
  subscribe: useRootStore.subscribe,
};

setAccountIdProvider(() => useRootStore.getState().uid);
