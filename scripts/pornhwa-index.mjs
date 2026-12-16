#!/usr/bin/env node
/**
 * Builds the compact, bundled InkShelf catalogue index used for instant
 * offline browse, character listing and search.
 *
 * Primary source (recommended, nightly official export):
 *
 *   PORNWHADB_API_KEY=phdb_live_... npm run index:catalogue
 *
 * The script asks /api/dumps/manifest for the latest nightly JSON export,
 * downloads /api/dumps/latest/json with the X-API-Key header, verifies the
 * SHA-256 checksum, extracts the JSON from the tar.gz and writes a slim index
 * containing series, characters and tags only:
 *
 *   packages/logic/src/data/catalogue.json
 *
 * The public site also exposes its own read-only catalogue endpoints. When no
 * key is configured (or while bootstrapping locally) you can build the same
 * index from those public SSR/JSON sources:
 *
 *   npm run index:catalogue -- --from-site
 *
 * Options:
 *   --out <path>      output file (default packages/logic/src/data/catalogue.json)
 *   --key <key>       API key (defaults to PORNWHADB_API_KEY)
 *   --from-site       build from public site catalogue endpoints instead of the dump
 *   --limit <count>   only process the first N series (useful for quick checks)
 *   --concurrency <n> detail request concurrency in --from-site mode (default 8)
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const SITE = 'https://pornhwadb.com';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const TIMEOUT_MS = 45_000;

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  const value = process.argv[index + 1];
  return value && !value.startsWith('--') ? value : fallback;
}

const hasFlag = (name) => process.argv.includes(`--${name}`);

const OUT = resolve(ROOT, arg('out', 'packages/logic/src/data/catalogue.json'));
const API_KEY = arg('key', process.env.PORNWHADB_API_KEY ?? process.env.PORNWHADB_DUMP_KEY ?? '');
const FROM_SITE = hasFlag('from-site');
const LIMIT = Number(arg('limit', '0')) || 0;
const CONCURRENCY = Math.max(1, Number(arg('concurrency', '8')) || 8);

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function fetchBuffer(url, headers = {}, attempt = 0) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, ...headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 404) return { notFound: true, res };
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      const error = new Error(`${res.status} ${res.statusText}${body ? `: ${body.slice(0, 220)}` : ''}`);
      error.status = res.status;
      throw error;
    }
    return { res, buffer: Buffer.from(await res.arrayBuffer()) };
  } catch (error) {
    const retryable = error?.status === 429 || error?.status >= 500 || !error?.status;
    if (attempt < 3 && retryable) {
      await sleep(500 * (attempt + 1) ** 2);
      return fetchBuffer(url, headers, attempt + 1);
    }
    throw error;
  }
}

async function fetchJson(url, headers = {}) {
  const result = await fetchBuffer(url, { Accept: 'application/json', ...headers });
  if (result.notFound) return null;
  return JSON.parse(result.buffer.toString('utf8'));
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  let done = 0;

  async function run() {
    while (next < items.length) {
      const index = next;
      next += 1;
      try {
        results[index] = await worker(items[index], index);
      } catch (error) {
        results[index] = undefined;
        console.warn(`  ! ${items[index]}: ${error.message}`);
      }
      done += 1;
      if (done % 100 === 0 || done === items.length) console.log(`  ${done}/${items.length}`);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

/** Minimal ustar/GNU tar reader: returns the first JSON entry in a tar buffer. */
function extractJsonFromTar(tar) {
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;

    const readString = (start, length) => {
      const slice = header.subarray(start, start + length);
      const end = slice.indexOf(0);
      return slice.subarray(0, end === -1 ? slice.length : end).toString('utf8').trim();
    };

    const name = readString(0, 100);
    const prefix = readString(345, 155);
    const fullName = prefix ? `${prefix}/${name}` : name;
    const sizeText = readString(124, 12).replace(/\0/g, '').trim();
    const size = sizeText ? parseInt(sizeText, 8) : 0;
    const type = header[156] === 0 ? '0' : String.fromCharCode(header[156]);
    const dataStart = offset + 512;
    const dataEnd = dataStart + (Number.isFinite(size) ? size : 0);

    if ((type === '0' || type === '\0') && fullName.toLowerCase().endsWith('.json') && size > 0) {
      const text = tar.subarray(dataStart, dataEnd).toString('utf8').trim();
      try {
        return { name: fullName, json: JSON.parse(text) };
      } catch {
        // Not the JSON entry we are looking for; keep looking.
      }
    }

    offset = dataStart + Math.ceil((Number.isFinite(size) ? size : 0) / 512) * 512;
  }
  throw new Error('No JSON file found inside the dump archive');
}

