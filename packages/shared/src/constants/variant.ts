/**
 * InkShelf is one Android app: the catalogue, reader, series gallery and the
 * InkShelf character-art browser all live in the "info" variant. The reader
 * and gallery variant flags remain only for shared components that still
 * check them.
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

/** URL schemes. InkShelf registers `waifudb`; the others are legacy aliases. */
export const INFO_APP_SCHEME = 'waifudb';
export const READER_APP_SCHEME = 'manhwareader';
export const GALLERY_APP_SCHEME = 'manhwagallery';
