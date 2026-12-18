import type { StateCreator } from 'zustand';

import type { RootState } from './index';

export interface SavedAccount {
  uid: string;
  username: string;
  maskedKey: string;
  savedAt: number;
}

export interface AuthSlice {
  hasKey: boolean;
  uid: string | null;
  username: string | null;
  scopes: string[];
  isValidating: boolean;
  savedAccounts: SavedAccount[];
  setSession: (session: { uid: string; username: string; scopes: string[] }) => void;
  setValidating: (value: boolean) => void;
  clearSession: () => void;
  hasScope: (scope: string) => boolean;
  upsertSavedAccount: (account: SavedAccount) => void;
  removeSavedAccount: (uid: string) => void;
}

export const createAuthSlice: StateCreator<RootState, [], [], AuthSlice> = (set, get) => ({
  hasKey: false,
  uid: null,
  username: null,
  scopes: [],
  isValidating: false,
  savedAccounts: [],
  setSession: ({ uid, username, scopes }) =>
    set({ hasKey: true, uid, username, scopes, isValidating: false }),
  setValidating: (value) => set({ isValidating: value }),
  clearSession: () => set({ hasKey: false, uid: null, username: null, scopes: [] }),
  hasScope: (scope) => get().scopes.includes(scope),
  upsertSavedAccount: (account) =>
    set((state) => ({
      savedAccounts: [
        account,
        ...state.savedAccounts.filter((item) => item.uid !== account.uid),
      ].slice(0, 8),
    })),
  removeSavedAccount: (uid) =>
    set((state) => ({
      savedAccounts: state.savedAccounts.filter((item) => item.uid !== uid),
    })),
});
