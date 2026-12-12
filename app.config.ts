import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * One codebase, two apps. EXPO_PUBLIC_APP_VARIANT=reader builds Pornhwa
 * Reader; anything else builds Pornhwa DB (the info app). Each has its own
 * app id and URL scheme so both install side by side and open each other.
 * Keep the schemes in sync with src/shared/constants/variant.ts.
 */
const IS_READER = process.env.EXPO_PUBLIC_APP_VARIANT === 'reader';

const VARIANT = IS_READER
  ? { name: 'Pornhwa Reader', scheme: 'pornhwareader', appId: 'com.pornhwadb.reader' }
  : { name: 'Pornhwa DB', scheme: 'pornhwadb', appId: 'com.pornhwadb.mobile' };

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: VARIANT.name,
  slug: 'manhwa-db-app',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: VARIANT.scheme,
  userInterfaceStyle: 'dark',
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: false,
    bundleIdentifier: VARIANT.appId,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      // Lets each app check whether the other one is installed.
      LSApplicationQueriesSchemes: [IS_READER ? 'pornhwadb' : 'pornhwareader'],
      // Show the app's Documents folder in the iOS Files app.
      UIFileSharingEnabled: true,
      LSSupportsOpeningDocumentsInPlace: true,
    },
  },
  android: {
    package: VARIANT.appId,
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#000000',
    },
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-image',
    'expo-status-bar',
    [
      'expo-media-library',
      {
        // Downloaded chapters are mirrored to the phone gallery automatically.
        photosPermission:
          'Pornhwa Reader adds chapters you download to your photo library so you can view them in your gallery app.',
        savePhotosPermission:
          'Pornhwa Reader saves chapters you download to your photo library.',
        granularPermissions: ['photo'],
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash.png',
        resizeMode: 'contain',
        backgroundColor: '#000000',
      },
    ],
    [
      'expo-font',
      {
        fonts: [
          './assets/fonts/Inter_400Regular.ttf',
          './assets/fonts/Inter_500Medium.ttf',
          './assets/fonts/Inter_600SemiBold.ttf',
          './assets/fonts/Inter_700Bold.ttf',
        ],
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
  },
  updates: {
    enabled: false,
    checkAutomatically: 'NEVER',
  },
  owner: config.owner ?? 'pugalsriganeshs-team',
  extra: {
    ...config.extra,
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://pornhwadb.com/api/v1',
    eas: {
      ...((config.extra as { eas?: Record<string, unknown> } | undefined)?.eas ?? {}),
      projectId:
        process.env.EAS_PROJECT_ID ??
        (config.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
        '0289c71c-a13b-4538-bb2e-2bc86b65f89d',
    },
  },
});
