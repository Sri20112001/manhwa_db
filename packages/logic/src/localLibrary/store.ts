import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface ManifestHandlers {
  read: () => Promise<Record<string, LocalEntry> | null>;
  write: (items: Record<string, LocalEntry>) => Promise<void>;
}

let manifestHandlers: ManifestHandlers | null = null;

export function registerLocalLibraryManifestHandlers(handlers: ManifestHandlers): void {
  manifestHandlers = handlers;
  const current = useLocalLibraryStore.getState().items;
  if (Object.keys(current).length > 0) {
    void handlers.write(current);
  }
}

export interface LocalPage {
  ordinal: number;
  uri: string;
  archivePath?: string;
  width: number;
  height: number;
}

export interface MappedSeriesRef {
  id: number;
  slug: string;
  title: string;
  coverImage: string | null;
}

export interface LocalEntry {
  id: string;
  title: string;
  sourceType: 'cbz' | 'folder';
  chapterNumber: number;
  pageCount: number;
  bytes: number;
  importedAt: number;
  coverUri: string | null;
  archiveUri?: string | null;
  pages: LocalPage[];
  mappedSeries?: MappedSeriesRef | null;
}

interface LocalLibraryState {
  items: Record<string, LocalEntry>;
  addItem: (entry: LocalEntry) => void;
  removeItem: (id: string) => void;
  mapToSeries: (id: string, series: MappedSeriesRef | null) => void;
  updateMetadata: (id: string, patch: { title?: string; chapterNumber?: number }) => void;
  updatePages: (id: string, pages: LocalPage[], bytes?: number) => void;
  clearAll: () => void;
}

export const LOCAL_LIBRARY_STORAGE_KEY = 'inkshelf.localLibrary.v1';

export const useLocalLibraryStore = create<LocalLibraryState>()(
  persist(
    (set) => ({
      items: {},
      addItem: (entry) =>
        set((state) => ({
          items: { ...state.items, [entry.id]: entry },
        })),
      removeItem: (id) =>
        set((state) => {
          const next = { ...state.items };
          delete next[id];
          return { items: next };
        }),
      mapToSeries: (id, series) =>
        set((state) => {
          const existing = state.items[id];
          if (!existing) return state;
          return {
            items: {
              ...state.items,
              [id]: { ...existing, mappedSeries: series },
            },
          };
        }),
      updateMetadata: (id, patch) =>
        set((state) => {
          const existing = state.items[id];
          if (!existing) return state;
          return {
            items: {
              ...state.items,
              [id]: {
                ...existing,
                ...(patch.title !== undefined ? { title: patch.title } : {}),
                ...(patch.chapterNumber !== undefined ? { chapterNumber: patch.chapterNumber } : {}),
              },
            },
          };
        }),
      updatePages: (id, pages, bytes) =>
        set((state) => {
          const existing = state.items[id];
          if (!existing) return state;
          return {
            items: {
              ...state.items,
              [id]: {
                ...existing,
                pages,
                ...(bytes !== undefined ? { bytes } : {}),
              },
            },
          };
        }),
      clearAll: () => set({ items: {} }),
    }),
    {
      name: LOCAL_LIBRARY_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ items: state.items }),
      onRehydrateStorage: () => (state) => {
        if (!state || !manifestHandlers) return;
        if (Object.keys(state.items).length === 0) {
          void manifestHandlers.read().then((manifestItems) => {
            if (manifestItems && Object.keys(manifestItems).length > 0) {
              useLocalLibraryStore.setState({ items: manifestItems });
            }
          });
        } else {
          void manifestHandlers.write(state.items);
        }
      },
    },
  ),
);

useLocalLibraryStore.subscribe((state, prevState) => {
  if (state.items !== prevState.items && manifestHandlers) {
    void manifestHandlers.write(state.items);
  }
});
