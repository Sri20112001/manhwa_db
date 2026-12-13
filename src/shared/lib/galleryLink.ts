/**
 * Deep link into the standalone gallery app (or its in-app fallback route).
 * Kept free of React Native imports so it is easy to test.
 */

export interface GalleryTarget {
  pornhwaId?: number;
  pornhwaTitle?: string;
  characterId?: number;
  characterName?: string;
}

function enc(value: string | number): string {
  return encodeURIComponent(String(value));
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
