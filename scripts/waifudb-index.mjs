#!/usr/bin/env node
/**
 * Builds the WaifuDB catalogue index used by the app.
 *
 * waifudb.org is our own site and has no public JSON API, so this script walks
 * its sitemap, toon pages and waifu pages once and writes a compact JSON index
 * that ships with the app. Re-run it whenever the site changes:
 *
 *   npm run index:waifudb
 *   npm run index:waifudb -- --toons 5 --waifus 40   (quick sample)
 *
 * Output: packages/logic/src/data/waifudb.json
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const SITE = 'https://waifudb.org';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const CONCURRENCY = Number(process.env.WAIFUDB_CONCURRENCY ?? 6);
const TIMEOUT_MS = 30000;

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  const value = process.argv[index + 1];
  return value && !value.startsWith('--') ? value : fallback;
}

const OUT = resolve(ROOT, arg('out', 'packages/logic/src/data/waifudb.json'));
const LIMIT_TOONS = Number(arg('toons', '0')) || 0;
const LIMIT_WAIFUS = Number(arg('waifus', '0')) || 0;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function fetchHtml(url, attempt = 0) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    // Asset paths sit inside srcSet attributes, and apostrophes arrive as
    // `&#x27;` there. Decode them or the path is cut at the `&`.
    return (await res.text()).replace(/&#x27;|&#39;|&apos;/g, "'");
  } catch (error) {
    if (attempt >= 2) throw error;
    await sleep(400 * (attempt + 1));
    return fetchHtml(url, attempt + 1);
  }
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
      if (done % 100 === 0) console.log(`  ${done}/${items.length}`);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

function decodeAsset(encoded) {
  // The site double-encodes the asset path inside next/image URLs.
  return decodeURIComponent(decodeURIComponent(encoded));
}

function clean(value) {
  return value
    ? value
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    : '';
}

/** Asset paths found between two headings, deduplicated and in page order. */
function assetsBetween(html, startRe, endRe) {
  const start = html.search(startRe);
  if (start < 0) return [];
  const end = endRe ? html.search(endRe) : -1;
  const slice = html.slice(start, end > start ? end : undefined);
  const seen = new Set();
  for (const match of slice.matchAll(/%2Fapi%2Fasset%2Fwaifus%2F([^"&\\]+)/g)) {
    const path = decodeAsset(match[1]);
    if (!path.toLowerCase().endsWith('.webp')) continue;
    seen.add(path);
  }
  return [...seen];
}

function parseToon(html) {
  const title = clean((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]);
  const pornhwa = html.match(/https:\/\/pornhwadb\.com\/pornhwa\/(\d+)\/([a-z0-9-]+)/i);

  const characters = [];
  const seen = new Set();
  for (const anchor of html.matchAll(/<a[^>]+href="\/waifu\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const id = Number(anchor[1]);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const inner = anchor[2];
    const name = clean((inner.match(/<h3[^>]*title="([^"]*)"/) || [])[1]);
    const description = clean((inner.match(/<p[^>]*title="([^"]*)"/) || [])[1]);
    const count = Number((inner.match(/title="(\d+) images? on file"/) || [])[1] ?? 0);
    characters.push({ id, name: name || `Character #${id}`, description, count });
  }

  return {
    title,
    pornhwaId: pornhwa ? Number(pornhwa[1]) : null,
    pornhwaSlug: pornhwa ? pornhwa[2] : null,
    characters,
  };
}

function parseWaifu(html) {
  const name = clean((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]);
  const toon = html.match(/href="\/toons\/([a-z0-9-]+)"/);
  const description = clean(
    (html.match(/<p[^>]*class="[^"]*(?:text-zinc|muted)[^"]*"[^>]*>([\s\S]*?)<\/p>/) || [])[1],
  );
  const images = assetsBetween(
    html,
    /<h2[^>]*>\s*Gallery/i,
    /<h2[^>]*>\s*(?:Scenes|More from this toon)/i,
  );

  return {
    name,
    description: description.length > 2 ? description.slice(0, 400) : '',
    toonSlug: toon ? toon[1] : null,
    toonTitle: clean((html.match(/href="\/toons\/[^"]*"[^>]*>([\s\S]*?)<\/a>/) || [])[1]),
    images,
  };
}

async function main() {
  const started = Date.now();
  console.log(`WaifuDB index → ${OUT}`);

  const sitemap = await fetchHtml(`${SITE}/sitemap.xml`);
  if (!sitemap) throw new Error('Could not load the sitemap');

  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  let toonSlugs = urls.map((url) => url.match(/\/toons\/([a-z0-9-]+)\/?$/)?.[1]).filter(Boolean);
  let waifuIds = urls
    .map((url) => url.match(/\/waifu\/(\d+)\/?$/)?.[1])
    .filter(Boolean)
    .map(Number);

  if (LIMIT_TOONS) toonSlugs = toonSlugs.slice(0, LIMIT_TOONS);
  if (LIMIT_WAIFUS) waifuIds = waifuIds.slice(0, LIMIT_WAIFUS);

  console.log(`  ${toonSlugs.length} toon pages, ${waifuIds.length} waifu pages`);

  const toons = new Map();
  await mapLimit(toonSlugs, CONCURRENCY, async (slug) => {
    const html = await fetchHtml(`${SITE}/toons/${slug}`);
    if (!html) return;
    const parsed = parseToon(html);
    if (!parsed.title) return;
    toons.set(slug, {
      slug,
      title: parsed.title,
      pornhwaId: parsed.pornhwaId,
      pornhwaSlug: parsed.pornhwaSlug,
      characters: parsed.characters.map((character) => ({
        id: character.id,
        name: character.name,
        description: character.description,
        images: [],
        expectedImages: character.count,
      })),
    });
  });

  console.log(`  parsed ${toons.size} toons`);

  const waifus = new Map();
  await mapLimit(waifuIds, CONCURRENCY, async (id) => {
    const html = await fetchHtml(`${SITE}/waifu/${id}`);
    if (!html) return;
    const parsed = parseWaifu(html);
    waifus.set(id, parsed);
  });

  console.log(`  parsed ${waifus.size} waifu pages`);

  let attached = 0;
  let imageTotal = 0;
  for (const [id, waifu] of waifus) {
    if (!waifu.toonSlug) continue;
    let toon = toons.get(waifu.toonSlug);
    if (!toon) {
      // The sitemap can lag behind the site; add a placeholder toon so the art
      // is still reachable.
      toon = {
        slug: waifu.toonSlug,
        title: waifu.toonTitle || waifu.toonSlug,
        pornhwaId: null,
        pornhwaSlug: null,
        characters: [],
      };
      toons.set(waifu.toonSlug, toon);
    }
    let character = toon.characters.find((item) => item.id === id);
    if (!character) {
      character = {
        id,
        name: waifu.name || `Character #${id}`,
        description: waifu.description,
        images: [],
        expectedImages: 0,
      };
      toon.characters.push(character);
    }
    character.name = character.name || waifu.name;
    character.description = character.description || waifu.description;
    character.images = waifu.images;
    imageTotal += waifu.images.length;
    attached += 1;
  }

  const sorted = [...toons.values()]
    .map((toon) => ({
      ...toon,
      characters: toon.characters.filter(
        (character) => character.images.length > 0 || character.expectedImages > 0,
      ),
    }))
    .filter((toon) => toon.characters.length > 0)
    .sort((a, b) => a.title.localeCompare(b.title));

  const index = {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: SITE,
    toonCount: sorted.length,
    characterCount: sorted.reduce((sum, toon) => sum + toon.characters.length, 0),
    imageCount: imageTotal,
    toons: sorted,
  };

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(index), 'utf8');

  const seconds = ((Date.now() - started) / 1000).toFixed(0);
  console.log(
    `  wrote ${index.toonCount} toons, ${index.characterCount} characters, ${index.imageCount} images (${attached} waifu pages) in ${seconds}s`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
