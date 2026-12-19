import { Platform } from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

import { checkForNewChapters, ensureChapterChannel } from './checker';

export const CHAPTER_CHECK_TASK = 'inkshelf-new-chapter-check';
/** The system runs the task at most this often, in minutes (it may run less often). */
const CHECK_INTERVAL_MINUTES = 6 * 60;

const supported = Platform.OS === 'android' || Platform.OS === 'ios';

// Task definitions must run when the JS bundle loads, including headless background launches.
if (supported && !TaskManager.isTaskDefined(CHAPTER_CHECK_TASK)) {
  TaskManager.defineTask(CHAPTER_CHECK_TASK, async () => {
    try {
      await checkForNewChapters({ force: true });
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

if (supported) {
  // Show chapter alerts as a banner even while the app is open.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/** Asks for notification permission. Returns true when alerts can be shown. */
export async function requestChapterAlertPermission(): Promise<boolean> {
  if (!supported) return false;
  await ensureChapterChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

/** Starts or stops the periodic background check. */
export async function setChapterCheckScheduled(enabled: boolean): Promise<void> {
  if (!supported) return;
  const status = await BackgroundTask.getStatusAsync();
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
  const registered = await TaskManager.isTaskRegisteredAsync(CHAPTER_CHECK_TASK);
  if (enabled && !registered) {
    await BackgroundTask.registerTaskAsync(CHAPTER_CHECK_TASK, {
      minimumInterval: CHECK_INTERVAL_MINUTES,
    });
  } else if (!enabled && registered) {
    await BackgroundTask.unregisterTaskAsync(CHAPTER_CHECK_TASK);
  }
}

/**
 * Opens the screen a tapped chapter notification points to. Returns an unsubscribe function.
 */
export function listenForChapterAlertTaps(open: (url: string) => void): () => void {
  if (!supported) return () => {};
  const handle = (response: Notifications.NotificationResponse | null) => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) open(url);
  };
  // The tap that launched the app; cleared so it doesn't reopen on the next launch.
  void Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      handle(response);
      if (response) return Notifications.clearLastNotificationResponseAsync();
    })
    .catch(() => {});
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
