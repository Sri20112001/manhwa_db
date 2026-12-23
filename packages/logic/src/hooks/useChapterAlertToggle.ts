import { useCallback } from 'react';

import { useRootStore } from '@manhwa/logic/store';
import {
  requestChapterAlertPermission,
  setChapterCheckScheduled,
} from '@manhwa/logic/updates/backgroundTask';
import { hapticSelection } from '@manhwa/shared/lib/haptics';

/** Turns new chapter alerts on or off, asking for notification permission when needed. */
export function useChapterAlertToggle() {
  const setEnabled = useRootStore((state) => state.setChapterAlertsEnabled);
  const pushToast = useRootStore((state) => state.pushToast);

  return useCallback(
    async (next: boolean) => {
      hapticSelection();
      if (!next) {
        setEnabled(false);
        void setChapterCheckScheduled(false).catch(() => {});
        pushToast('New chapter alerts turned off', 'info');
        return;
      }
      const allowed = await requestChapterAlertPermission();
      setEnabled(true);
      void setChapterCheckScheduled(true).catch(() => {});
      pushToast(
        allowed
          ? 'You will be notified when series you read get new chapters'
          : 'Alerts will show in Notifications. Allow notifications in system settings to get them on your phone.',
        allowed ? 'success' : 'info',
      );
    },
    [pushToast, setEnabled],
  );
}
