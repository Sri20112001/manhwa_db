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

/**
 * Builds the library update for a chapter count the user typed in by hand,
 * or null when it is not a valid count or nothing would change.
 *
 * Unlike `buildProgressUpdate`, a manual edit may move progress backwards
 * (to fix a mistake) and applies to completed series too. Every other field
 * the user set is carried over, since the upsert replaces the whole entry.
 */
export function buildManualProgressUpdate(
  entry: TrackingEntry | null,
  chapter: number,
  today: Date = new Date(),
): TrackingUpsertDTO | null {
  if (!Number.isFinite(chapter) || chapter < 0) return null;
  const todayIso = today.toISOString().slice(0, 10);

  if (!entry) {
    return {
      status: chapter > 0 ? 'reading' : 'plan_to_read',
      currentChapter: chapter,
      startedAt: chapter > 0 ? todayIso : null,
      timesCompleted: 0,
      isPrivate: false,
    };
  }

  if ((entry.currentChapter ?? 0) === chapter) return null;

  const status: TrackingStatus =
    chapter > 0 && RESUMES_READING.includes(entry.status) ? 'reading' : entry.status;

  return {
    status,
    currentChapter: chapter,
    startedAt: isoDate(entry.startedAt) ?? (chapter > 0 ? todayIso : null),
    finishedAt: isoDate(entry.finishedAt),
    notes: entry.notes,
    timesCompleted: entry.timesCompleted,
    priority: entry.priority,
    isPrivate: entry.isPrivate,
  };
}
