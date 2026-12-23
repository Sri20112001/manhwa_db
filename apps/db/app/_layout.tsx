import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Lock } from '@manhwa/ui/icons';

import { hydrateCache } from '@manhwa/api/cache';
import { setAuthFailureHandler } from '@manhwa/api/client';
import { startDownloadQueue } from '@manhwa/logic/downloads/queue';
import { initLocalLibraryManifestSync } from '@manhwa/logic/localLibrary/manifest';
import { queryClient } from '@manhwa/logic/query/client';
import { startConnectivityMonitoring } from '@manhwa/logic/query/connectivity';
import { hydrateQueue } from '@manhwa/logic/query/mutations.queue';
import { persistOptions } from '@manhwa/logic/query/persistence';
import { useRootStore } from '@manhwa/logic/store';
import {
  listenForChapterAlertTaps,
  setChapterCheckScheduled,
} from '@manhwa/logic/updates/backgroundTask';
import { checkForNewChapters } from '@manhwa/logic/updates/checker';
import { disconnectAccount, refreshSession } from '@manhwa/logic/usecases/connectAccount';
import { IS_GALLERY_APP } from '@manhwa/shared/constants/variant';
import { authenticateWithBiometrics, isBiometricAvailable } from '@manhwa/shared/lib/biometrics';
import { hapticSuccess, hapticWarning } from '@manhwa/shared/lib/haptics';
import { loadApiKey } from '@manhwa/shared/lib/secure';
import { ConnectivityBanner } from '@manhwa/ui/components/feedback/ConnectivityBanner';
import { ConfirmDialogHost } from '@manhwa/ui/components/feedback/ConfirmDialog';
import { ToastHost } from '@manhwa/ui/components/feedback/Toast';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { ThemeProvider, useThemeColors, useThemeMode } from '@manhwa/ui/theme/ThemeProvider';

import '../global.css';

export { RouteErrorBoundary as ErrorBoundary } from '@manhwa/ui/components/feedback/RouteErrorBoundary';

if (Platform.OS !== 'web') {
  SplashScreen.preventAutoHideAsync().catch(() => {});
}

