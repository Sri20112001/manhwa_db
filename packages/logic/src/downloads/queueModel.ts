/** Pure helpers for the download queue, kept free of native modules so they can be unit tested. */

export type QueueJobStatus = 'queued' | 'downloading' | 'failed';

export interface QueueJob {
  /** Same id as the finished download (`downloadId(slug, chapter)`). */
  id: string;
  slug: string;
  chapter: number;
  seriesTitle: string;
  status: QueueJobStatus;
  /** Why the last attempt failed. */
  error: string | null;
  attempts: number;
  addedAt: number;
}

export interface NewJob {
  id: string;
  slug: string;
  chapter: number;
  seriesTitle: string;
}

/**
 * Adds chapters to the end of the queue. Chapters already queued or already downloaded are
 * skipped; a failed copy of the same chapter is put back in line instead.
 */
export function addJobs(
  jobs: readonly QueueJob[],
  incoming: readonly NewJob[],
  downloadedIds: ReadonlySet<string>,
  now: number,
): { jobs: QueueJob[]; added: number } {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const next = jobs.map((job) => ({ ...job }));
  let added = 0;
  for (const item of incoming) {
    if (downloadedIds.has(item.id)) continue;
    const existing = byId.get(item.id);
    if (existing) {
      if (existing.status === 'failed') {
        const index = next.findIndex((job) => job.id === item.id);
        next[index] = { ...next[index]!, status: 'queued', error: null };
        added += 1;
      }
      continue;
    }
    const job: QueueJob = { ...item, status: 'queued', error: null, attempts: 0, addedAt: now };
    byId.set(item.id, job);
    next.push(job);
    added += 1;
  }
  return { jobs: next, added };
}

/** The next chapter to download, in the order it was queued. */
export function nextQueuedJob(jobs: readonly QueueJob[]): QueueJob | null {
  return jobs.find((job) => job.status === 'queued') ?? null;
}

/** After an app restart nothing is downloading any more, so interrupted jobs go back in line. */
export function requeueInterrupted(jobs: readonly QueueJob[]): QueueJob[] {
  return jobs.map((job) => (job.status === 'downloading' ? { ...job, status: 'queued' } : job));
}

/**
 * The next `count` chapter numbers after `from`, in reading order, without duplicates.
 * `from` of null starts at the first chapter.
 */
export function pickNextChapters(
  numbers: readonly number[],
  from: number | null,
  count: number,
): number[] {
  const unique = Array.from(new Set(numbers.filter((n) => Number.isFinite(n)))).sort((a, b) => a - b);
  const start = from === null ? unique : unique.filter((n) => n > from);
  return start.slice(0, Math.max(0, count));
}
