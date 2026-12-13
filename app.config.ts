import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * One codebase, three apps. EXPO_PUBLIC_APP_VARIANT selects which one gets
 * built: reader → Pornhwa Reader, gallery → Pornhwa Gallery, anything else →
 * Pornhwa DB (the info app). Each has its own app id and URL scheme so they
 * install side by side and open each other.
 * Keep the schemes in sync with src/shared/constants/variant.ts.
 */
const REQUESTED_VARIANT = process.env.EXPO_PUBLIC_APP_VARIANT;

const VARIANTS = {
  reader: { name: 'Pornhwa Reader', scheme: 'pornhwareader', appId: 'com.pornhwadb.reader' },
  gallery: { name: 'Pornhwa Gallery', scheme: 'pornhwagallery', appId: 'com.pornhwadb.gallery' },
  info: { name: 'Pornhwa DB', scheme: 'pornhwadb', appId: 'com.pornhwadb.mobile' },
} as const;

type VariantKey = keyof typeof VARIANTS;

const VARIANT_KEY: VariantKey =
  REQUESTED_VARIANT === 'reader' || REQUESTED_VARIANT === 'gallery' ? REQUESTED_VARIANT : 'info';

const VARIANT = VARIANTS[VARIANT_KEY];

/** Schemes of the other apps, so each can check whether they are installed. */
const OTHER_APP_SCHEMES = (Object.keys(VARIANTS) as VariantKey[])
  .filter((key) => key !== VARIANT_KEY)
  .map((key) => VARIANTS[key].scheme);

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
      // Lets each app check whether the other ones are installed.
      LSApplicationQueriesSchemes: OTHER_APP_SCHEMES,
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
