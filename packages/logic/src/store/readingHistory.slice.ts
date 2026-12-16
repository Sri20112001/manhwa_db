import type { StateCreator } from 'zustand';

import {
  removeHistory,
  upsertHistory,
  type ReadingHistoryEntry,
} from '@manhwa/logic/reading/history';

import type { RootState } from './index';

export interface ReadingHistorySlice {
  readingHistory: ReadingHistoryEntry[];
  recordReading: (entry: Omit<ReadingHistoryEntry, 'readAt'>) => void;
  removeReading: (slug: string, chapter: number) => void;
  clearReadingHistory: () => void;
}

export const createReadingHistorySlice: StateCreator<RootState, [], [], ReadingHistorySlice> = (
  set,
) => ({
  readingHistory: [],
  recordReading: (entry) =>
    set((state) => ({
      readingHistory: upsertHistory(state.readingHistory, { ...entry, readAt: Date.now() }),
      lastChapter: { ...state.lastChapter, [entry.slug]: entry.chapter },
    })),
  removeReading: (slug, chapter) =>
    set((state) => ({ readingHistory: removeHistory(state.readingHistory, slug, chapter) })),
  clearReadingHistory: () => set({ readingHistory: [] }),
});