function asStringList(value) {
  if (!Array.isArray(value)) return [];
  const result = [];
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) {
      result.push(item.trim());
    } else if (item && typeof item === 'object') {
      const name = item.name ?? item.canonicalName ?? item.title;
      if (typeof name === 'string' && name.trim()) result.push(name.trim());
    }
  }
  return [...new Set(result)];
}

function cleanText(value, max = 1000) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.length > max ? `${trimmed.slice(0, max - 1).trimEnd()}…` : trimmed;
}

function normalizeStatus(value) {
  if (value === 'On Going' || value === 'Ongoing' || value === 'ongoing') return 'On Going';
  if (value === 'Completed' || value === 'completed') return 'Completed';
  if (value === 'Hiatus' || value === 'hiatus') return 'Hiatus';
  return null;
}

function normalizeOrientation(value) {
  return value === 'yaoi' || value === 'yuri' ? value : null;
}

function normalizeSeries(raw, fallback = {}) {
  const ratingAggregate = raw.ratingAggregate ?? raw.rating ?? {};
  const id = Number(raw.id ?? raw.pornhwaId ?? raw.seriesId ?? fallback.id);
  if (!Number.isFinite(id) || id <= 0) return null;

  const title = String(raw.title ?? raw.name ?? fallback.title ?? 'Untitled');
  const slug = String(raw.slug ?? raw.pornhwaSlug ?? fallback.slug ?? id);
  const chapterCount = Number(
    raw.chapterCount ?? raw.totalChaptersStored ?? fallback.chapterCount ?? 0,
  );
  const totalChapters =
    raw.totalChapters == null && fallback.totalChapters == null
      ? null
      : Number(raw.totalChapters ?? fallback.totalChapters);

  return {
    id,
    title,
    slug,
    coverImage: raw.coverImage ?? raw.coverImageUrl ?? fallback.coverImage ?? null,
    status: normalizeStatus(raw.status ?? fallback.status),
    orientation: normalizeOrientation(raw.orientation ?? fallback.orientation),
    description: cleanText(raw.description ?? fallback.description ?? ''),
    artists: asStringList(raw.artists ?? fallback.artists),
    authors: asStringList(raw.authors ?? fallback.authors),
    releaseYear: raw.releaseYear == null ? (fallback.releaseYear ?? null) : Number(raw.releaseYear),
    endYear: raw.endYear == null ? (fallback.endYear ?? null) : Number(raw.endYear),
    genreTags: asStringList(raw.genreTags ?? raw.genres ?? raw.tags ?? fallback.genreTags),
    averageRating:
      raw.averageRating != null
        ? Number(raw.averageRating)
        : ratingAggregate.averageRating != null
          ? Number(ratingAggregate.averageRating)
          : fallback.averageRating != null
            ? Number(fallback.averageRating)
            : null,
    totalRatings: Number(
      raw.totalRatings ?? ratingAggregate.totalRatings ?? fallback.totalRatings ?? 0,
    ),
    chapterCount: Number.isFinite(chapterCount) ? chapterCount : 0,
    totalChapters: totalChapters != null && Number.isFinite(totalChapters) ? totalChapters : null,
    listing: (raw.listing ?? fallback.listing) === 'reader_only' ? 'reader_only' : 'public',
    createdAt: raw.createdAt ?? fallback.createdAt ?? null,
    updatedAt: raw.updatedAt ?? fallback.updatedAt ?? null,
  };
}

