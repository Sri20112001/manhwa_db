import type { ConfigContext, ExpoConfig } from 'expo/config';

process.env.EXPO_PUBLIC_APP_VARIANT = 'info';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'InkShelf',
  slug: 'manhwa-db-app',
  version: '1.0.0',
  orientation: 'portrait',
  icon: '../../assets/images/icon-db.png',
  scheme: 'inkshelf',
  userInterfaceStyle: 'dark',
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.inkshelf.app',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      UIFileSharingEnabled: true,
      LSSupportsOpeningDocumentsInPlace: true,
    },
  },
  android: {
    package: 'com.inkshelf.app',
    adaptiveIcon: {
      foregroundImage: '../../assets/images/adaptive-db.png',
      backgroundColor: '#0B0D11',
    },
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: '../../assets/images/favicon-db.png',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-image',
    'expo-status-bar',
    'expo-background-task',
    './plugins/withWorkManagerProguard',
    [
      'expo-notifications',
      {
        color: '#0B0D11',
      },
    ],
    [
      'expo-media-library',
      {
        photosPermission:
          'InkShelf adds chapters you download to your photo library so you can view them in your gallery app.',
        savePhotosPermission: 'InkShelf saves chapters you download to your photo library.',
        granularPermissions: ['photo'],
      },
    ],
    [
      'expo-splash-screen',
      {
        image: '../../assets/images/splash.png',
        resizeMode: 'contain',
        backgroundColor: '#0B0D11',
      },
    ],
    [
      'expo-font',
      {
        fonts: [
          '../../assets/fonts/Inter_400Regular.ttf',
          '../../assets/fonts/Inter_500Medium.ttf',
          '../../assets/fonts/Inter_600SemiBold.ttf',
          '../../assets/fonts/Inter_700Bold.ttf',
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
