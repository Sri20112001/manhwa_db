import type { ReadingHistoryEntry } from '@manhwa/logic/reading/history';
import type { ChapterBookmark } from '@manhwa/shared/types/models';

/** A series the app checks for new chapters. */
export interface WatchedSeries {
  pornhwaId: number;
  slug: string;
  title: string;
  coverImage: string | null;
}

/** A new chapter the background check found. */
export interface ChapterAlert {
  /** `${pornhwaId}:${chapterCount}`, so the same update is never listed twice. */
  id: string;
  pornhwaId: number;
  slug: string;
  title: string;
  coverImage: string | null;
  /** Chapter count the app saw last time. */
  previousCount: number;
  /** Chapter count now. */
  chapterCount: number;
  /** Epoch milliseconds when the update was found. */
  foundAt: number;
}

export const MAX_WATCHED_SERIES = 150;
export const MAX_CHAPTER_ALERTS = 60;

/**
 * Series worth watching: everything read online in the app, plus bookmarked series, most recent
 * first. Local files are skipped because they have no online chapter list.
 */
export function collectWatchedSeries(
  history: readonly ReadingHistoryEntry[],
  bookmarks: readonly ChapterBookmark[],
): WatchedSeries[] {
  const seen = new Map<number, WatchedSeries>();
  const add = (entry: WatchedSeries) => {
    if (entry.pornhwaId <= 0 || !entry.slug || entry.slug.startsWith('local::')) return;
    if (!seen.has(entry.pornhwaId)) seen.set(entry.pornhwaId, entry);
  };
  [...history]
    .sort((a, b) => b.readAt - a.readAt)
    .forEach((h) =>
      add({ pornhwaId: h.pornhwaId, slug: h.slug, title: h.seriesTitle, coverImage: h.coverImage }),
    );
  [...bookmarks]
    .sort((a, b) => b.bookmarkedAt - a.bookmarkedAt)
    .forEach((b) =>
      add({ pornhwaId: b.pornhwaId, slug: b.slug, title: b.seriesTitle, coverImage: b.coverImage }),
    );
  return Array.from(seen.values()).slice(0, MAX_WATCHED_SERIES);
}

export interface ChapterCountResult {
  pornhwaId: number;
  chapterCount: number;
  title?: string;
  slug?: string;
  coverImage?: string | null;
}

/**
 * Compares fresh chapter counts with the last saved ones. A series seen for the first time is
 * only recorded, so turning alerts on never floods the person with old chapters.
 */
export function diffChapterCounts(
  previous: Readonly<Record<string, number>>,
  watched: readonly WatchedSeries[],
  latest: readonly ChapterCountResult[],
  now: number,
): { counts: Record<string, number>; alerts: ChapterAlert[] } {
  const byId = new Map(watched.map((w) => [w.pornhwaId, w]));
  const counts: Record<string, number> = { ...previous };
  const alerts: ChapterAlert[] = [];
  for (const result of latest) {
    if (!Number.isFinite(result.chapterCount) || result.chapterCount < 0) continue;
    const key = String(result.pornhwaId);
    const before = previous[key];
    counts[key] = result.chapterCount;
    if (before === undefined || result.chapterCount <= before) continue;
    const series = byId.get(result.pornhwaId);
    alerts.push({
      id: `${result.pornhwaId}:${result.chapterCount}`,
      pornhwaId: result.pornhwaId,
      slug: result.slug || series?.slug || '',
      title: result.title || series?.title || 'A series you follow',
      coverImage: result.coverImage ?? series?.coverImage ?? null,
      previousCount: before,
      chapterCount: result.chapterCount,
      foundAt: now,
    });
  }
  return { counts, alerts };
}

/** Adds new alerts to the front, dropping duplicates and keeping the list short. */
export function mergeChapterAlerts(
  existing: readonly ChapterAlert[],
  incoming: readonly ChapterAlert[],
): ChapterAlert[] {
  const ids = new Set(incoming.map((a) => a.id));
  return [...incoming, ...existing.filter((a) => !ids.has(a.id))].slice(0, MAX_CHAPTER_ALERTS);
}

/** Notification text for one run of the check. */
export function describeAlerts(alerts: readonly ChapterAlert[]): { title: string; body: string } {
  if (alerts.length === 1) {
    const [alert] = alerts;
    const added = alert!.chapterCount - alert!.previousCount;
    return {
      title: alert!.title,
      body: added === 1 ? 'A new chapter is out.' : `${added} new chapters are out.`,
    };
  }
  const names = alerts.slice(0, 3).map((a) => a.title);
  const rest = alerts.length - names.length;
  return {
    title: `New chapters in ${alerts.length} series`,
    body: rest > 0 ? `${names.join(', ')} and ${rest} more` : names.join(', '),
  };
}

/** Every unread update of one series, combined into a single row. */
export interface UnseenSeriesAlert {
  pornhwaId: number;
  slug: string;
  title: string;
  coverImage: string | null;
  /** New chapters since the person last looked. */
  added: number;
  foundAt: number;
  alertIds: string[];
}

/** Unread alerts, one entry per series, most recent first. */
export function groupUnseenAlerts(
  alerts: readonly ChapterAlert[],
  seenIds: readonly string[],
): UnseenSeriesAlert[] {
  const seen = new Set(seenIds);
  const groups = new Map<number, { newest: ChapterAlert; from: number; to: number; ids: string[] }>();
  for (const alert of alerts) {
    if (seen.has(alert.id)) continue;
    const group = groups.get(alert.pornhwaId);
    if (!group) {
      groups.set(alert.pornhwaId, {
        newest: alert,
        from: alert.previousCount,
        to: alert.chapterCount,
        ids: [alert.id],
      });
      continue;
    }
    if (alert.foundAt > group.newest.foundAt) group.newest = alert;
    group.from = Math.min(group.from, alert.previousCount);
    group.to = Math.max(group.to, alert.chapterCount);
    group.ids.push(alert.id);
  }
  return Array.from(groups.values())
    .map(({ newest, from, to, ids }) => ({
      pornhwaId: newest.pornhwaId,
      slug: newest.slug,
      title: newest.title,
      coverImage: newest.coverImage,
      added: Math.max(1, to - from),
      foundAt: newest.foundAt,
      alertIds: ids,
    }))
    .sort((a, b) => b.foundAt - a.foundAt);
}
