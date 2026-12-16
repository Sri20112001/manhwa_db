import { Linking, Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as IntentLauncher from 'expo-intent-launcher';

import type { GalleryPanel } from '@manhwa/api/endpoints/gallery';
import type { ReaderChapterDetail } from '@manhwa/api/endpoints/reader';
import { logger } from '@manhwa/shared/lib/logger';

import { albumName } from './galleryNames';

/**
 * Copies downloaded chapters into the phone's shared media library, so they are
 * visible in the system Gallery (and any other app) without the user doing
 * anything. Each series becomes its own album: "InkShelf - <Series>".
 *
 * The in-app download is still the copy the reader opens offline. This module
 * only mirrors it into the gallery.
 */

export const GALLERY_ALBUM_PREFIX = 'InkShelf';

/** MediaLibrary works on Android and iOS; the web build has no device gallery. */
export const gallerySupported = Platform.OS === 'android' || Platform.OS === 'ios';

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'heic', 'heif']);

/** Album title for a series, e.g. "InkShelf - Solo Leveling". */
export function galleryAlbumTitle(seriesTitle: string): string {
  return `${GALLERY_ALBUM_PREFIX} - ${albumName(seriesTitle)}`;
}

/** A short description for settings and empty states. */
export function galleryLocationLabel(): string {
  return Platform.OS === 'ios' ? 'Photos app' : 'Gallery app';
}

