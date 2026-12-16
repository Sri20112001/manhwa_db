import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';

import { flushQueue } from './mutations.queue';

let started = false;

/**
 * Feeds the device's network state into React Query, so queries pause while
 * offline and refetch when the connection comes back, and flushes queued
 * library writes on reconnect. Call once from the root layout.
 */
export function startConnectivityMonitoring(): void {
  if (started) return;
  started = true;

  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      // isInternetReachable is null while unknown; only a definite false counts.
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    }),
  );

  onlineManager.subscribe((online) => {
    if (online) void flushQueue();
  });
}
