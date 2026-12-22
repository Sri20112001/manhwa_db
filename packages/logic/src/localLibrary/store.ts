import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface ManifestHandlers {
  read: () => Promise<Record<string, LocalEntry> | null>;
  write: (items: Record<string, LocalEntry>) => Promise<void>;
}

let manifestHandlers: ManifestHandlers | null = null;
// 'idle' until both the store has hydrated and handlers are registered; writes to
// the on-disk manifest are held back until reconciliation is 'done', so an early
// import can't overwrite a manifest that hasn't been read yet.
let manifestSyncState: 'idle' | 'reconciling' | 'done' = 'idle';
let storeHydrationSettled = false;

/**
 * Runs once both AsyncStorage hydration and handler registration have happened,
 * in whichever order: restores from the on-disk manifest when AsyncStorage is
 * empty, merging with anything imported meanwhile, then resumes normal writes.
 */
function reconcileManifest(): void {
  const handlers = manifestHandlers;
  if (!handlers || manifestSyncState !== 'idle') return;
  if (!storeHydrationSettled && !useLocalLibraryStore.persist.hasHydrated()) return;
  manifestSyncState = 'reconciling';

  const finish = () => {
    manifestSyncState = 'done';
    const items = useLocalLibraryStore.getState().items;
    if (Object.keys(items).length > 0) void handlers.write(items);
  };

  if (Object.keys(useLocalLibraryStore.getState().items).length > 0) {
    finish();
    return;
  }

  void handlers
    .read()
    .then((manifestItems) => {
      if (manifestItems && Object.keys(manifestItems).length > 0) {
        useLocalLibraryStore.setState((state) => ({
          items: { ...manifestItems, ...state.items },
        }));
      }
    })
    .catch(() => {})
    .finally(finish);
}

export function registerLocalLibraryManifestHandlers(handlers: ManifestHandlers): void {
  manifestHandlers = handlers;
  reconcileManifest();
}

/** Test-only: forget registered handlers so reconciliation can run again. */
export function resetLocalLibraryManifestSyncForTests(): void {
  manifestHandlers = null;
  manifestSyncState = 'idle';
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
  watchedFolderUri: string | null;
  watchedFolderName: string | null;
  addItem: (entry: LocalEntry) => void;
  removeItem: (id: string) => void;
  mapToSeries: (id: string, series: MappedSeriesRef | null) => void;
  updateMetadata: (id: string, patch: { title?: string; chapterNumber?: number }) => void;
  updatePages: (id: string, pages: LocalPage[], bytes?: number) => void;
  setWatchedFolder: (uri: string | null, name: string | null) => void;
  clearAll: () => void;
}

export const LOCAL_LIBRARY_STORAGE_KEY = 'inkshelf.localLibrary.v1';

export const useLocalLibraryStore = create<LocalLibraryState>()(
  persist(
    (set) => ({
      items: {},
      watchedFolderUri: null,
      watchedFolderName: null,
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
                ...(patch.chapterNumber !== undefined
                  ? { chapterNumber: patch.chapterNumber }
                  : {}),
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
      setWatchedFolder: (watchedFolderUri, watchedFolderName) =>
        set({ watchedFolderUri, watchedFolderName }),
      clearAll: () => set({ items: {} }),
    }),
    {
      name: LOCAL_LIBRARY_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        items: state.items,
        watchedFolderUri: state.watchedFolderUri,
        watchedFolderName: state.watchedFolderName,
      }),
      onRehydrateStorage: () => () => {
        // Runs on success and on failure; hasHydrated() only flips after this returns.
        storeHydrationSettled = true;
        queueMicrotask(reconcileManifest);
      },
    },
  ),
);

useLocalLibraryStore.subscribe((state, prevState) => {
  if (state.items !== prevState.items && manifestHandlers && manifestSyncState === 'done') {
    void manifestHandlers.write(state.items);
  }
});
