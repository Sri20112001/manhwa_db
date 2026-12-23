import JSZip from 'jszip';

import { bookmarkKey } from '@manhwa/logic/bookmarks/selectors';
import { localHistorySlug } from '@manhwa/logic/localLibrary/series';
import type { LocalEntry } from '@manhwa/logic/localLibrary/store';
import { upsertHistory, type ReadingHistoryEntry } from '@manhwa/logic/reading/history';
import type { ChapterBookmark } from '@manhwa/shared/types/models';

export interface KotatsuTagBackup {
  id: number;
  title: string;
  key: string;
  source: string;
  pinned?: boolean;
}

export interface KotatsuMangaBackup {
  id: number;
  title: string;
  alt_title?: string | null;
  url: string;
  public_url: string;
  rating?: number;
  nsfw?: boolean;
  content_rating?: string | null;
  cover_url: string;
  large_cover_url?: string | null;
  state?: string | null;
  author?: string | null;
  source: string;
  tags?: KotatsuTagBackup[];
}

export interface KotatsuHistoryBackup {
  manga_id: number;
  created_at: number;
  updated_at: number;
  chapter_id: number;
  page: number;
  scroll: number;
  percent?: number;
  chapters?: number;
  manga: KotatsuMangaBackup;
}

export interface KotatsuBookmarkEntry {
  manga_id: number;
  page_id: number;
  chapter_id: number;
  page: number;
  scroll: number;
  image_url: string;
  created_at: number;
  percent: number;
}

export interface KotatsuBookmarkBackup {
  manga: KotatsuMangaBackup;
  tags?: KotatsuTagBackup[];
  bookmarks: KotatsuBookmarkEntry[];
}

export interface KotatsuCategoryBackup {
  category_id: number;
  created_at: number;
  sort_key: number;
  title: string;
  order?: string;
  track?: boolean;
  show_in_lib?: boolean;
}

export interface KotatsuFavouriteBackup {
  manga_id: number;
  category_id: number;
  sort_key?: number;
  pinned?: boolean;
  created_at: number;
  manga: KotatsuMangaBackup;
}

export interface KotatsuExportSource {
  readingHistory: ReadingHistoryEntry[];
  bookmarks: ChapterBookmark[];
  localItems: Record<string, LocalEntry>;
}