function isImageUri(uri: string): boolean {
  const clean = uri.split(/[?#]/)[0] ?? uri;
  const dot = clean.lastIndexOf('.');
  if (dot === -1) return false;
  return IMAGE_EXTENSIONS.has(clean.slice(dot + 1).toLowerCase());
}

function fileNameOf(uri: string): string {
  const clean = uri.split(/[?#]/)[0] ?? uri;
  return clean.slice(clean.lastIndexOf('/') + 1);
}

let permissionState: boolean | null = null;

/** Android 14+ and iOS 14+ can grant access to selected photos only; saving still works. */
function canUseLibrary(permission: MediaLibrary.PermissionResponse): boolean {
  return permission.granted || permission.accessPrivileges === 'limited';
}

/**
 * Asks for photo-library access once per session. Saving only needs write
 * access, but reading the album back (to avoid duplicates) needs read access.
 */
async function ensureGalleryPermission(): Promise<boolean> {
  if (!gallerySupported) return false;
  if (permissionState !== null) return permissionState;
  try {
    const current = await MediaLibrary.getPermissionsAsync(false, ['photo']);
    if (canUseLibrary(current)) {
      permissionState = true;
      return true;
    }
    if (!current.canAskAgain && current.status === 'denied') {
      permissionState = false;
      return false;
    }
    const asked = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
    permissionState = canUseLibrary(asked);
    return permissionState;
  } catch (error) {
    logger.warn('Could not request gallery permission', {
      message: error instanceof Error ? error.message : String(error),
    });
    permissionState = false;
    return false;
  }
}

/**
 * Mirrors a downloaded chapter (whose page URLs are local files) into its
 * series album. Returns true when the gallery copy is present or already was.
 * Never throws; a failure leaves the offline copy untouched.
 */
export async function saveChapterToGallery(detail: ReaderChapterDetail): Promise<boolean> {
  if (!gallerySupported) return false;

  const files = detail.pages.map((page) => page.url).filter(isImageUri);
  if (files.length === 0) return false;
  if (!(await ensureGalleryPermission())) return false;

  const title = galleryAlbumTitle(detail.series.title);

  try {
    let album = await MediaLibrary.Album.get(title);

    // Re-downloading a chapter should refresh the album copy, not duplicate it.
    const alreadyThere = new Set<string>();
    if (album) {
      try {
        const assets = await album.getAssets();
        for (const asset of assets) {
          alreadyThere.add(await asset.getFilename());
        }
      } catch {
        // Reading the album is best effort; save the pages anyway.
      }
    }

    const pending = files.filter((uri) => !alreadyThere.has(fileNameOf(uri)));
    if (pending.length === 0) return true;

    const assets: MediaLibrary.Asset[] = [];
    for (const uri of pending) {
      assets.push(await MediaLibrary.Asset.create(uri));
    }

    if (album) {
      await album.add(assets);
    } else {
      // moveAssets keeps one physical copy instead of duplicating into the album.
      album = await MediaLibrary.Album.create(title, assets, true);
    }
    return true;
  } catch (error) {
    logger.warn('Could not copy a chapter to the phone gallery', {
      slug: detail.series.slug,
      chapter: detail.number,
      message: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

/** Opens the phone's gallery app. Returns false when no gallery app is available. */
export async function openGallery(seriesTitle?: string): Promise<boolean> {
  if (Platform.OS === 'ios') {
    try {
      await Linking.openURL('photos-redirect://');
      return true;
    } catch {
      return false;
    }
  }
  if (Platform.OS !== 'android') return false;

  // Prefer opening an actual saved page in the gallery app, which lands the
  // user in the image viewer with swipe access to the rest of the album.
  const imageUri = await latestSavedImage(seriesTitle);
  if (imageUri) {
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: imageUri,
        type: 'image/*',
        // FLAG_GRANT_READ_URI_PERMISSION: let the gallery read our media URI.
        flags: 1,
      });
      return true;
    } catch {
      // Fall through to the generic gallery intent.
    }
  }

  try {
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { type: 'image/*' });
    return true;
  } catch (error) {
    logger.warn('Could not open the phone gallery', {
      message: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

/** A content URI for the newest saved page, so Android can open it in the gallery. */
async function latestSavedImage(seriesTitle?: string): Promise<string | null> {
  try {
    if (!(await ensureGalleryPermission())) return null;
    const albums = seriesTitle
      ? [await MediaLibrary.Album.get(galleryAlbumTitle(seriesTitle))].filter(
          (album): album is MediaLibrary.Album => album !== null,
        )
      : await MediaLibrary.Album.getAll();

    // Only albums this app created; other albums in the library are not ours.
    const ours: MediaLibrary.Album[] = [];
    for (const album of albums) {
      if ((await album.getTitle()).startsWith(`${GALLERY_ALBUM_PREFIX} - `)) ours.push(album);
    }
    for (const album of ours) {
      const assets = await album.getAssets();
      const first = assets[0];
      if (first) return await first.getUri();
    }
  } catch {
    // Fall back to the generic intent below.
  }
  return null;
}

/**
 * Downloads one or more gallery panels into the device's photo library under
 * the "InkShelf - Gallery" album. Returns counts of saved and failed panels.
 */
export async function saveGalleryPanelsToLibrary(
  panels: GalleryPanel[],
): Promise<{ saved: number; failed: number }> {
  if (!gallerySupported || panels.length === 0) {
    return { saved: 0, failed: panels.length };
  }
  if (!(await ensureGalleryPermission())) {
    return { saved: 0, failed: panels.length };
  }

  let saved = 0;
  let failed = 0;
  let album: MediaLibrary.Album | null = null;
  const albumTitle = `${GALLERY_ALBUM_PREFIX} - Gallery`;

  try {
    album = await MediaLibrary.Album.get(albumTitle);
  } catch {
    album = null;
  }

  for (const panel of panels) {
    const uri = panel.image_path;
    if (!uri) {
      failed += 1;
      continue;
    }

    const clean = uri.split(/[?#]/)[0] ?? uri;
    const dot = clean.lastIndexOf('.');
    const ext = dot !== -1 && clean.length - dot <= 6 ? clean.slice(dot) : '.jpg';
    const tempFile = new File(Paths.cache, `gallery-panel-${panel.id}-${Date.now()}${ext}`);

    try {
      const downloaded = await File.downloadFileAsync(uri, tempFile);
      const asset = await MediaLibrary.Asset.create(downloaded.uri);
      if (album) {
        await album.add([asset]);
      } else {
        album = await MediaLibrary.Album.create(albumTitle, [asset], true);
      }
      saved += 1;
    } catch (error) {
      failed += 1;
      logger.warn('Could not save gallery panel to photo library', {
        panelId: panel.id,
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      try {
        if (tempFile.exists) tempFile.delete();
      } catch {
        // Ignore temp file cleanup errors.
      }
    }
  }

  return { saved, failed };
}
