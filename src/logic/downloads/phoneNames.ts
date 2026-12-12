/**
 * Names for the organised copy of a chapter saved to the phone's storage:
 *
 *   ManhwaDB/<Series title>/Chapter 012/001.jpg
 *
 * Numbers are zero-padded so files and folders sort in reading order in any
 * gallery or file manager.
 */

export const PHONE_ROOT_NAME = 'ManhwaDB';

const MAX_SEGMENT = 80;

/** Turns a title into a folder name that works on Android and iOS file systems. */
export function folderName(value: string, fallback = 'Untitled'): string {
  const cleaned = value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .replace(/[. ]+$/, '')
    .slice(0, MAX_SEGMENT)
    .trim();
  return cleaned || fallback;
}

/** "Chapter 012", "Chapter 012.5" */
export function chapterFolderName(chapter: number): string {
  if (!Number.isFinite(chapter) || chapter < 0) return `Chapter ${String(chapter)}`;
  const [whole, fraction] = String(chapter).split('.');
  return `Chapter ${(whole ?? '0').padStart(3, '0')}${fraction ? `.${fraction}` : ''}`;
}

/** "001.jpg"; padded to at least 3 digits, more for very long chapters. */
export function pageFileName(index: number, total: number, extension: string): string {
  const width = Math.max(3, String(total).length);
  const ext = extension.startsWith('.') ? extension : `.${extension}`;
  return `${String(index + 1).padStart(width, '0')}${ext === '.img' ? '.jpg' : ext}`;
}

export function mimeTypeFor(fileName: string): string {
  const ext = fileName.slice(fileName.lastIndexOf('.') + 1).toLowerCase();
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'avif':
      return 'image/avif';
    default:
      return 'application/octet-stream';
  }
}

/**
 * The display name of an Android Storage Access Framework entry, read from its
 * content URI (".../document/primary%3ADownload%2FManhwaDB%2FSolo" -> "Solo").
 * Falls back to the last path segment for plain file URIs.
 */
export function nameFromUri(uri: string): string {
  const trimmed = uri.replace(/\/+$/, '');
  const last = trimmed.slice(trimmed.lastIndexOf('/') + 1);
  let decoded = last;
  try {
    decoded = decodeURIComponent(last);
  } catch {
    // Keep the raw segment.
  }
  const afterSlash = decoded.slice(decoded.lastIndexOf('/') + 1);
  return afterSlash.includes(':') ? afterSlash.slice(afterSlash.lastIndexOf(':') + 1) : afterSlash;
}

/** Folder path inside the phone root, for display ("ManhwaDB/Solo Leveling/Chapter 012"). */
export function chapterDisplayPath(seriesTitle: string, chapter: number): string {
  return `${PHONE_ROOT_NAME}/${folderName(seriesTitle)}/${chapterFolderName(chapter)}`;
}
