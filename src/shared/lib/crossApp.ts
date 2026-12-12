import { useMemo } from 'react';
import { Linking, Platform } from 'react-native';
import { useRouter } from 'expo-router';

import {
  INFO_APP_SCHEME,
  IS_INFO_APP,
  IS_READER_APP,
  READER_APP_SCHEME,
} from '@/shared/constants/variant';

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

/**
 * Navigation that crosses between the info app and the reader app.
 * Reading goes to the reader app; series details go to the info app. When the
 * other app is missing, the screen opens inside this app instead, so each app
 * still works on its own.
 */
export function useCrossAppNav() {
  const router = useRouter();

  return useMemo(() => {
    const openChapter = (slug: string, chapter: number | string) => {
      const path = `/read/${enc(slug)}/${enc(chapter)}`;
      if (IS_READER_APP) {
        router.push(path as never);
        return;
      }
      void openInOtherApp(READER_APP_SCHEME, path).then((opened) => {
        if (!opened) router.push(path as never);
      });
    };

    const openChapterList = (slug: string) => {
      if (IS_READER_APP) {
        // In the reader app the series route shows the chapter list.
        router.push(`/pornhwa/${enc(slug)}` as never);
        return;
      }
      const path = `/reader/${enc(slug)}`;
      void openInOtherApp(READER_APP_SCHEME, path).then((opened) => {
        if (!opened) router.push(path as never);
      });
    };

    const openSeriesInfo = (slug: string) => {
      if (IS_INFO_APP) {
        router.push(`/pornhwa/${enc(slug)}` as never);
        return;
      }
      void openInOtherApp(INFO_APP_SCHEME, `/pornhwa/${enc(slug)}`).then((opened) => {
        if (!opened) router.push(`/info/${enc(slug)}` as never);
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

    return { openChapter, openChapterList, openSeriesInfo, openCatalogue };
  }, [router]);
}