function RootNavigation() {
  const router = useRouter();
  const segments = useSegments();
  const hasKey = useRootStore((state) => state.hasKey);
  const biometricLockEnabled = useRootStore((state) => state.biometricLockEnabled);
  const chapterAlertsEnabled = useRootStore((state) => state.chapterAlertsEnabled);
  const themeMode = useThemeMode();
  const themeColors = useThemeColors();
  const [storeHydrated, setStoreHydrated] = useState(false);
  const [locked, setLocked] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const promptedInitialRef = useRef(false);
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');

  const attemptBiometricUnlock = useCallback(async () => {
    const available = await isBiometricAvailable();
    if (!available) {
      setLocked(false);
      return;
    }
    setLocked(true);
    setUnlockError(null);
    const res = await authenticateWithBiometrics('Unlock InkShelf');
    if (res.ok) {
      hapticSuccess();
      setLocked(false);
      setUnlockError(null);
    } else {
      hapticWarning();
      setUnlockError(res.error ?? 'Authentication required to continue');
    }
  }, []);

  useEffect(() => {
    if (!storeHydrated || !biometricLockEnabled || Platform.OS === 'web') return;
    if (!promptedInitialRef.current) {
      promptedInitialRef.current = true;
      void attemptBiometricUnlock();
    }
  }, [storeHydrated, biometricLockEnabled, attemptBiometricUnlock]);

  useEffect(() => {
    if (!biometricLockEnabled || Platform.OS === 'web') return;

    const sub = AppState.addEventListener('change', (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      if (prev === 'background' && nextState === 'active' && biometricLockEnabled) {
        void attemptBiometricUnlock();
      }
    });
    return () => sub.remove();
  }, [biometricLockEnabled, attemptBiometricUnlock]);

  const showBiometricGate = biometricLockEnabled && locked;

  // New-chapter alerts: keep the background check in step with the setting, check when the app
  // comes to the front, and open the series when an alert is tapped.
  useEffect(() => {
    if (!storeHydrated || IS_GALLERY_APP || Platform.OS === 'web') return;
    void setChapterCheckScheduled(chapterAlertsEnabled).catch(() => {});
    if (!chapterAlertsEnabled) return;
    void checkForNewChapters();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void checkForNewChapters();
    });
    return () => sub.remove();
  }, [storeHydrated, chapterAlertsEnabled]);

  useEffect(() => {
    if (IS_GALLERY_APP || Platform.OS === 'web') return;
    return listenForChapterAlertTaps((url) => router.push(url as never));
  }, [router]);

  useEffect(() => {
    if (IS_GALLERY_APP) return;
    setAuthFailureHandler(async (failedKey) => {
      const currentKey = await loadApiKey();
      if (!failedKey || !currentKey || failedKey === currentKey) {
        await disconnectAccount();
        router.replace('/(auth)/onboarding');
      }
    });
  }, [router]);

  useEffect(() => {
    startConnectivityMonitoring();
    initLocalLibraryManifestSync();
    startDownloadQueue();
    void Promise.all([
      hydrateQueue().catch(() => {}),
      hydrateCache().catch(() => {}),
    ]);
  }, []);

  useEffect(() => {
    let mounted = true;
    const unsub = useRootStore.persist.onFinishHydration(() => {
      if (mounted) setStoreHydrated(true);
    });

    void (async () => {
      try {
        const key = await loadApiKey();
        if (key && !useRootStore.getState().hasKey) {
          await refreshSession();
        }
      } catch {
        // ignore
      } finally {
        if (mounted) setStoreHydrated(true);
      }
    })();

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!storeHydrated) return;
    // The gallery app is public: it needs no account or API key.
    if (IS_GALLERY_APP) return;
    const inAuthGroup = segments[0] === '(auth)';
    const isLocalRoute =
      segments[0] === 'local' ||
      segments[0] === 'local-read' ||
      segments[0] === 'local-series' ||
      (segments[0] === '(tabs)' && (segments as string[])[1] === 'local');
    if (!hasKey && !inAuthGroup && !isLocalRoute) {
      router.replace('/(auth)/onboarding');
    } else if (hasKey && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [storeHydrated, hasKey, segments, router]);

  return (
    <View className="flex-1 bg-background items-center">
      <View className="w-full flex-1 max-w-screen-lg">
        <StatusBar style={themeMode === 'light' ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="series/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="character/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="reader/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="info/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="bookmarks" options={{ headerShown: false }} />
        <Stack.Screen name="lists/index" options={{ headerShown: false }} />
        <Stack.Screen name="lists/new" options={{ headerShown: false }} />
        <Stack.Screen name="lists/[username]/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="activity" options={{ headerShown: false }} />
        <Stack.Screen name="rankings" options={{ headerShown: false }} />
        <Stack.Screen name="tier-lists/index" options={{ headerShown: false }} />
        <Stack.Screen name="tier-lists/[username]/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="stats" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ headerShown: false }} />
        <Stack.Screen name="history" options={{ headerShown: false }} />
        <Stack.Screen name="downloads" options={{ headerShown: false }} />
        <Stack.Screen name="local" options={{ headerShown: false }} />
        <Stack.Screen name="local-read/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="local-series/[key]" options={{ headerShown: false }} />
        <Stack.Screen name="random" options={{ headerShown: false }} />
        <Stack.Screen name="review/[identifier]" options={{ headerShown: false }} />
        <Stack.Screen
          name="filters"
          options={{
            presentation: 'transparentModal',
            animation: 'slide_from_bottom',
            headerShown: false,
          }}
        />
        <Stack.Screen name="u/[uid]" options={{ headerShown: false }} />
        <Stack.Screen name="analytics" options={{ headerShown: false }} />
        <Stack.Screen name="discover/[feed]" options={{ headerShown: false }} />
        <Stack.Screen name="creators/index" options={{ headerShown: false }} />
        <Stack.Screen name="creators/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="chapters/index" options={{ headerShown: false }} />
        <Stack.Screen name="chapters/tag/[tag]" options={{ headerShown: false }} />
        <Stack.Screen name="chapter/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="reviews" options={{ headerShown: false }} />
        <Stack.Screen name="follows/[uid]" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" options={{ title: 'Oops!' }} />
      </Stack>
      <ConnectivityBanner hidden={segments[0] === 'read' || segments[0] === '(auth)'} />
      <ToastHost />
      <ConfirmDialogHost />
      {showBiometricGate ? (
        <View className="absolute inset-0 z-50 items-center justify-center bg-background px-2xl">
          <View className="w-full max-w-xs items-center gap-lg rounded-lg border border-border bg-elevated p-2xl">
            <View className="h-14 w-14 items-center justify-center rounded-full bg-background">
              <Lock size={26} color={themeColors.foreground} />
            </View>
            <View className="items-center gap-xs">
              <Text className="text-h3 font-inter-bold text-foreground">InkShelf Locked</Text>
              <Text className="text-center text-caption text-muted">
                {unlockError ?? 'Verify your identity to access your library'}
              </Text>
            </View>
            <Button
              label="Unlock with Biometrics"
              onPress={() => void attemptBiometricUnlock()}
              className="w-full"
            />
          </View>
        </View>
      ) : null}
      </View>
    </View>
  );
}

export default function RootLayout() {
  const [fontTimeout, setFontTimeout] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular: require('../../../assets/fonts/Inter_400Regular.ttf'),
    Inter_500Medium: require('../../../assets/fonts/Inter_500Medium.ttf'),
    Inter_600SemiBold: require('../../../assets/fonts/Inter_600SemiBold.ttf'),
    Inter_700Bold: require('../../../assets/fonts/Inter_700Bold.ttf'),
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setFontTimeout(true);
      SplashScreen.hideAsync().catch(() => {});
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  const isReady = fontsLoaded || Boolean(fontError) || fontTimeout;

  useEffect(() => {
    if (isReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady]);

  if (!isReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <ThemeProvider>
            <RootNavigation />
          </ThemeProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
