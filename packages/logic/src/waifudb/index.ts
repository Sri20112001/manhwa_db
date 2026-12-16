import rawIndex from '@manhwa/logic/data/waifudb.json';

import type { WaifuCharacterRef, WaifuIndex, WaifuToon } from './types';

/**
 * Catalogue snapshot generated from waifudb.org by scripts/waifudb-index.mjs.
 * The site has no public JSON API, so the app ships an index instead of making
 * 1,800 page requests at runtime.
 */
export const waifuIndex = rawIndex as unknown as WaifuIndex;

const toonsBySlug = new Map<string, WaifuToon>();
const toonsByPornhwaId = new Map<number, WaifuToon>();
const charactersById = new Map<number, WaifuCharacterRef>();

for (const toon of waifuIndex.toons) {
  toonsBySlug.set(toon.slug, toon);
  if (toon.pornhwaId != null) toonsByPornhwaId.set(toon.pornhwaId, toon);
  for (const character of toon.characters) {
    charactersById.set(character.id, { toon, character });
  }
}

export function getWaifuToon(slug: string): WaifuToon | null {
  return toonsBySlug.get(slug) ?? null;
}

export function getWaifuToonByPornhwaId(pornhwaId: number): WaifuToon | null {
  return toonsByPornhwaId.get(pornhwaId) ?? null;
}

export function getWaifuCharacter(id: number): WaifuCharacterRef | null {
  return charactersById.get(id) ?? null;
}

/** Lowercase, strip accents and punctuation so site spellings can be compared. */
export function normalizeWaifuName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** WaifuDB entry for a catalogue character: same series id and matching name. */
export function findWaifuCharacterForSeries(
  pornhwaId: number | null | undefined,
  characterName: string,
): WaifuCharacterRef | null {
  if (!pornhwaId) return null;
  const toon = toonsByPornhwaId.get(pornhwaId);
  if (!toon) return null;

  const wanted = normalizeWaifuName(characterName);
  if (!wanted) return null;

  const exact = toon.characters.find((character) => normalizeWaifuName(character.name) === wanted);
  if (exact) return { toon, character: exact };

  const containing = toon.characters.find((character) => {
    const name = normalizeWaifuName(character.name);
    return name.length > 2 && (name.includes(wanted) || wanted.includes(name));
  });
  return containing ? { toon, character: containing } : null;
}

/** All characters in one toon that have at least one image. */
export function waifuCharactersBySeries(pornhwaId: number): WaifuCharacterRef[] {
  const toon = toonsByPornhwaId.get(pornhwaId);
  if (!toon) return [];
  return toon.characters
    .filter((character) => character.images.length > 0)
    .map((character) => ({ toon, character }));
}

export interface WaifuSearchResults {
  toons: WaifuToon[];
  characters: WaifuCharacterRef[];
}

function score(text: string, query: string): number {
  const value = text.toLowerCase();
  if (value === query) return 3;
  if (value.startsWith(query)) return 2;
  if (value.includes(query)) return 1;
  return 0;
}

/** Searches toon titles and character names. Results are ordered by relevance. */
export function searchWaifus(query: string, limit = 60): WaifuSearchResults {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) {
    return { toons: [], characters: [] };
  }

  const toonHits: { toon: WaifuToon; score: number }[] = [];
  const characterHits: { ref: WaifuCharacterRef; score: number }[] = [];

  for (const toon of waifuIndex.toons) {
    const toonScore = score(toon.title, needle);
    if (toonScore > 0) toonHits.push({ toon, score: toonScore });

    let best = toonScore;
    for (const character of toon.characters) {
      const characterScore = score(character.name, needle);
      if (characterScore > 0) {
        characterHits.push({ ref: { toon, character }, score: characterScore });
        if (characterScore > best) best = characterScore;
      }
    }
  }

  toonHits.sort((a, b) => b.score - a.score || a.toon.title.localeCompare(b.toon.title));
  characterHits.sort(
    (a, b) => b.score - a.score || a.ref.character.name.localeCompare(b.ref.character.name),
  );

  return {
    toons: toonHits.slice(0, limit).map((hit) => hit.toon),
    characters: characterHits.slice(0, limit).map((hit) => hit.ref),
  };
}

export const WAIFU_SITE = 'https://waifudb.org';

/**
 * The site only serves artwork through its image route, and that route checks
 * the referer. Build the same URLs the website uses.
 */
export function waifuImageUrl(path: string, width = 384): string {
  const cleanPath = path.replace(/^\/+/, '').replace(/^api\/asset\/waifus\//, '');
  const assetPath = `/api/asset/waifus/${cleanPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')}`;
  return `${WAIFU_SITE}/_next/image?url=${encodeURIComponent(assetPath)}&w=${width}&q=75`;
}

/** Headers required by waifudb.org's image route. */
export const WAIFU_IMAGE_HEADERS = { Referer: `${WAIFU_SITE}/` };

export function waifuToonUrl(slug: string): string {
  return `${WAIFU_SITE}/toons/${slug}`;
}

export function waifuCharacterUrl(id: number): string {
  return `${WAIFU_SITE}/waifu/${id}`;
}
