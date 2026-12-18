import { READER_BASE_URL, READER_FETCH_BASE_URL } from '@manhwa/shared/constants/config';
import { logger } from '@manhwa/shared/lib/logger';

import { SITE_USER_AGENT } from '../scrape/client';
import { throttleRequest } from '../throttle';

/** Hard ceiling for one reader page fetch, including reading the body. */
export const READER_FETCH_TIMEOUT_MS = 20_000;

export interface ReaderChapterPage {
  ordinal: number;
  url: string;
  width: number;
  height: number;
  placeholder?: string;
  kind?: string;
  lead?: {
    url: string;
    width: number;
    height: number;
  };
}

export interface ReaderChapterRef {
  id: string;
  title: string;
  number: number;
  edition?: string;
}

export interface ReaderSeriesRef {
  pornhwaId: number;
  slug: string;
  publicId: number;
  urlSlug: string;
  title: string;
  cover: string;
}

export interface ReaderChapterDetail {
  id: string;
  title: string;
  number: number;
  edition?: string;
  series: ReaderSeriesRef;
  pages: ReaderChapterPage[];
  next?: ReaderChapterRef | null;
  previous?: ReaderChapterRef | null;
  availableNext?: ReaderChapterRef[];
  availablePrevious?: ReaderChapterRef[];
}

export class ReaderError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly slug?: string,
    public readonly chapter?: number | string,
  ) {
    super(message);
    this.name = 'ReaderError';
  }
}

/**
 * The reader site answered, but its page no longer has the shape the parser
 * expects (usually after the site redeploys). Retrying will not help.
 */
export class ReaderFormatError extends ReaderError {
  constructor(message: string) {
    super(message);
    this.name = 'ReaderFormatError';
  }
}

export function isReaderFormatError(error: unknown): error is ReaderFormatError {
  return error instanceof ReaderFormatError || (error instanceof Error && error.name === 'ReaderFormatError');
}

/**
 * Builds the canonical web reader URL for a series chapter.
 */
export function buildReaderChapterUrl(slug: string, chapter: number | string): string {
  const cleanSlug = slug.trim().toLowerCase();
  return `${READER_BASE_URL}/series/${encodeURIComponent(cleanSlug)}/chapter-${chapter}`;
}

function buildReaderChapterFetchUrl(slug: string, chapter: number | string): string {
  const cleanSlug = slug.trim().toLowerCase();
  return `${READER_FETCH_BASE_URL}/series/${encodeURIComponent(cleanSlug)}/chapter-${chapter}`;
}

/**
 * Normalizes next/previous chapter fields, which may be an array of editions
 * or a single object or null/undefined.
 */
function normalizeChapterRef(
  value: unknown,
): { primary: ReaderChapterRef | null; all: ReaderChapterRef[] } {
  if (!value) return { primary: null, all: [] };
  const items = Array.isArray(value) ? value : [value];
  const list: ReaderChapterRef[] = [];
  for (const item of items) {
    if (item && typeof item === 'object' && 'number' in item) {
      list.push({
        id: String((item as { id?: unknown }).id ?? ''),
        title: String((item as { title?: unknown }).title ?? `Chapter ${(item as { number: unknown }).number}`),
        number: Number((item as { number: unknown }).number),
        edition: (item as { edition?: unknown }).edition ? String((item as { edition?: unknown }).edition) : undefined,
      });
    }
  }
  // Prefer standard edition if available, else first
  const primary = list.find((it) => it.edition === 'standard') ?? list[0] ?? null;
  return { primary, all: list };
}

const PAGES_KEY = '"pages":[';

