import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import { getPornhwaBatch } from '@manhwa/api/endpoints/catalogue';
import { useRootStore } from '@manhwa/logic/store';
import { logger } from '@manhwa/shared/lib/logger';

import {
  collectWatchedSeries,
  describeAlerts,
  diffChapterCounts,
  type ChapterAlert,
  type ChapterCountResult,
} from './chapterWatch';

export const CHAPTER_CHANNEL_ID = 'new-chapters';
const BATCH_SIZE = 50;
/** Checks started from the app (not the background task) are skipped if one ran this recently. */
const FOREGROUND_MIN_GAP_MS = 30 * 60 * 1000;

let running: Promise<ChapterAlert[]> | null = null;

async function fetchCounts(ids: number[]): Promise<ChapterCountResult[]> {
  const results: ChapterCountResult[] = [];
  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const page = await getPornhwaBatch(ids.slice(i, i + BATCH_SIZE));
    for (const dto of page.data ?? []) {
      if (!dto || typeof dto.id !== 'number' || typeof dto.chapterCount !== 'number') continue;
      results.push({
        pornhwaId: dto.id,
        chapterCount: dto.chapterCount,
        title: dto.title,
        slug: dto.slug,
        coverImage: dto.coverImage ?? null,
      });
    }
  }
  return results;
}

export async function ensureChapterChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHAPTER_CHANNEL_ID, {
    name: 'New chapters',
    description: 'A series you read or bookmarked has a new chapter.',
    // eslint-disable-next-line import/namespace -- re-exported enum the import plugin can't follow
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

async function notify(alerts: ChapterAlert[]): Promise<void> {
  if (alerts.length === 0 || Platform.OS === 'web') return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  await ensureChapterChannel();
  const { title, body } = describeAlerts(alerts);
  const url = alerts.length === 1 && alerts[0]!.slug ? `/series/${alerts[0]!.slug}` : '/notifications';
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: { url } },
    trigger: Platform.OS === 'android' ? { channelId: CHAPTER_CHANNEL_ID } : null,
  });
}

async function storeReady(): Promise<void> {
  if (useRootStore.persist.hasHydrated()) return;
  await useRootStore.persist.rehydrate();
}

/**
 * Looks for new chapters in the series the person reads or bookmarked, saves what it finds and
 * posts one notification. Safe to call from the background task or the app; runs one at a time.
 */
export function checkForNewChapters(options: { force?: boolean; notify?: boolean } = {}) {
  if (running) return running;
  running = (async () => {
    await storeReady();
    const state = useRootStore.getState();
    if (!state.chapterAlertsEnabled || !state.hasKey) return [];
    if (
      !options.force &&
      state.chapterCheckAt &&
      Date.now() - state.chapterCheckAt < FOREGROUND_MIN_GAP_MS
    ) {
      return [];
    }
    const watched = collectWatchedSeries(state.readingHistory, state.bookmarks);
    if (watched.length === 0) return [];
    const latest = await fetchCounts(watched.map((w) => w.pornhwaId));
    const now = Date.now();
    const { counts, alerts } = diffChapterCounts(state.chapterCounts, watched, latest, now);
    useRootStore.getState().applyChapterCheck(counts, alerts, now);
    if (options.notify !== false) await notify(alerts);
    return alerts;
  })()
    .catch((error: unknown) => {
      logger.warn('New chapter check failed', { error: String(error) });
      return [] as ChapterAlert[];
    })
    .finally(() => {
      running = null;
    });
  return running;
}
