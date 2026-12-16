import {
  GALLERY_APP_SCHEME,
  INFO_APP_SCHEME,
  IS_GALLERY_APP,
  IS_READER_APP,
  READER_APP_SCHEME,
} from './variant';

/**
 * Expo web in development: browsers enforce CORS, and pornhwadb.com /
 * pornhwareader.com do not allow cross-origin calls from localhost. In that
 * case requests go to the Metro dev server's `/__proxy/<name>` route
 * (dev/webCorsProxy.js), which forwards them server-side. Native builds and
 * production web builds call the sites directly. Set
 * EXPO_PUBLIC_DISABLE_WEB_PROXY=1 to opt out.
 */
const USE_WEB_DEV_PROXY =
  typeof document !== 'undefined' &&
  process.env.NODE_ENV !== 'production' &&
  process.env.EXPO_PUBLIC_DISABLE_WEB_PROXY !== '1';

function viaWebDevProxy(name: 'api' | 'site' | 'reader', url: string): string {
  return USE_WEB_DEV_PROXY ? `/__proxy/${name}` : url;
}

export const API_BASE_URL = viaWebDevProxy(
  'api',
  process.env.EXPO_PUBLIC_API_BASE_URL || 'https://pornhwadb.com/api/v1',
);

/**
 * Website origin, for links the user opens (never rewritten to the dev proxy).
 */
export const SITE_BASE_URL =
  process.env.EXPO_PUBLIC_SITE_BASE_URL || 'https://pornhwadb.com';

/**
 * Where read-only site features (e.g. Gallery) that are not part of the
 * versioned API v1 contract are fetched from.
 */
export const SITE_FETCH_BASE_URL = viaWebDevProxy('site', SITE_BASE_URL);

/**
 * Reader website origin, for deep links the user opens.
 */
export const READER_BASE_URL =
  process.env.EXPO_PUBLIC_READER_BASE_URL || 'https://pornhwareader.com';

/**
 * Where reader chapter pages are fetched from.
 */
export const READER_FETCH_BASE_URL = viaWebDevProxy('reader', READER_BASE_URL);

/** The unified app: catalogue, reader, gallery and InkShelf art in one. */
export const APP_NAME = 'InkShelf';
export const APP_SCHEME = IS_READER_APP
  ? READER_APP_SCHEME
  : IS_GALLERY_APP
    ? GALLERY_APP_SCHEME
    : INFO_APP_SCHEME;
export const APP_VERSION = '1.0.0';

export const API_KEY_HEADER = 'X-API-Key';

export const SCOPES = ['catalogue:read', 'library:read', 'library:write'] as const;
export type Scope = (typeof SCOPES)[number];

export const REQUEST_TIMEOUT_MS = 15_000;