/** Deterministic positive 53-bit integer hash for Kotatsu numeric IDs. */
function hashId(input: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

function slugifyTitle(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'series';
}

function extractSlugFromManga(manga: KotatsuMangaBackup): string {
  const candidates = [manga.url, manga.public_url];
  for (const raw of candidates) {
    if (!raw) continue;
    const match = raw.match(/\/series\/([^/?#]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return slugifyTitle(manga.title);
}

function buildMangaBackup(params: {
  id: number;
  slug: string;
  title: string;
  coverImage: string | null;
  source?: string;
  tags?: string[];
}): KotatsuMangaBackup {
  const source = params.source ?? (params.slug.startsWith('local::') ? 'LOCAL' : 'INKSHELF');
  const url = `/series/${encodeURIComponent(params.slug)}`;
  const publicUrl = `https://pornhwadb.com${url}`;
  return {
    id: params.id,
    title: params.title,
    alt_title: null,
    url,
    public_url: publicUrl,
    rating: -1,
    nsfw: false,
    content_rating: null,
    cover_url: params.coverImage ?? '',
    large_cover_url: params.coverImage,
    state: null,
    author: null,
    source,
    tags: (params.tags ?? []).map((t) => ({
      id: hashId(`tag:${t}`),
      title: t,
      key: slugifyTitle(t),
      source,
      pinned: false,
    })),
  };
}

/**
 * Builds a genuine Kotatsu-compatible `.bk.zip` archive from InkShelf state.
 * Can be imported directly into Kotatsu / Kotatsu-Redo.
 */
export async function buildKotatsuBackupZipBytes(
  source: KotatsuExportSource,
): Promise<Uint8Array> {
  const zip = new JSZip();
  const now = Date.now();

  zip.file(
    'index',
    JSON.stringify([
      {
        app_id: 'com.inkshelf.app',
        app_version: 1,
        created_at: now,
      },
    ]),
  );

  // Deduplicate history by series (latest per series, matching Kotatsu's 1-row-per-manga history table)
  const latestBySlug = new Map<string, ReadingHistoryEntry>();
  for (const h of source.readingHistory) {
    const existing = latestBySlug.get(h.slug);
    if (!existing || h.readAt > existing.readAt) {
      latestBySlug.set(h.slug, h);
    }
  }

  const historyList: KotatsuHistoryBackup[] = Array.from(latestBySlug.values()).map((h) => {
    const mangaId = h.pornhwaId > 0 ? h.pornhwaId : hashId(`manga:${h.slug}`);
    const manga = buildMangaBackup({
      id: mangaId,
      slug: h.slug,
      title: h.seriesTitle,
      coverImage: h.coverImage,
    });
    const chapterId = hashId(`ch:${h.slug}:${h.chapter}`);
    const totalPages = Math.max(1, h.pageCount);
    const percent = h.finished ? 1 : Math.min(1, Math.max(0, (h.page + 1) / totalPages));
    return {
      manga_id: mangaId,
      created_at: h.readAt,
      updated_at: h.readAt,
      chapter_id: chapterId,
      page: h.page,
      scroll: 0,
      percent,
      chapters: Math.max(1, Math.round(h.chapter)),
      manga,
    };
  });
  zip.file('history', JSON.stringify(historyList));

  // Group bookmarks by series
  const bookmarksBySlug = new Map<string, ChapterBookmark[]>();
  for (const b of source.bookmarks) {
    const list = bookmarksBySlug.get(b.slug);
    if (list) list.push(b);
    else bookmarksBySlug.set(b.slug, [b]);
  }

  const bookmarkList: KotatsuBookmarkBackup[] = Array.from(bookmarksBySlug.values()).map(
    (items) => {
      const first = items[0]!;
      const mangaId = first.pornhwaId > 0 ? first.pornhwaId : hashId(`manga:${first.slug}`);
      const manga = buildMangaBackup({
        id: mangaId,
        slug: first.slug,
        title: first.seriesTitle,
        coverImage: first.coverImage,
        tags: first.tags,
      });
      return {
        manga,
        tags: manga.tags ?? [],
        bookmarks: items.map((b) => ({
          manga_id: mangaId,
          page_id: hashId(`page:${b.slug}:${b.chapterStart}:${b.page ?? 0}`),
          chapter_id: hashId(`ch:${b.slug}:${b.chapterStart}`),
          page: b.page ?? 0,
          scroll: 0,
          image_url: b.coverImage ?? '',
          created_at: b.bookmarkedAt,
          percent: b.chapterStart,
        })),
      };
    },
  );
  zip.file('bookmarks', JSON.stringify(bookmarkList));

  const categories: KotatsuCategoryBackup[] = [
    {
      category_id: 1,
      created_at: now,
      sort_key: 0,
      title: 'InkShelf',
      order: 'NEWEST',
      track: true,
      show_in_lib: true,
    },
  ];
  zip.file('categories', JSON.stringify(categories));

  const favourites: KotatsuFavouriteBackup[] = Array.from(latestBySlug.values()).map((h, idx) => {
    const mangaId = h.pornhwaId > 0 ? h.pornhwaId : hashId(`manga:${h.slug}`);
    return {
      manga_id: mangaId,
      category_id: 1,
      sort_key: idx,
      pinned: false,
      created_at: h.readAt,
      manga: buildMangaBackup({
        id: mangaId,
        slug: h.slug,
        title: h.seriesTitle,
        coverImage: h.coverImage,
      }),
    };
  });
  zip.file('favourites', JSON.stringify(favourites));

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

function findSectionEntry(zip: JSZip, sectionName: string): JSZip.JSZipObject | null {
  for (const [name, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    const base = name.replace(/\\/g, '/').split('/').pop()?.replace(/\.json$/i, '').toLowerCase();
    if (base === sectionName) return entry;
  }
  return null;
}

async function readJsonSection<T>(zip: JSZip, sectionName: string): Promise<T | null> {
  const entry = findSectionEntry(zip, sectionName);
  if (!entry) return null;
  const text = await entry.async('string');
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export interface KotatsuParsedPayload {
  history: ReadingHistoryEntry[];
  bookmarks: ChapterBookmark[];
  favouritesCount: number;
}

/**
 * Parses a Kotatsu `.bk.zip` / `.zip` backup archive into InkShelf history and bookmarks.
 */
export async function parseKotatsuBackupZip(
  zipBytes: ArrayBuffer | Uint8Array,
  localItems: Record<string, LocalEntry>,
): Promise<KotatsuParsedPayload> {
  const zip = await JSZip.loadAsync(zipBytes, { createFolders: false });
  const indexSection = await readJsonSection<unknown>(zip, 'index');
  const historySection = await readJsonSection<KotatsuHistoryBackup[]>(zip, 'history');
  const bookmarksSection = await readJsonSection<KotatsuBookmarkBackup[]>(zip, 'bookmarks');
  const favouritesSection = await readJsonSection<KotatsuFavouriteBackup[]>(zip, 'favourites');

  if (!indexSection && !historySection && !bookmarksSection && !favouritesSection) {
    throw new Error('Not a valid Kotatsu backup archive.');
  }

  const localByTitle = new Map<string, LocalEntry>();
  for (const entry of Object.values(localItems)) {
    const key = entry.title.trim().toLowerCase();
    if (!localByTitle.has(key)) localByTitle.set(key, entry);
  }

  const history: ReadingHistoryEntry[] = [];
  if (Array.isArray(historySection)) {
    for (const item of historySection) {
      if (!item?.manga?.title) continue;
      const isLocal = item.manga.source === 'LOCAL';
      const localMatch = isLocal ? localByTitle.get(item.manga.title.trim().toLowerCase()) : undefined;
      const slug = localMatch ? localHistorySlug(localMatch.id) : extractSlugFromManga(item.manga);
      const chapter =
        item.chapters && item.chapters > 0
          ? item.chapters
          : Math.max(1, Math.round((item.percent ?? 0) * 10) || 1);
      const pornhwaId = item.manga_id > 0 && item.manga_id <= Number.MAX_SAFE_INTEGER ? item.manga_id : 0;

      history.push({
        slug,
        chapter,
        chapterTitle: `Ch. ${chapter}`,
        seriesTitle: item.manga.title,
        coverImage: item.manga.large_cover_url || item.manga.cover_url || null,
        pornhwaId,
        page: Math.max(0, item.page ?? 0),
        pageCount: Math.max(1, (item.page ?? 0) + 1),
        finished: (item.percent ?? 0) >= 0.98,
        nextChapter: null,
        readAt: item.updated_at || item.created_at || Date.now(),
      });
    }
  }

  const bookmarks: ChapterBookmark[] = [];
  if (Array.isArray(bookmarksSection)) {
    for (const group of bookmarksSection) {
      if (!group?.manga?.title || !Array.isArray(group.bookmarks)) continue;
      const slug = extractSlugFromManga(group.manga);
      const pornhwaId =
        group.manga.id > 0 && group.manga.id <= Number.MAX_SAFE_INTEGER
          ? group.manga.id
          : hashId(`manga:${slug}`);
      const tags = (group.tags ?? group.manga.tags ?? []).map((t) => t.title).filter(Boolean);

      for (const bm of group.bookmarks) {
        const chapterStart =
          bm.percent >= 1 && Number.isInteger(bm.percent)
            ? bm.percent
            : Math.max(1, Math.round(bm.percent) || 1);
        bookmarks.push({
          id: bookmarkKey(pornhwaId, chapterStart),
          accountId: null,
          pornhwaId,
          slug,
          seriesTitle: group.manga.title,
          coverImage: bm.image_url || group.manga.cover_url || null,
          chapterStart,
          chapterEnd: null,
          chapterTitle: `Chapter ${chapterStart}`,
          description: null,
          tags,
          page: Math.max(0, bm.page ?? 0),
          bookmarkedAt: bm.created_at || Date.now(),
        });
      }
    }
  }

  return {
    history,
    bookmarks,
    favouritesCount: Array.isArray(favouritesSection) ? favouritesSection.length : 0,
  };
}

export function mergeKotatsuBackupIntoState(
  parsed: KotatsuParsedPayload,
  current: {
    uid: string | null;
    bookmarks: ChapterBookmark[];
    readingHistory: ReadingHistoryEntry[];
  },
): {
  bookmarks: ChapterBookmark[];
  readingHistory: ReadingHistoryEntry[];
  bookmarksAdded: number;
  historyMerged: number;
} {
  let bookmarksAdded = 0;
  const existingKeys = new Set(
    current.bookmarks.map((b) => `${b.accountId ?? 'local'}:${b.id}`),
  );
  const mergedBookmarks = [...current.bookmarks];
  for (const bm of parsed.bookmarks) {
    const scoped: ChapterBookmark = { ...bm, accountId: current.uid };
    const k = `${scoped.accountId ?? 'local'}:${scoped.id}`;
    if (!existingKeys.has(k)) {
      existingKeys.add(k);
      mergedBookmarks.push(scoped);
      bookmarksAdded += 1;
    }
  }
  mergedBookmarks.sort((a, b) => b.bookmarkedAt - a.bookmarkedAt);

  let historyMerged = 0;
  let mergedHistory = [...current.readingHistory];
  for (const h of parsed.history) {
    const existing = mergedHistory.find((e) => e.slug === h.slug && e.chapter === h.chapter);
    if (!existing || h.readAt > existing.readAt) {
      mergedHistory = upsertHistory(mergedHistory, h);
      historyMerged += 1;
    }
  }

  return {
    bookmarks: mergedBookmarks,
    readingHistory: mergedHistory,
    bookmarksAdded,
    historyMerged,
  };
}