function mergeCharacter(map, raw, seriesInfo) {
  if (!raw || typeof raw !== 'object') return;
  const id = Number(raw.id ?? raw.characterId);
  if (!Number.isFinite(id) || id <= 0) return;

  const seriesId =
    Number(raw.pornhwaId ?? raw.seriesId ?? raw.pornhwa?.id ?? seriesInfo?.id) || seriesInfo?.id || null;
  const seriesSlug = raw.pornhwaSlug ?? raw.seriesSlug ?? raw.pornhwa?.slug ?? seriesInfo?.slug ?? null;
  const seriesTitle = raw.pornhwaTitle ?? raw.seriesTitle ?? raw.pornhwa?.title ?? seriesInfo?.title ?? null;
  const existing = map.get(id);

  const tags = new Set([...(existing?.tags ?? []), ...asStringList(raw.tags)]);
  const roleValue = raw.role === 'Main' || raw.role === 'Supporting' ? raw.role : existing?.role ?? raw.role ?? null;
  const averageRatingRaw = raw.averageRating ?? raw.ratingAggregate?.averageRating;
  const totalRatingsRaw = raw.totalRatings ?? raw.ratingAggregate?.totalRatings;

  map.set(id, {
    id,
    name: String(raw.name ?? existing?.name ?? `Character #${id}`),
    image: raw.image ?? raw.imageUrl ?? existing?.image ?? null,
    role: roleValue,
    tags: [...tags].sort((a, b) => a.localeCompare(b)),
    seriesId: seriesId ?? existing?.seriesId ?? null,
    seriesSlug: seriesSlug ?? existing?.seriesSlug ?? null,
    seriesTitle: seriesTitle ?? existing?.seriesTitle ?? null,
    averageRating:
      averageRatingRaw != null ? Number(averageRatingRaw) : (existing?.averageRating ?? null),
    totalRatings:
      totalRatingsRaw != null ? Number(totalRatingsRaw) : (existing?.totalRatings ?? null),
  });
}

function getTagsFromDump(payload) {
  const result = { genre: new Set(), character: new Set(), chapter: new Set() };
  const add = (target, values) => {
    for (const value of asStringList(values)) result[target].add(value);
  };

  const roots = [payload, payload?.catalogIndexes, payload?.indexes, payload?.tagsDirectory, payload?.tags];
  for (const root of roots) {
    if (!root || typeof root !== 'object') continue;
    add('genre', root.genreTags ?? root.genre ?? root.genres);
    add('character', root.characterTags ?? root.character);
    add('chapter', root.chapterTags ?? root.chapter);
  }

  const tagsArray =
    (Array.isArray(payload?.tags) && payload.tags) ||
    (Array.isArray(payload?.catalogIndexes?.tags) && payload.catalogIndexes.tags) ||
    [];
  for (const tag of tagsArray) {
    if (!tag || typeof tag !== 'object') continue;
    const type = String(tag.type ?? tag.category ?? '').toLowerCase();
    const bucket = type.startsWith('genre')
      ? 'genre'
      : type.startsWith('character')
        ? 'character'
        : type.startsWith('chapter')
          ? 'chapter'
          : null;
    const name = tag.name ?? tag.label ?? tag.value;
    if (bucket && typeof name === 'string' && name.trim()) result[bucket].add(name.trim());
  }

  return result;
}

const pickArray = (obj, keys) => {
  if (!obj || typeof obj !== 'object') return [];
  for (const key of keys) {
    if (Array.isArray(obj[key])) return obj[key];
  }
  return [];
};