/** Returns the `{...}` object that encloses `index`, or null. */
function enclosingObject(text: string, index: number): string | null {
  let depth = 0;
  let startIdx = -1;
  for (let i = index; i >= 0; i--) {
    if (text[i] === '}') {
      depth++;
    } else if (text[i] === '{') {
      if (depth === 0) {
        startIdx = i;
        break;
      }
      depth--;
    }
  }
  if (startIdx === -1) return null;

  let d = 0;
  let inStr = false;
  let esc = false;
  for (let i = startIdx; i < text.length; i++) {
    const c = text[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (c === '\\') {
      esc = true;
      continue;
    }
    if (c === '"') {
      inStr = !inStr;
      continue;
    }
    if (!inStr) {
      if (c === '{') {
        d++;
      } else if (c === '}') {
        d--;
        if (d === 0) return text.slice(startIdx, i + 1);
      }
    }
  }
  return null;
}

function looksLikeChapter(value: Record<string, unknown>): boolean {
  const pages = value.pages;
  if (!Array.isArray(pages) || pages.length === 0) return false;
  return pages.some(
    (page) =>
      page !== null &&
      typeof page === 'object' &&
      typeof (page as { url?: unknown }).url === 'string' &&
      (page as { url: string }).url.length > 0,
  );
}

/**
 * Finds the chapter object in the decoded page payload. Other objects can
 * also carry a "pages" array (pagination, navigation), so every occurrence
 * is tried until one holds real page images.
 */
function findChapterObject(text: string): Record<string, unknown> {
  let index = text.indexOf(PAGES_KEY);
  if (index === -1) {
    throw new ReaderFormatError('Chapter pages payload not found in page content');
  }
  let sawPagesKey = false;
  while (index !== -1) {
    sawPagesKey = true;
    const candidate = enclosingObject(text, index);
    if (candidate) {
      try {
        const parsed = JSON.parse(candidate) as Record<string, unknown>;
        if (looksLikeChapter(parsed)) return parsed;
      } catch {
        // Not valid JSON on its own; try the next occurrence.
      }
    }
    index = text.indexOf(PAGES_KEY, index + PAGES_KEY.length);
  }
  throw new ReaderFormatError(
    sawPagesKey ? 'No pages found for this chapter' : 'Chapter pages payload not found',
  );
}

/**
 * Parses chapter page HTML (SSR/RSC payload) from pornhwareader.com
 * to extract chapter metadata and full-resolution page images.
 */
export function parseReaderHtml(html: string): ReaderChapterDetail {
  if (!html || typeof html !== 'string') {
    throw new ReaderError('Empty or invalid reader HTML received');
  }

  // Next.js RSC Flight chunks are pushed via self.__next_f.push([1, "..."])
  const flightRegex = /self\.__next_f\.push\(\[\s*1\s*,\s*("(?:\\[\s\S]|[^"\\])*")\s*\]\)/g;
  let match: RegExpExecArray | null;
  let combined = '';

  while ((match = flightRegex.exec(html)) !== null) {
    const rawChunk = match[1];
    if (!rawChunk) continue;
    try {
      combined += JSON.parse(rawChunk);
    } catch {
      // ignore chunk decode errors
    }
  }

  const searchTarget = combined.length > 0 ? combined : html;
  const parsed = findChapterObject(searchTarget);
  const rawPages = parsed.pages as unknown[];

  const pages: ReaderChapterPage[] = rawPages.map((p, idx) => {
    const item = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    const lead = item.lead && typeof item.lead === 'object' ? (item.lead as Record<string, unknown>) : undefined;
    return {
      ordinal: typeof item.ordinal === 'number' ? item.ordinal : idx + 1,
      url: String(item.url ?? ''),
      width: Number(item.width ?? 720),
      height: Number(item.height ?? 1200),
      placeholder: item.placeholder ? String(item.placeholder) : undefined,
      kind: item.kind ? String(item.kind) : undefined,
      lead: lead
        ? {
            url: String(lead.url ?? ''),
            width: Number(lead.width ?? 720),
            height: Number(lead.height ?? 1800),
          }
        : undefined,
    };
  }).filter((page) => page.url.length > 0);

  const rawSeries = (parsed.series && typeof parsed.series === 'object'
    ? parsed.series
    : {}) as Record<string, unknown>;

  const series: ReaderSeriesRef = {
    pornhwaId: Number(rawSeries.pornhwaId ?? 0),
    slug: String(rawSeries.slug ?? ''),
    publicId: Number(rawSeries.publicId ?? 0),
    urlSlug: String(rawSeries.urlSlug ?? ''),
    title: String(rawSeries.title ?? ''),
    cover: String(rawSeries.cover ?? ''),
  };

  const nextNav = normalizeChapterRef(parsed.next);
  const prevNav = normalizeChapterRef(parsed.previous);

  return {
    id: String(parsed.id ?? ''),
    title: String(parsed.title ?? `Chapter ${parsed.number ?? ''}`),
    number: Number(parsed.number ?? 0),
    edition: parsed.edition ? String(parsed.edition) : undefined,
    series,
    pages,
    next: nextNav.primary,
    previous: prevNav.primary,
    availableNext: nextNav.all,
    availablePrevious: prevNav.all,
  };
}

interface TimedSignal {
  signal: AbortSignal;
  didTimeOut: () => boolean;
  cleanup: () => void;
}

/**
 * Combines the caller's abort signal with a fixed timeout. React Query aborts
 * on unmount; a stalled connection would otherwise hang the reader forever.
 */
function withTimeout(signal: AbortSignal | undefined, timeoutMs: number): TimedSignal {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', forwardAbort, { once: true });
  }

  return {
    signal: controller.signal,
    didTimeOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', forwardAbort);
    },
  };
}

/**
 * Fetches and parses a chapter directly from the reader site.
 */
export async function fetchReaderChapter(
  slug: string,
  chapter: number | string,
  signal?: AbortSignal,
): Promise<ReaderChapterDetail> {
  const url = buildReaderChapterFetchUrl(slug, chapter);
  const timed = withTimeout(signal, READER_FETCH_TIMEOUT_MS);

  try {
    // The reader site is scraped, so keep it on the same rate limiter as the API.
    await throttleRequest('GET');

    let res: Response;
    try {
      res = await fetch(url, {
        signal: timed.signal,
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          Referer: `${READER_BASE_URL}/`,
          'User-Agent': SITE_USER_AGENT,
        },
        redirect: 'follow',
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err;
      throw new ReaderError(
        `Network request failed: ${err instanceof Error ? err.message : String(err)}`,
        undefined,
        slug,
        chapter,
      );
    }

    if (res.status === 404) {
      throw new ReaderError('Chapter not found on the reader site', 404, slug, chapter);
    }

    if (!res.ok) {
      throw new ReaderError(
        `Reader returned status ${res.status}`,
        res.status,
        slug,
        chapter,
      );
    }

    const html = await res.text();
    try {
      return parseReaderHtml(html);
    } catch (error) {
      if (isReaderFormatError(error)) {
        logger.error('Reader page no longer matches the parser', {
          slug,
          chapter,
          message: error.message,
        });
      }
      throw error;
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      if (timed.didTimeOut()) {
        throw new ReaderError(
          'The reader took too long to respond. Check your connection and try again.',
          undefined,
          slug,
          chapter,
        );
      }
      // Caller aborted (screen unmounted / request superseded): let it through.
      throw err;
    }
    throw err;
  } finally {
    timed.cleanup();
  }
}
