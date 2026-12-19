import { useMemo } from 'react';
import { useRouter } from 'expo-router';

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
 * Navigation across catalogue, reader, and gallery views inside the unified app.
 */
export function useCrossAppNav() {
  const router = useRouter();

  return useMemo(() => {
    const openChapter = (slug: string, chapter: number | string) => {
      if (slug.startsWith('local::')) {
        router.push(`/local-read/${enc(slug.slice(7))}` as never);
        return;
      }
      router.push(`/read/${enc(slug)}/${enc(chapter)}` as never);
    };

    const openChapterList = (slug: string) => {
      if (slug.startsWith('local::')) {
        router.push('/local' as never);
        return;
      }
      router.push(`/reader/${enc(slug)}` as never);
    };

    const openSeriesInfo = (slug: string) => {
      router.push(`/series/${enc(slug)}` as never);
    };

    const openGallery = (target: GalleryTarget = {}) => {
      router.push(galleryPath(target) as never);
    };

    const openCatalogue = () => {
      router.push('/(tabs)/browse' as never);
    };

    return { openChapter, openChapterList, openSeriesInfo, openGallery, openCatalogue };
  }, [router]);
}
