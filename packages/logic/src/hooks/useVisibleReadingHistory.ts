import { useMemo } from 'react';

import { withoutOrphanLocalHistory } from '@manhwa/logic/localLibrary/series';
import { useLocalLibraryStore } from '@manhwa/logic/localLibrary/store';
import { useRootStore } from '@manhwa/logic/store';

/**
 * Reading history without rows for local items that aren't on this device,
 * so Continue Reading and History never open "Local item not found".
 */
export function useVisibleReadingHistory() {
  const readingHistory = useRootStore((state) => state.readingHistory);
  const localItems = useLocalLibraryStore((state) => state.items);
  return useMemo(
    () => withoutOrphanLocalHistory(readingHistory, localItems),
    [readingHistory, localItems],
  );
}
