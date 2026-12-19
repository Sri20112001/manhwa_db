import type { StateCreator } from 'zustand';

import { mergeChapterAlerts, type ChapterAlert } from '../updates/chapterWatch';

import type { RootState } from './index';

export interface ChapterAlertsSlice {
  /** Check followed series for new chapters in the background and notify. */
  chapterAlertsEnabled: boolean;
  /** Last chapter count seen per series id. */
  chapterCounts: Record<string, number>;
  /** New chapters found, newest first. */
  chapterAlerts: ChapterAlert[];
  /** Ids of alerts the person has opened or cleared. */
  seenChapterAlertIds: string[];
  /** Epoch milliseconds of the last successful check. */
  chapterCheckAt: number | null;
  setChapterAlertsEnabled: (enabled: boolean) => void;
  applyChapterCheck: (counts: Record<string, number>, alerts: ChapterAlert[], at: number) => void;
  markChapterAlertsSeen: (ids: string[]) => void;
  clearChapterAlerts: () => void;
}

export const createChapterAlertsSlice: StateCreator<RootState, [], [], ChapterAlertsSlice> = (
  set,
) => ({
  chapterAlertsEnabled: false,
  chapterCounts: {},
  chapterAlerts: [],
  seenChapterAlertIds: [],
  chapterCheckAt: null,
  setChapterAlertsEnabled: (chapterAlertsEnabled) => set({ chapterAlertsEnabled }),
  applyChapterCheck: (chapterCounts, alerts, chapterCheckAt) =>
    set((state) => ({
      chapterCounts,
      chapterCheckAt,
      chapterAlerts: alerts.length > 0 ? mergeChapterAlerts(state.chapterAlerts, alerts) : state.chapterAlerts,
    })),
  markChapterAlertsSeen: (ids) =>
    set((state) => {
      const known = new Set(state.chapterAlerts.map((a) => a.id));
      const merged = new Set([...state.seenChapterAlertIds, ...ids]);
      return { seenChapterAlertIds: Array.from(merged).filter((id) => known.has(id)) };
    }),
  clearChapterAlerts: () => set({ chapterAlerts: [], seenChapterAlertIds: [] }),
});
