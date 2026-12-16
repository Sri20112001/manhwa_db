import { useMemo } from 'react';
import { Linking, Platform } from 'react-native';
import { useRouter } from 'expo-router';

import {
  GALLERY_APP_SCHEME,
  INFO_APP_SCHEME,
  IS_GALLERY_APP,
  IS_INFO_APP,
  IS_READER_APP,
  READER_APP_SCHEME,
} from '@manhwa/shared/constants/variant';

/**
 * Opens a path in the other app through its URL scheme. Resolves false when
 * that app is not installed (or on web), so the caller can fall back to the
 * same screen inside this app.
 */
async function openInOtherApp(scheme: string, path: string): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await Linking.openURL(`${scheme}://${path.replace(/^\/+/, '')}`);
    return true;
  } catch {
    return false;
  }
}

function enc(value: string | number): string {
  return encodeURIComponent(String(value));
}

export interface GalleryTarget {
  pornhwaId?: number;
  pornhwaTitle?: string;
  characterId?: number;
  characterName?: string;
}

/** `/gallery` with an optional series or character filter. */
export function galleryPath(target: GalleryTarget = {}): string {
  const params: string[] = [];
  if (target.pornhwaId) params.push(`pornhwaId=${enc(target.pornhwaId)}`);
  if (target.pornhwaTitle) params.push(`pornhwaTitle=${enc(target.pornhwaTitle)}`);
  if (target.characterId) params.push(`characterId=${enc(target.characterId)}`);
  if (target.characterName) params.push(`characterName=${enc(target.characterName)}`);
  return params.length > 0 ? `/gallery?${params.join('&')}` : '/gallery';
}

/**
 * Navigation that crosses between the three apps.
 * Reading goes to the reader app, series details to the info app, and the
 * image gallery to the gallery app. When the other app is missing, the screen
 * opens inside this app instead, so each app still works on its own.
 */
export function useCrossAppNav() {
  const router = useRouter();

  return useMemo(() => {
    const openChapter = (slug: string, chapter: number | string) => {
      const path = `/read/${enc(slug)}/${enc(chapter)}`;
      // WaifuDB is one app: reading opens right here, never another package.
      if (IS_READER_APP || IS_INFO_APP) {
        router.push(path as never);
        return;
      }
      void openInOtherApp(READER_APP_SCHEME, path).then((opened) => {
        if (!opened) router.push(path as never);
      });
    };

    const openChapterList = (slug: string) => {
      if (IS_READER_APP || IS_INFO_APP) {
        router.push(`/series/${enc(slug)}` as never);
        return;
      }
      const path = `/reader/${enc(slug)}`;
      void openInOtherApp(READER_APP_SCHEME, path).then((opened) => {
        if (!opened) router.push(path as never);
      });
    };

    const openSeriesInfo = (slug: string) => {
      if (IS_INFO_APP) {
        router.push(`/series/${enc(slug)}` as never);
        return;
      }
      void openInOtherApp(INFO_APP_SCHEME, `/series/${enc(slug)}`).then((opened) => {
        if (!opened) router.push(`/info/${enc(slug)}` as never);
      });
    };

    /** Opens the gallery app, optionally filtered to one series or character. */
    const openGallery = (target: GalleryTarget = {}) => {
      const path = galleryPath(target);
      // The unified WaifuDB app ships the gallery itself.
      if (IS_GALLERY_APP || IS_INFO_APP) {
        router.push(path as never);
        return;
      }
      void openInOtherApp(GALLERY_APP_SCHEME, path).then((opened) => {
        if (!opened) router.push(path as never);
      });
    };

    /** Reader app: go find something new to read in the info app. */
    const openCatalogue = () => {
      if (IS_INFO_APP) {
        router.push('/(tabs)/browse' as never);
        return;
      }
      void openInOtherApp(INFO_APP_SCHEME, '/').then((opened) => {
        if (!opened) router.push('/(tabs)/search' as never);
      });
    };

    return { openChapter, openChapterList, openSeriesInfo, openGallery, openCatalogue };
  }, [router]);
}
