import type { StateCreator } from 'zustand';

import type { RootState } from './index';

export type ReaderPageGap = 0 | 8 | 24;
export type ReaderMode = 'webtoon' | 'paged';
export type AutoScrollSpeed = 'slow' | 'medium' | 'fast';

/** Auto-scroll speed in points per second. */
export const AUTO_SCROLL_SPEEDS: Record<AutoScrollSpeed, number> = {
  slow: 45,
  medium: 90,
  fast: 180,
};

export interface ReaderSettings {
  /** Reading layout mode: vertical webtoon strip or horizontal paged. */
  readMode: ReaderMode;
  /** Fit images cleanly inside the screen width in Webtoon mode. */
  fitToScreen: boolean;
  /** Keep the screen on while a chapter is open. */
  keepAwake: boolean;
  /** Space between pages, in points. */
  pageGap: ReaderPageGap;
  /** Extra dimming over the pages, 0 (off) to 0.7. */
  dim: number;
  /** Tap the top or bottom of the screen to scroll by a screen. */
  tapZones: boolean;
  /** Swipe left or right to change chapter. */
  swipeChapters: boolean;
  /** Update library progress when a chapter is finished. */
  autoTrack: boolean;
  /** Turn pages with the volume keys (Android). Volume down goes forward. */
  volumeKeys: boolean;
  /** Speed of the webtoon auto-scroll. */
  autoScrollSpeed: AutoScrollSpeed;
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  readMode: 'webtoon',
  fitToScreen: true,
  keepAwake: true,
  pageGap: 0,
  dim: 0,
  tapZones: true,
  swipeChapters: true,
  autoTrack: true,
  volumeKeys: false,
  autoScrollSpeed: 'medium',
};

export interface ReaderPrefsSlice {
  readerView: 'list' | 'grid';
  lastChapter: Record<string, number>;
  readerSettings: ReaderSettings;
  setReaderView: (view: 'list' | 'grid') => void;
  setLastChapter: (slug: string, chapter: number) => void;
  setReaderSetting: <K extends keyof ReaderSettings>(key: K, value: ReaderSettings[K]) => void;
}

export const createReaderPrefsSlice: StateCreator<RootState, [], [], ReaderPrefsSlice> = (set) => ({
  readerView: 'list',
  lastChapter: {},
  readerSettings: DEFAULT_READER_SETTINGS,
  setReaderView: (readerView) => set({ readerView }),
  setLastChapter: (slug, chapter) =>
    set((state) => ({ lastChapter: { ...state.lastChapter, [slug]: chapter } })),
  setReaderSetting: (key, value) =>
    set((state) => ({ readerSettings: { ...state.readerSettings, [key]: value } })),
});
