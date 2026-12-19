import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { fetchReaderChapter } from '@manhwa/api/endpoints/reader';

import { downloadChapter, downloadsSupported } from './index';
import {
  addJobs,
  nextQueuedJob,
  requeueInterrupted,
  type NewJob,
  type QueueJob,
} from './queueModel';
import { downloadId, useDownloadsStore } from './store';

export type { QueueJob, QueueJobStatus } from './queueModel';
export { pickNextChapters } from './queueModel';

interface DownloadQueueState {
  jobs: QueueJob[];
  /** When true, the queue stops after the chapter that is downloading now. */
  paused: boolean;
  setJobs: (update: (jobs: QueueJob[]) => QueueJob[]) => void;
  setPaused: (paused: boolean) => void;
}

export const DOWNLOAD_QUEUE_STORAGE_KEY = 'phdb.download-queue.v1';

export const useDownloadQueue = create<DownloadQueueState>()(
  persist(
    (set) => ({
      jobs: [],
      paused: false,
      setJobs: (update) => set((state) => ({ jobs: update(state.jobs) })),
      setPaused: (paused) => set({ paused }),
    }),
    {
      name: DOWNLOAD_QUEUE_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ jobs: state.jobs, paused: state.paused }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // A chapter that was downloading when the app closed starts again.
        state.setJobs(requeueInterrupted);
      },
    },
  ),
);

let pumping = false;

function patchJob(id: string, patch: Partial<QueueJob>) {
  useDownloadQueue
    .getState()
    .setJobs((jobs) => jobs.map((job) => (job.id === id ? { ...job, ...patch } : job)));
}

/** Downloads queued chapters one after another until the queue is empty or paused. */
async function pump(): Promise<void> {
  if (pumping || !downloadsSupported) return;
  pumping = true;
  try {
    for (;;) {
      const { jobs, paused } = useDownloadQueue.getState();
      if (paused) return;
      const job = nextQueuedJob(jobs);
      if (!job) return;
      patchJob(job.id, { status: 'downloading', error: null, attempts: job.attempts + 1 });
      try {
        if (!useDownloadsStore.getState().items[job.id]) {
          const detail = await fetchReaderChapter(job.slug, job.chapter);
          await downloadChapter(detail, job.slug);
        }
        useDownloadQueue.getState().setJobs((list) => list.filter((item) => item.id !== job.id));
      } catch (error) {
        patchJob(job.id, {
          status: 'failed',
          error: error instanceof Error ? error.message : 'Download failed',
        });
      }
    }
  } finally {
    pumping = false;
  }
}

/** Starts the queue after the app opens, once the saved queue has loaded. */
export function startDownloadQueue(): void {
  if (!downloadsSupported) return;
  if (useDownloadQueue.persist.hasHydrated()) void pump();
  else useDownloadQueue.persist.onFinishHydration(() => void pump());
}

/** Queues chapters of one series. Returns how many were added. */
export function enqueueChapters(slug: string, seriesTitle: string, chapters: number[]): number {
  const incoming: NewJob[] = chapters.map((chapter) => ({
    id: downloadId(slug, chapter),
    slug,
    chapter,
    seriesTitle,
  }));
  const downloaded = new Set(Object.keys(useDownloadsStore.getState().items));
  let added = 0;
  useDownloadQueue.getState().setJobs((jobs) => {
    const result = addJobs(jobs, incoming, downloaded, Date.now());
    added = result.added;
    return result.jobs;
  });
  void pump();
  return added;
}

export function pauseDownloadQueue(): void {
  useDownloadQueue.getState().setPaused(true);
}

export function resumeDownloadQueue(): void {
  useDownloadQueue.getState().setPaused(false);
  void pump();
}

export function retryDownloadJob(id: string): void {
  patchJob(id, { status: 'queued', error: null });
  void pump();
}

export function retryFailedDownloads(): void {
  useDownloadQueue
    .getState()
    .setJobs((jobs) =>
      jobs.map((job) => (job.status === 'failed' ? { ...job, status: 'queued', error: null } : job)),
    );
  void pump();
}

/** Removes a waiting or failed chapter. A chapter that is downloading right now finishes first. */
export function removeDownloadJob(id: string): void {
  useDownloadQueue
    .getState()
    .setJobs((jobs) => jobs.filter((job) => job.id !== id || job.status === 'downloading'));
}

export function clearDownloadQueue(): void {
  useDownloadQueue
    .getState()
    .setJobs((jobs) => jobs.filter((job) => job.status === 'downloading'));
}
