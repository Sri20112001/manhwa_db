import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface DownloadedChapter {
  id: string;
  slug: string;
  chapter: number;
  chapterTitle: string;
  seriesTitle: string;
  coverImage: string | null;
  pageCount: number;
  bytes: number;
  downloadedAt: number;
}

export interface DownloadProgress {
  done: number;
  total: number;
}

interface DownloadsState {
  items: Record<string, DownloadedChapter>;
  active: Record<string, DownloadProgress>;
  /** Also save each downloaded chapter as image files in the phone's storage. */
  saveToPhone: boolean;
  /** Android: the folder the user picked for phone copies (a SAF content URI). */
  phoneFolderUri: string | null;
  /** Android: folder path inside the picked folder -> its content URI, to avoid re-listing. */
  phoneFolderCache: Record<string, string>;
  setItem: (item: DownloadedChapter) => void;
  removeItem: (id: string) => void;
  clearItems: () => void;
  setProgress: (id: string, progress: DownloadProgress | null) => void;
  setSaveToPhone: (value: boolean) => void;
  setPhoneFolder: (uri: string | null) => void;
  cachePhoneFolder: (path: string, uri: string) => void;
}

export const DOWNLOADS_STORAGE_KEY = 'phdb.downloads.v1';

export function downloadId(slug: string, chapter: number | string): string {
  return `${slug.trim().toLowerCase()}::${Number(chapter)}`;
}

export const useDownloadsStore = create<DownloadsState>()(
  persist(
    (set) => ({
      items: {},
      active: {},
      saveToPhone: true,
      phoneFolderUri: null,
      phoneFolderCache: {},
      setItem: (item) => set((state) => ({ items: { ...state.items, [item.id]: item } })),
      removeItem: (id) =>
        set((state) => {
          const items = { ...state.items };
          delete items[id];
          return { items };
        }),
      clearItems: () => set({ items: {} }),
      setProgress: (id, progress) =>
        set((state) => {
          const active = { ...state.active };
          if (progress) active[id] = progress;
          else delete active[id];
          return { active };
        }),
      setSaveToPhone: (value) => set({ saveToPhone: value }),
      setPhoneFolder: (uri) => set({ phoneFolderUri: uri, phoneFolderCache: {} }),
      cachePhoneFolder: (path, uri) =>
        set((state) => ({ phoneFolderCache: { ...state.phoneFolderCache, [path]: uri } })),
    }),
    {
      name: DOWNLOADS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        items: state.items,
        saveToPhone: state.saveToPhone,
        phoneFolderUri: state.phoneFolderUri,
        phoneFolderCache: state.phoneFolderCache,
      }),
    },
  ),
);
