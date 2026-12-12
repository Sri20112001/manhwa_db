/**
 * Naming helper for the automatic gallery copy of a series:
 *
 *   ManhwaDB - Solo Leveling   (album)
 *
 * Album titles share the device's media library, so they are cleaned to remove
 * characters that confuse some gallery apps and trimmed to a sane length.
 */

const MAX_ALBUM_NAME = 80;

/** Turns a series title into a gallery album name that works on Android and iOS. */
export function albumName(value: string, fallback = 'Untitled'): string {
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .replace(/[. ]+$/, '')
    .slice(0, MAX_ALBUM_NAME)
    .trim();
  return cleaned || fallback;
}
