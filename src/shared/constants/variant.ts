/**
 * One codebase builds three apps:
 * - "info"    (Pornhwa DB): catalogue, search, series pages, library, profile.
 * - "reader"  (Pornhwa Reader): reading, chapter lists, history, downloads.
 * - "gallery" (Pornhwa Gallery): the series gallery on its own.
 *
 * Pick the app with EXPO_PUBLIC_APP_VARIANT=reader|gallery|info when starting
 * or building (see `npm run start:reader`, `npm run start:gallery` and the
 * per-variant profiles in eas.json). Anything else builds the info app.
 */
export type AppVariant = 'info' | 'reader' | 'gallery';

const REQUESTED_VARIANT = process.env.EXPO_PUBLIC_APP_VARIANT;

export const APP_VARIANT: AppVariant =
  REQUESTED_VARIANT === 'reader'
    ? 'reader'
    : REQUESTED_VARIANT === 'gallery'
      ? 'gallery'
      : 'info';

export const IS_READER_APP = APP_VARIANT === 'reader';
export const IS_INFO_APP = APP_VARIANT === 'info';
export const IS_GALLERY_APP = APP_VARIANT === 'gallery';

/** URL schemes each app registers, used to open one app from another. */
export const INFO_APP_SCHEME = 'pornhwadb';
export const READER_APP_SCHEME = 'pornhwareader';
export const GALLERY_APP_SCHEME = 'pornhwagallery';
