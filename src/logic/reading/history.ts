/**
 * Pure helpers for the on-device reading history. Every chapter the user
 * opens in the in-app reader gets one entry (keyed by series + chapter); the
 * most recent entry for a series doubles as its resume point.
 */

export interface ReadingHistoryEntry {
  slug: string;
  chapter: number;
  chapterTitle: string | null;
  seriesTitle: string;
  coverImage: string | null;
  pornhwaId: number;
  /** Zero-based index of the page the reader was on. */
  page: number;
  pageCount: number;
  /** True once the reader reached the end of the chapter. */
  finished: boolean;
  /** Number of the following chapter, if the reader knew one. */
  nextChapter: number | null;
  /** Epoch milliseconds of the last update. */
  readAt: number;
}

export const HISTORY_LIMIT = 300;

function sameChapter(a: Pick<ReadingHistoryEntry, 'slug' | 'chapter'>, slug: string, chapter: number) {
  return a.slug === slug && a.chapter === chapter;
}

/**
 * Inserts or refreshes an entry and moves it to the front. A chapter that was
 * already finished stays finished when the user scrolls back up through it.
 */
export function upsertHistory(
  list: readonly ReadingHistoryEntry[],
  entry: ReadingHistoryEntry,
  limit = HISTORY_LIMIT,
): ReadingHistoryEntry[] {
  const previous = list.find((item) => sameChapter(item, entry.slug, entry.chapter));
  const merged: ReadingHistoryEntry = {
    ...entry,
    finished: entry.finished || Boolean(previous?.finished),
    nextChapter: entry.nextChapter ?? previous?.nextChapter ?? null,
  };
  const rest = list.filter((item) => !sameChapter(item, entry.slug, entry.chapter));
  return [merged, ...rest].slice(0, Math.max(1, limit));
}

export function removeHistory(
  list: readonly ReadingHistoryEntry[],
  slug: string,
  chapter: number,
): ReadingHistoryEntry[] {
  return list.filter((item) => !sameChapter(item, slug, chapter));
}

export function findHistory(
  list: readonly ReadingHistoryEntry[],
  slug: string,
  chapter: number,
): ReadingHistoryEntry | undefined {
  return list.find((item) => sameChapter(item, slug, chapter));
}

/** The latest entry of each series, newest first. */
export function latestPerSeries(
  list: readonly ReadingHistoryEntry[],
  limit = Number.POSITIVE_INFINITY,
): ReadingHistoryEntry[] {
  const seen = new Set<string>();
  const out: ReadingHistoryEntry[] = [];
  const sorted = [...list].sort((a, b) => b.readAt - a.readAt);
  for (const item of sorted) {
    if (seen.has(item.slug)) continue;
    seen.add(item.slug);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

export interface ResumeTarget {
  chapter: number;
  /** Page to scroll to; 0 means the top of the chapter. */
  page: number;
  kind: 'continue' | 'next' | 'reread';
  entry: ReadingHistoryEntry;
}

/**
 * Where "Continue reading" should take the user for a series: the page they
 * stopped on, the next chapter once they finished one, or the last chapter
 * again when they are caught up.
 */
export function resumeTarget(
  list: readonly ReadingHistoryEntry[],
  slug: string,
): ResumeTarget | null {
  const entry = latestPerSeries(list.filter((item) => item.slug === slug), 1)[0];
  if (!entry) return null;
  if (!entry.finished) {
    return { chapter: entry.chapter, page: entry.page, kind: 'continue', entry };
  }
  if (entry.nextChapter != null) {
    return { chapter: entry.nextChapter, page: 0, kind: 'next', entry };
  }
  return { chapter: entry.chapter, page: 0, kind: 'reread', entry };
}

/** Fraction of the chapter read, 0..1. */
export function chapterProgress(entry: Pick<ReadingHistoryEntry, 'page' | 'pageCount' | 'finished'>): number {
  if (entry.finished) return 1;
  if (entry.pageCount <= 1) return 0;
  return Math.min(1, Math.max(0, entry.page / (entry.pageCount - 1)));
}
