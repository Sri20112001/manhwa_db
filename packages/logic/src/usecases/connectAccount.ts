import { clearUserCache } from '@manhwa/api/cache';
import { abortAuthenticatedRequests } from '@manhwa/api/client';
import { getHealth } from '@manhwa/api/endpoints/health';
import { getMe } from '@manhwa/api/endpoints/users';
import { ApiError, errorMessage } from '@manhwa/api/errors';
import { queryClient } from '@manhwa/logic/query/client';
import { flushQueue } from '@manhwa/logic/query/mutations.queue';
import { asyncStoragePersister } from '@manhwa/logic/query/persistence';
import { useRootStore } from '@manhwa/logic/store';
import {
  clearApiKey,
  loadAccountApiKey,
  maskApiKey,
  removeAccountApiKey,
  saveAccountApiKey,
  saveApiKey,
} from '@manhwa/shared/lib/secure';

export interface ConnectResult {
  ok: boolean;
  error?: string;
}

let activeAuthAttempt = 0;

export async function connectAccount(rawKey: string): Promise<ConnectResult> {
  const key = rawKey.trim();
  if (!key) return { ok: false, error: 'Enter your API key to continue.' };

  const currentAttempt = ++activeAuthAttempt;
  const store = useRootStore.getState();
  store.setValidating(true);

  try {
    await saveApiKey(key);
    await getHealth();
    const me = await getMe();

    if (currentAttempt !== activeAuthAttempt) {
      return { ok: false, error: 'Authentication was superseded or cancelled.' };
    }

    abortAuthenticatedRequests();
    await queryClient.cancelQueries();
    queryClient.clear();
    try {
      await asyncStoragePersister.removeClient();
    } catch {
      // ignore
    }

    await saveAccountApiKey(me.data.uid, key);
    store.upsertSavedAccount({
      uid: me.data.uid,
      username: me.data.username,
      maskedKey: maskApiKey(key),
      savedAt: Date.now(),
    });

    store.setSession({
      uid: me.data.uid,
      username: me.data.username,
      scopes: me.data.scopes ?? [],
    });

    void flushQueue();

    return { ok: true };
  } catch (error) {
    if (currentAttempt === activeAuthAttempt) {
      await clearApiKey();
      store.clearSession();
    }
    return { ok: false, error: errorMessage(error) };
  } finally {
    if (currentAttempt === activeAuthAttempt) {
      useRootStore.getState().setValidating(false);
    }
  }
}

export async function disconnectAccount(): Promise<void> {
  activeAuthAttempt += 1;

  abortAuthenticatedRequests();
  await queryClient.cancelQueries();
  queryClient.clear();
  try {
    await asyncStoragePersister.removeClient();
  } catch {
    // ignore
  }

  const uid = useRootStore.getState().uid;
  clearUserCache(uid ?? undefined);

  await clearApiKey();
  useRootStore.getState().clearSession();
}

export async function switchSavedAccount(uid: string): Promise<ConnectResult> {
  const key = await loadAccountApiKey(uid);
  if (!key) {
    return { ok: false, error: 'Saved API key is no longer available on this device.' };
  }
  return connectAccount(key);
}

export async function forgetSavedAccount(uid: string): Promise<void> {
  await removeAccountApiKey(uid);
  useRootStore.getState().removeSavedAccount(uid);
}

export async function refreshSession(): Promise<boolean> {
  const currentAttempt = ++activeAuthAttempt;
  try {
    const me = await getMe();
    if (currentAttempt !== activeAuthAttempt) return false;
    useRootStore.getState().setSession({
      uid: me.data.uid,
      username: me.data.username,
      scopes: me.data.scopes ?? [],
    });
    return true;
  } catch (error) {
    if (currentAttempt === activeAuthAttempt && error instanceof ApiError && error.status === 401) {
      await disconnectAccount();
    }
    return false;
  }
}
