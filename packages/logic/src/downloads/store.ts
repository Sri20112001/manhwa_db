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
  setItem: (item: DownloadedChapter) => void;
  removeItem: (id: string) => void;
  clearItems: () => void;
  setProgress: (id: string, progress: DownloadProgress | null) => void;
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
    }),
    {
      name: DOWNLOADS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