/** Normalises either dump schema variants or the public site's shapes. */
function buildIndex(payload, meta) {
  const dump =
    payload && typeof payload === 'object' && payload.data && typeof payload.data === 'object'
      ? payload.data
      : payload;

  const rawSeries = pickArray(dump, ['pornhwa', 'pornhwaSeries', 'series', 'toons', 'works']);
  const rawCharacters = pickArray(dump, ['characters', 'characterProfiles']);
  const rawChapters = pickArray(dump, ['chapters', 'scenes', 'chapterEntries']);
  const tagBuckets = getTagsFromDump(payload);
  const tagBucketsInner = getTagsFromDump(dump);
  for (const type of ['genre', 'character', 'chapter']) {
    for (const value of tagBucketsInner[type]) tagBuckets[type].add(value);
  }

  const seriesMap = new Map();
  for (const raw of rawSeries) {
    const normalized = normalizeSeries(raw);
    if (!normalized) continue;
    seriesMap.set(normalized.id, normalized);
    for (const tag of normalized.genreTags) tagBuckets.genre.add(tag);

    const nestedCharacters = pickArray(raw, ['characters', 'cast']);
    for (const character of nestedCharacters) {
      mergeCharacter(characterMap, character, {
        id: normalized.id,
        slug: normalized.slug,
        title: normalized.title,
      });
    }
    for (const chapter of pickArray(raw, ['chapters', 'scenes'])) {
      for (const tag of asStringList(chapter.tags)) tagBuckets.chapter.add(tag);
      for (const character of pickArray(chapter, ['characters'])) {
        mergeCharacter(characterMap, character, {
          id: normalized.id,
          slug: normalized.slug,
          title: normalized.title,
        });
      }
    }
  }

  for (const raw of rawCharacters) {
    const parentId = Number(raw?.pornhwaId ?? raw?.seriesId ?? raw?.pornhwa?.id) || null;
    const parent = parentId ? seriesMap.get(parentId) : null;
    mergeCharacter(
      characterMap,
      raw,
      parent ? { id: parent.id, slug: parent.slug, title: parent.title } : null,
    );
  }

  for (const raw of rawChapters) {
    for (const tag of asStringList(raw?.tags)) tagBuckets.chapter.add(tag);
    const parentId = Number(raw?.pornhwaId ?? raw?.seriesId) || null;
    const parent = parentId ? seriesMap.get(parentId) : null;
    for (const character of pickArray(raw, ['characters'])) {
      mergeCharacter(
        characterMap,
        character,
        parent ? { id: parent.id, slug: parent.slug, title: parent.title } : null,
      );
    }
  }

  return finalizeIndex({ seriesMap, characterMap, tagBuckets, meta });
}

// Shared across buildIndex calls so nested chapter character stubs can enrich
// the standalone character records.
const characterMap = new Map();

function finalizeIndex({ seriesMap, characterMap: chars, tagBuckets, meta }) {
  const series = [...seriesMap.values()].sort((a, b) => a.title.localeCompare(b.title));

  // Fill any missing character series metadata and collect character tags.
  for (const character of chars.values()) {
    if ((!character.seriesSlug || !character.seriesTitle) && character.seriesId) {
      const parent = seriesMap.get(character.seriesId);
      if (parent) {
        character.seriesSlug = character.seriesSlug ?? parent.slug;
        character.seriesTitle = character.seriesTitle ?? parent.title;
      }
    }
    for (const tag of character.tags) tagBuckets.character.add(tag);
  }

  const characters = [...chars.values()].sort((a, b) => a.name.localeCompare(b.name));

  const tags = {
    genre: [...tagBuckets.genre].sort((a, b) => a.localeCompare(b)),
    character: [...tagBuckets.character].sort((a, b) => a.localeCompare(b)),
    chapter: [...tagBuckets.chapter].sort((a, b) => a.localeCompare(b)),
  };

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: meta.source,
    schemaVersion: meta.schemaVersion ?? null,
    counts: {
      series: series.length,
      characters: characters.length,
      tags: tags.genre.length + tags.character.length + tags.chapter.length,
      genreTags: tags.genre.length,
      characterTags: tags.character.length,
      chapterTags: tags.chapter.length,
    },
    series,
    characters,
    tags,
  };
}

async function buildFromDump(key) {
  console.log('Fetching dump manifest…');
  const manifest = await fetchJson(`${SITE}/api/dumps/manifest`);
  if (!manifest) throw new Error('Could not load the dump manifest');

  const file = (manifest.files ?? []).find((entry) => entry.format === 'json');
  if (!file?.downloadUrl) throw new Error('No JSON export found in dump manifest');

  console.log(`Downloading ${file.downloadUrl} (${file.filename ?? 'latest'})…`);
  const download = await fetchBuffer(`${SITE}${file.downloadUrl}`, {
    Accept: 'application/gzip, application/octet-stream',
    'X-API-Key': key,
  });
  if (download.notFound) throw new Error('Latest JSON dump was not found');

  if (file.sha256) {
    const actual = createHash('sha256').update(download.buffer).digest('hex');
    if (actual.toLowerCase() !== String(file.sha256).toLowerCase()) {
      throw new Error(`Dump checksum mismatch (expected ${file.sha256}, got ${actual})`);
    }
    console.log('  checksum verified');
  }

  const gz = gunzipSync(download.buffer);
  const { name, json } = extractJsonFromTar(gz);
  console.log(`  extracted ${name} (${(gz.length / 1024 / 1024).toFixed(1)} MB uncompressed)`);

  characterMap.clear();
  return buildIndex(json, {
    source: SITE,
    schemaVersion: manifest.schemaVersion ?? json?.schemaVersion ?? null,
  });
}

