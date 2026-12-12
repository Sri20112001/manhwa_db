/**
 * One codebase builds two apps:
 * - "info"   (Pornhwa DB): catalogue, search, series pages, library, profile.
 * - "reader" (Pornhwa Reader): reading, chapter lists, history, downloads.
 *
 * Pick the app with EXPO_PUBLIC_APP_VARIANT=reader|info when starting or
 * building (see `npm run start:reader` and the reader-* profiles in eas.json).
 * Anything other than "reader" builds the info app.
 */
export type AppVariant = 'info' | 'reader';

export const APP_VARIANT: AppVariant =
  process.env.EXPO_PUBLIC_APP_VARIANT === 'reader' ? 'reader' : 'info';

export const IS_READER_APP = APP_VARIANT === 'reader';
export const IS_INFO_APP = APP_VARIANT === 'info';

/** URL schemes each app registers, used to open one app from the other. */
export const INFO_APP_SCHEME = 'pornhwadb';
export const READER_APP_SCHEME = 'pornhwareader';
