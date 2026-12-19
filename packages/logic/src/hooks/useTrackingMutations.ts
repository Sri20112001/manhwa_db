import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { getFavorite, getTrackingEntry } from '@manhwa/api/endpoints/tracking';
import { STALE } from '@manhwa/shared/constants/query';
import { toTrackingEntry } from '@manhwa/logic/mappers/pornhwa';
import { useRootStore } from '@manhwa/logic/store';
import {
  enqueueFavorite,
  enqueueRating,
  enqueueTrackingAction,
  enqueueTrackingDelete,
  enqueueTrackingProgress,
  enqueueTrackingStatus,
} from '@manhwa/logic/usecases/queueTrackingWrite';
import { buildManualProgressUpdate } from '@manhwa/logic/reading/progress';
import type { TrackingStatus } from '@manhwa/shared/constants/status';
import type { TrackingEntry } from '@manhwa/shared/types/models';

import { queryKeys } from '../query/keys';

export function useTrackingMutations() {
  const setStatus = useCallback(
    (identifier: string, status: TrackingStatus, currentChapter?: number | null) => {
      enqueueTrackingStatus(identifier, status, currentChapter);
    },
    [],
  );

  const remove = useCallback((identifier: string) => {
    enqueueTrackingDelete(identifier);
  }, []);

  const favorite = useCallback((identifier: string, value: boolean) => {
    enqueueFavorite(identifier, value);
  }, []);

  const rate = useCallback((identifier: string, rating: number) => {
    enqueueRating(identifier, rating);
  }, []);

  const incrementChapter = useCallback((identifier: string) => {
    enqueueTrackingAction(identifier, 'increment-chapter');
  }, []);

  /**
   * Sets the chapter count to an exact number the user typed in. Returns
   * false when the number is invalid or already the saved progress.
   */
  const setProgress = useCallback(
    (identifier: string, entry: TrackingEntry | null, chapter: number): boolean => {
      const body = buildManualProgressUpdate(entry, chapter);
      if (!body) return false;
      enqueueTrackingProgress(identifier, body);
      return true;
    },
    [],
  );

  const markCompleted = useCallback((identifier: string) => {
    enqueueTrackingAction(identifier, 'mark-completed');
  }, []);

  const startRereading = useCallback((identifier: string) => {
    enqueueTrackingAction(identifier, 'start-rereading');
  }, []);

  return {
    setStatus,
    remove,
    favorite,
    rate,
    incrementChapter,
    setProgress,
    markCompleted,
    startRereading,
  };
}

export function useFavorite(identifier: string) {
  const queryClient = useQueryClient();
  const hasKey = useRootStore((state) => state.hasKey);
  const query = useQuery({
    queryKey: ['tracking', 'favorite', identifier],
    queryFn: async () => (await getFavorite(identifier)).data.favorited,
    enabled: hasKey && identifier.length > 0,
    staleTime: STALE.tracking,
  });

  const setFavorited = useCallback(
    (favorited: boolean) => {
      queryClient.setQueryData(['tracking', 'favorite', identifier], favorited);
    },
    [identifier, queryClient],
  );

  return {
    isFavorited: query.data ?? false,
    isPending: query.isPending,
    setFavorited,
  };
}

export function useTrackingEntry(identifier: string) {
  const hasKey = useRootStore((state) => state.hasKey);
  const query = useQuery({
    queryKey: queryKeys.trackingEntry(identifier),
    queryFn: async () => toTrackingEntry((await getTrackingEntry(identifier)).data),
    enabled: hasKey && identifier.length > 0,
    staleTime: STALE.tracking,
  });

  return {
    entry: query.data ?? null,
    isPending: query.isPending,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}