async function buildFromSite() {
  const manifest = await fetchJson(`${SITE}/api/dumps/manifest`).catch(() => null);
  console.log('Building from public site catalogue endpoints…');

  let page = 1;
  let totalPages = 1;
  const list = [];
  do {
    const response = await fetchJson(`${SITE}/api/pornhwa?limit=100&page=${page}`);
    const items = Array.isArray(response?.data) ? response.data : [];
    list.push(...items);
    totalPages = Number(response?.pagination?.totalPages ?? 1);
    console.log(`  catalogue page ${page}/${totalPages} (${list.length} series)`);
    page += 1;
  } while (page <= totalPages && list.length < 10000);

  const limited = LIMIT ? list.slice(0, LIMIT) : list;
  console.log(`Fetching details for ${limited.length} series…`);

  const tagBuckets = { genre: new Set(), character: new Set(), chapter: new Set() };
  const [genreTags, characterTags] = await Promise.all([
    fetchJson(`${SITE}/api/tags?type=genre`).catch(() => null),
    fetchJson(`${SITE}/api/tags?type=character`).catch(() => null),
  ]);
  for (const tag of asStringList(genreTags?.data)) tagBuckets.genre.add(tag);
  for (const tag of asStringList(characterTags?.data)) tagBuckets.character.add(tag);

  const seriesMap = new Map();
  const chars = new Map();
  characterMap.clear();

  const details = await mapLimit(limited, CONCURRENCY, async (item) => {
    try {
      const response = await fetchJson(`${SITE}/api/pornhwa/${item.id}`);
      return response?.data ?? null;
    } catch {
      return null;
    }
  });

  for (let index = 0; index < limited.length; index += 1) {
    const fallback = limited[index];
    const detail = details[index];
    const raw = detail ?? fallback;
    const normalized = normalizeSeries(raw, normalizeSeries(fallback) ?? {});
    if (!normalized) continue;
    seriesMap.set(normalized.id, normalized);
    for (const tag of normalized.genreTags) tagBuckets.genre.add(tag);

    const seriesInfo = { id: normalized.id, slug: normalized.slug, title: normalized.title };
    const sourceCharacters = Array.isArray(detail?.characters)
      ? detail.characters
      : Array.isArray(fallback?.characters)
        ? fallback.characters
        : [];
    for (const character of sourceCharacters) {
      mergeCharacter(chars, character, seriesInfo);
      for (const tag of asStringList(character.tags)) tagBuckets.character.add(tag);
    }
    if (Array.isArray(detail?.chapters)) {
      for (const chapter of detail.chapters) {
        for (const tag of asStringList(chapter.tags)) tagBuckets.chapter.add(tag);
      }
    }
  }

  return finalizeIndex({
    seriesMap,
    characterMap: chars,
    tagBuckets,
    meta: {
      source: SITE,
      schemaVersion: manifest?.schemaVersion ?? null,
    },
  });
}

async function main() {
  const started = Date.now();
  console.log(`Catalogue index → ${OUT}`);

  let index;
  if (FROM_SITE) {
    index = await buildFromSite();
  } else {
    if (!API_KEY) {
      throw new Error(
        'No API key found. Set PORNWHADB_API_KEY (or pass --key <key>) to download /api/dumps/latest/json, or pass --from-site to build from public catalogue pages.',
      );
    }
    index = await buildFromDump(API_KEY);
  }

  if (index.counts.series === 0) {
    throw new Error('The generated index contains no series; aborting before overwriting the bundle.');
  }

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(index), 'utf8');

  const seconds = ((Date.now() - started) / 1000).toFixed(0);
  const size = (JSON.stringify(index).length / 1024 / 1024).toFixed(2);
  console.log(
    `  wrote ${index.counts.series} series, ${index.counts.characters} characters, ${index.counts.tags} tags (${size} MB) in ${seconds}s`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
