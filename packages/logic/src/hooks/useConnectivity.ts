import { useSyncExternalStore } from 'react';
import { onlineManager } from '@tanstack/react-query';

import {
  getApiReachability,
  subscribeApiReachability,
  type ApiReachability,
} from '@manhwa/api/health';

function subscribeOnline(callback: () => void): () => void {
  return onlineManager.subscribe(callback);
}

export interface Connectivity {
  /** The device has a network connection. */
  isOnline: boolean;
  /** Whether the catalogue API answered recently. */
  api: ApiReachability;
}

export function useConnectivity(): Connectivity {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => onlineManager.isOnline(),
    () => true,
  );
  const api = useSyncExternalStore(subscribeApiReachability, getApiReachability, () => 'ok' as const);
  return { isOnline, api };
}
