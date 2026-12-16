import type { TrackingUpsertDTO } from '@manhwa/api/endpoints/tracking';
import type { TrackingStatus } from '@manhwa/shared/constants/status';
import type { TrackingEntry } from '@manhwa/shared/types/models';

/** Statuses that switch to "reading" when the user finishes a chapter. */
const RESUMES_READING: readonly TrackingStatus[] = ['plan_to_read', 'on_hold', 'dropped'];

function isoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
}

/**
 * Decides the library update to send after the user finishes `chapter` in
 * the reader, or null when nothing should change.
 *
 * The tracking upsert replaces the whole entry, so every field the user set
 * (notes, dates, priority, privacy, re-read count) is carried over as is.
 * Progress only ever moves forward, and a series marked completed is left
 * alone unless the user is re-reading it.
 */
export function buildProgressUpdate(
  entry: TrackingEntry | null,
  chapter: number,
  today: Date = new Date(),
): TrackingUpsertDTO | null {
  if (!Number.isFinite(chapter) || chapter <= 0) return null;

  if (!entry) {
    return {
      status: 'reading',
      currentChapter: chapter,
      startedAt: today.toISOString().slice(0, 10),
      timesCompleted: 0,
      isPrivate: false,
    };
  }

  if (entry.status === 'completed') return null;
  if (entry.currentChapter != null && entry.currentChapter >= chapter) return null;

  const status: TrackingStatus = RESUMES_READING.includes(entry.status) ? 'reading' : entry.status;

  return {
    status,
    currentChapter: chapter,
    startedAt: isoDate(entry.startedAt) ?? today.toISOString().slice(0, 10),
    finishedAt: isoDate(entry.finishedAt),
    notes: entry.notes,
    timesCompleted: entry.timesCompleted,
    priority: entry.priority,
    isPrivate: entry.isPrivate,
  };
}
