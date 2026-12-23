import { useEffect, useRef } from 'react';
import { Toaster, toast } from 'sonner-native';

import { useRootStore } from '@manhwa/logic/store';

/** Clears the floating tab bar. */
const TOAST_OFFSET = 88;

export function ToastHost() {
  const toasts = useRootStore((state) => state.toasts);
  const dismissToast = useRootStore((state) => state.dismissToast);
  const themeMode = useRootStore((state) => state.themeMode);
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const item of toasts) {
      if (seenIdsRef.current.has(item.id)) continue;
      seenIdsRef.current.add(item.id);
      if (item.variant === 'success') {
        toast.success(item.message);
      } else if (item.variant === 'error') {
        toast.error(item.message);
      } else {
        toast(item.message);
      }
      dismissToast(item.id);
    }
  }, [dismissToast, toasts]);

  return (
    <Toaster
      position="bottom-center"
      offset={TOAST_OFFSET}
      theme={themeMode === 'light' ? 'light' : 'dark'}
      swipeToDismissDirection="up"
      richColors
    />
  );
}
