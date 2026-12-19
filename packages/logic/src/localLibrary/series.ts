import type { LocalEntry } from './store';

/**
 * Key that groups local chapters into one series: the mapped catalogue series
 * when there is one, otherwise the case-insensitive title.
 */
export function localSeriesKey(entry: LocalEntry): string {
  return entry.mappedSeries
    ? `series:${entry.mappedSeries.slug}`
    : `title:${entry.title.trim().toLowerCase()}`;
}

export function compareLocalChapters(a: LocalEntry, b: LocalEntry): number {
  return (
    a.chapterNumber - b.chapterNumber || a.importedAt - b.importedAt || a.id.localeCompare(b.id)
  );
}

/**
 * The chapters of the same series as `entry`, in reading order. Used by the
 * local reader for Prev/Next, so it matches how the library groups chapters.
 */
export function localSeriesSequence(
  items: Record<string, LocalEntry>,
  entry: LocalEntry,
): LocalEntry[] {
  const key = localSeriesKey(entry);
  return Object.values(items)
    .filter((it) => localSeriesKey(it) === key)
    .sort(compareLocalChapters);
}

export const LOCAL_HISTORY_PREFIX = 'local::';

/** Reading-history slug for a local item. Always local, even when mapped. */
export function localHistorySlug(entryId: string): string {
  return `${LOCAL_HISTORY_PREFIX}${entryId}`;
}

/** The local item id a reading-history slug points at, or null for online slugs. */
export function localIdFromHistorySlug(slug: string): string | null {
  return slug.startsWith(LOCAL_HISTORY_PREFIX) ? slug.slice(LOCAL_HISTORY_PREFIX.length) : null;
}

/**
 * Drops reading-history rows that point at local items that no longer exist
 * (deleted, or restored from a backup made on another device).
 */
export function withoutOrphanLocalHistory<T extends { slug: string }>(
  history: T[],
  items: Record<string, unknown>,
): T[] {
  return history.filter((h) => {
    const id = localIdFromHistorySlug(h.slug);
    return id === null || Boolean(items[id]);
  });
}
