/** Shapes of the generated WaifuDB index (see scripts/waifudb-index.mjs). */

export interface WaifuCharacter {
  id: number;
  name: string;
  description: string;
  /** Paths relative to /api/asset/waifus/, e.g. "Toon/Name.webp". */
  images: string[];
  /** How many images the site says are on file (images may be empty if hidden). */
  expectedImages?: number;
}

export interface WaifuToon {
  slug: string;
  title: string;
  /** Numeric id on pornhwadb.com, used to match catalogue series. */
  pornhwaId: number | null;
  /** Slug on pornhwadb.com (may differ from the WaifuDB slug). */
  pornhwaSlug: string | null;
  characters: WaifuCharacter[];
}

export interface WaifuIndex {
  version: number;
  generatedAt: string;
  source: string;
  toonCount: number;
  characterCount: number;
  imageCount: number;
  toons: WaifuToon[];
}

export interface WaifuCharacterRef {
  toon: WaifuToon;
  character: WaifuCharacter;
}
