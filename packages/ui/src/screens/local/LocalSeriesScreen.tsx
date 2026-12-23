import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';

import {
  deleteLocalEntry,
  ensureLocalEntryPagesExtracted,
} from '@manhwa/logic/localLibrary/importer';
import { chapterCoverKey, pickAndSaveChapterCover } from '@manhwa/logic/localLibrary/customCover';
import {
  compareLocalChapters,
  localIdFromHistorySlug,
  localSeriesKey,
} from '@manhwa/logic/localLibrary/series';
import {
  clampLocalPagesColumns,
  LOCAL_PAGES_COLUMNS_DEFAULT,
  LOCAL_PAGES_COLUMNS_MAX,
  LOCAL_PAGES_COLUMNS_MIN,
  useLocalLibraryStore,
  type LocalEntry,
  type LocalPage,
} from '@manhwa/logic/localLibrary/store';
import { useRootStore } from '@manhwa/logic/store';
import { confirmAction } from '@manhwa/shared/lib/confirm';
import { formatBytes } from '@manhwa/shared/lib/format';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Input } from '@manhwa/ui/components/primitives/Input';
import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  BookOpen,
  Download,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  Minus,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  Trash2,
} from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

import { SeriesMapperModal } from './SeriesMapperModal';

const CHAPTER_BATCH_SIZE = 20;
const PAGE_CHAPTER_BATCH_SIZE = 3;
const PAGE_GRID_PADDING = 16;
const PAGE_GRID_GAP = 8;

type LocalSeriesRow =
  | { type: 'chapter'; key: string; chapter: LocalEntry }
  | { type: 'pageHeader'; key: string; chapter: LocalEntry }
  | { type: 'pageLocked'; key: string; chapter: LocalEntry }
  | {
      type: 'pageGrid';
      key: string;
      chapter: LocalEntry;
      rowStart: number;
      pages: LocalPage[];
    };

function chapterHasPages(chapter: LocalEntry): boolean {
  return chapter.pages.length > 0 && chapter.pages.every((page) => Boolean(page.uri));
}

function findResumeChapter(
  chapters: LocalEntry[],
  readingHistory: ReturnType<typeof useRootStore.getState>['readingHistory'],
) {
  const chapterIds = new Set(chapters.map((c) => c.id));
  for (const h of readingHistory) {
    const localId = localIdFromHistorySlug(h.slug);
    if (localId && chapterIds.has(localId)) {
      const match = chapters.find((c) => c.id === localId);
      if (match) return { entry: match, page: h.page, pageCount: h.pageCount };
    }
  }
  return null;
}

export function LocalSeriesScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const decodedKey = key ? decodeURIComponent(key) : '';
  const router = useRouter();
  const colors = useThemeColors();
  const { goBack } = useSafeBack('/(tabs)/local');

  const itemsMap = useLocalLibraryStore((state) => state.items);
  const mapToSeries = useLocalLibraryStore((state) => state.mapToSeries);
  const updateMetadata = useLocalLibraryStore((state) => state.updateMetadata);
  const persistedPagesColumns = useLocalLibraryStore((state) => state.pagesColumns);
  const setPagesColumns = useLocalLibraryStore((state) => state.setPagesColumns);
  const readingHistory = useRootStore((state) => state.readingHistory);
  const bookmarks = useRootStore((state) => state.bookmarks);
  const customCovers = useRootStore((state) => state.customChapterCovers);
  const pushToast = useRootStore((state) => state.pushToast);
  const { width: windowWidth } = useWindowDimensions();

  const [menuOpen, setMenuOpen] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [mapperOpen, setMapperOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<{
    ids: string[];
    title: string;
    chapterNumber?: number;
  } | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editChapter, setEditChapter] = useState('');
  const [activeTab, setActiveTab] = useState<'chapters' | 'pages'>('chapters');
  const [newestFirst, setNewestFirst] = useState(false);
  const [extractingChapterId, setExtractingChapterId] = useState<string | null>(null);
  const [visibleChapterCount, setVisibleChapterCount] = useState(CHAPTER_BATCH_SIZE);
  const [visiblePageChapterCount, setVisiblePageChapterCount] = useState(PAGE_CHAPTER_BATCH_SIZE);
  const listRef = useRef<FlatList<LocalSeriesRow>>(null);
  const pagesColumns = clampLocalPagesColumns(
    persistedPagesColumns ?? LOCAL_PAGES_COLUMNS_DEFAULT,
  );

  const group = useMemo(() => {
    const chapters = Object.values(itemsMap)
      .filter((entry) => localSeriesKey(entry) === decodedKey)
      .sort(compareLocalChapters);
    if (chapters.length === 0) return null;
    const first = chapters[0]!;
    const mappedSeries = chapters.find((c) => c.mappedSeries)?.mappedSeries ?? null;
    return {
      key: decodedKey,
      title: mappedSeries?.title ?? first.title,
      sourceType: first.sourceType,
      coverUri: mappedSeries?.coverImage ?? first.coverUri,
      mappedSeries,
      chapters,
      totalPages: chapters.reduce((sum, ch) => sum + ch.pageCount, 0),
      totalBytes: chapters.reduce((sum, ch) => sum + (ch.bytes || 0), 0),
    };
  }, [decodedKey, itemsMap]);

  const resumeChapter = useMemo(
    () => (group ? findResumeChapter(group.chapters, readingHistory) : null),
    [group, readingHistory],
  );

  const orderedChapters = useMemo(() => {
    if (!group) return [];
    const copy = [...group.chapters];
    if (newestFirst) copy.reverse();
    return copy;
  }, [group, newestFirst]);

  const visibleChapters = useMemo(
    () => orderedChapters.slice(0, visibleChapterCount),
    [orderedChapters, visibleChapterCount],
  );
  const remainingChapterCount = Math.max(0, orderedChapters.length - visibleChapters.length);

  const visiblePageChapters = useMemo(
    () => orderedChapters.slice(0, visiblePageChapterCount),
    [orderedChapters, visiblePageChapterCount],
  );
  const remainingPageChapterCount = Math.max(
    0,
    orderedChapters.length - visiblePageChapters.length,
  );

  const chapterRows = useMemo<LocalSeriesRow[]>(
    () =>
      visibleChapters.map((chapter) => ({
        type: 'chapter',
        key: `chapter-${chapter.id}`,
        chapter,
      })),
    [visibleChapters],
  );

  // Pages tab rows are built in chunks of `pagesColumns`. Only the visible
  // chapter batch contributes rows, and FlatList windows them further, so
  // off-screen pages never mount their Image views or decode thumbnails.
  const pageRows = useMemo<LocalSeriesRow[]>(() => {
    const rows: LocalSeriesRow[] = [];
    for (const chapter of visiblePageChapters) {
      rows.push({ type: 'pageHeader', key: `page-header-${chapter.id}`, chapter });
      if (chapter.pages.length === 0) continue;
      const hasAnyPageUri = chapter.pages.some((page) => Boolean(page.uri));
      if (chapter.sourceType === 'cbz' && !hasAnyPageUri) {
        rows.push({ type: 'pageLocked', key: `page-locked-${chapter.id}`, chapter });
        continue;
      }
      for (let rowStart = 0; rowStart < chapter.pages.length; rowStart += pagesColumns) {
        rows.push({
          type: 'pageGrid',
          key: `page-grid-${chapter.id}-${rowStart}-${pagesColumns}`,
          chapter,
          rowStart,
          pages: chapter.pages.slice(rowStart, rowStart + pagesColumns),
        });
      }
    }
    return rows;
  }, [pagesColumns, visiblePageChapters]);

  const rows = activeTab === 'chapters' ? chapterRows : pageRows;

  const pageTileWidth = Math.max(
    40,
    Math.floor(
      (windowWidth - PAGE_GRID_PADDING * 2 - PAGE_GRID_GAP * (pagesColumns - 1)) / pagesColumns,
    ),
  );
  const pageTileHeight = Math.round(pageTileWidth * 1.5);

  const loadMoreChapters = useCallback(() => {
    setVisibleChapterCount((current) =>
      current >= orderedChapters.length
        ? current
        : Math.min(orderedChapters.length, current + CHAPTER_BATCH_SIZE),
    );
  }, [orderedChapters.length]);

  const loadMorePageChapters = useCallback(() => {
    setVisiblePageChapterCount((current) =>
      current >= orderedChapters.length
        ? current
        : Math.min(orderedChapters.length, current + PAGE_CHAPTER_BATCH_SIZE),
    );
  }, [orderedChapters.length]);

  const handleEndReached = useCallback(() => {
    if (activeTab === 'chapters') loadMoreChapters();
    else loadMorePageChapters();
  }, [activeTab, loadMoreChapters, loadMorePageChapters]);

  const handleJumpToEnd = useCallback(() => {
    if (activeTab === 'chapters') setVisibleChapterCount(orderedChapters.length);
    else setVisiblePageChapterCount(orderedChapters.length);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
  }, [activeTab, orderedChapters.length]);

  if (!group) {
    return (
      <Screen edges={['top', 'bottom']}>
        <GlassHeader
          edge={false}
          left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
          title="Local Folder"
        />
        <View className="flex-1 items-center justify-center p-xl">
          <EmptyState
            icon={FolderOpen}
            title="Folder not found"
            description="These local chapters may have been removed or renamed."
            actionLabel="Back to Local"
            onAction={goBack}
          />
        </View>
      </Screen>
    );
  }

  const primaryChapter = resumeChapter?.entry ?? group.chapters[0]!;
  const allExtracted = group.chapters.every(chapterHasPages);
  const customCover =
    customCovers[
      chapterCoverKey(
        group.mappedSeries?.slug ?? primaryChapter.id,
        primaryChapter.chapterNumber,
      )
    ];
  const thumbUri = customCover || group.coverUri;

  const handleExtractAll = async () => {
    if (extracting) return;
    setExtracting(true);
    try {
      for (const ch of group.chapters) {
        await ensureLocalEntryPagesExtracted(ch.id);
      }
      pushToast(`Extracted ${group.title} for offline reading`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Extraction failed', 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleDeleteSeries = () => {
    const count = group.chapters.length;
    confirmAction(
      {
        title: count > 1 ? 'Remove local series' : 'Remove local item',
        message: `Delete ${count} ${count === 1 ? 'chapter' : 'chapters'} of "${group.title}" from InkShelf? Your original files won't be touched.`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      () => {
        for (const ch of group.chapters) {
          deleteLocalEntry(ch.id);
        }
        pushToast('Removed from local library', 'info');
        goBack();
      },
    );
  };

  const handleDeleteChapter = (ch: LocalEntry) => {
    confirmAction(
      {
        title: 'Remove chapter',
        message: `Delete Ch. ${ch.chapterNumber} of "${group.title}" from InkShelf?`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      () => {
        deleteLocalEntry(ch.id);
        pushToast('Chapter removed', 'info');
        if (group.chapters.length <= 1) {
          goBack();
        }
      },
    );
  };

  const saveEditModal = () => {
    if (!editingTarget) return;
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    const parsedCh = Number(editChapter);
    for (const id of editingTarget.ids) {
      updateMetadata(id, {
        title: trimmed,
        ...(editingTarget.chapterNumber !== undefined &&
        Number.isFinite(parsedCh) &&
        parsedCh > 0
          ? { chapterNumber: parsedCh }
          : {}),
      });
    }
    setEditingTarget(null);
    pushToast('Updated metadata', 'success');
  };

  const handleLoadChapterPages = (ch: LocalEntry) => {
    if (extractingChapterId !== null) return;
    setExtractingChapterId(ch.id);
    void ensureLocalEntryPagesExtracted(ch.id)
      .catch((err) => {
        pushToast(err instanceof Error ? err.message : 'Could not load chapter pages', 'error');
      })
      .finally(() => {
        setExtractingChapterId((current) => (current === ch.id ? null : current));
      });
  };

  const handleSort = () => {
    setNewestFirst((value) => !value);
    setVisibleChapterCount(CHAPTER_BATCH_SIZE);
    setVisiblePageChapterCount(PAGE_CHAPTER_BATCH_SIZE);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title={group.title}
        right={
          <IconButton
            icon={MoreVertical}
            accessibilityLabel="Folder actions"
            onPress={() => setMenuOpen(true)}
          />
        }
      />

      <FlatList
        key={activeTab}
        ref={listRef}
        data={rows}
        keyExtractor={(item) => item.key}
        extraData={{
          pagesColumns,
          pageTileWidth,
          extractingChapterId,
          resumeChapterEntryId: resumeChapter?.entry.id,
          bookmarks,
        }}
        contentContainerStyle={{ paddingBottom: 32 }}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.3}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={50}
        windowSize={5}
        ListHeaderComponent={
          <View className="border-b border-border/60 px-lg pb-lg pt-md">
            <View className="flex-row gap-lg">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Change cover for ${group.title}`}
                onPress={() => {
                  void pickAndSaveChapterCover(
                    group.mappedSeries?.slug ?? primaryChapter.id,
                    primaryChapter.chapterNumber,
                  ).then((uri) => {
                    if (uri) pushToast('Cover thumbnail updated', 'success');
                  });
                }}
                className="relative overflow-hidden rounded-lg border border-border bg-elevated"
              >
                {thumbUri ? (
                  <Image
                    source={{ uri: thumbUri }}
                    style={{ width: 108, height: 156 }}
                    contentFit="cover"
                    contentPosition="top"
                  />
                ) : (
                  <View style={{ width: 108, height: 156 }} className="items-center justify-center">
                    <BookOpen size={28} color={colors.muted} />
                  </View>
                )}
                <View className="absolute bottom-1.5 right-1.5 h-6 w-6 items-center justify-center rounded-full bg-black/75">
                  <ImageIcon size={12} color={colors.onPrimary} />
                </View>
              </Pressable>

              <View className="flex-1 justify-between py-xs">
                <View className="gap-xs">
                  <View className="flex-row flex-wrap items-center gap-xs">
                    <View className="rounded bg-primary-soft px-sm py-0.5">
                      <Text className="font-inter-semibold text-[10px] uppercase text-primary">
                        {group.sourceType}
                      </Text>
                    </View>
                    {group.sourceType === 'cbz' ? (
                      <View className="rounded border border-border px-xs py-0.5">
                        <Text
                          className={`font-inter-semibold text-[10px] uppercase ${
                            allExtracted ? 'text-success' : 'text-muted'
                          }`}
                        >
                          {allExtracted ? 'Ready' : 'Lazy'}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text className="font-inter-bold text-h2 text-foreground" numberOfLines={3}>
                    {group.title}
                  </Text>

                  <Text className="font-inter text-caption text-muted">
                    {group.chapters.length} {group.chapters.length === 1 ? 'chapter' : 'chapters'} ·{' '}
                    {group.totalPages} pages
                    {group.totalBytes > 0 ? ` · ${formatBytes(group.totalBytes)}` : ''}
                  </Text>
                </View>

                {group.mappedSeries ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push(`/series/${group.mappedSeries!.slug}`)}
                    className="mt-xs flex-row items-center gap-1 self-start rounded bg-elevated px-sm py-1 active:opacity-80"
                  >
                    <Link2 size={12} color={colors.primary} />
                    <Text className="font-inter-medium text-micro text-primary" numberOfLines={1}>
                      {group.mappedSeries.title}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            <View className="mt-lg flex-row items-center gap-sm">
              <View className="flex-1">
                <Button
                  label={
                    resumeChapter
                      ? `Ch. ${resumeChapter.entry.chapterNumber} · p.${resumeChapter.page + 1}`
                      : `Ch. ${primaryChapter.chapterNumber}`
                  }
                  icon={Play}
                  onPress={() => router.push(`/local-read/${primaryChapter.id}` as never)}
                  fullWidth
                />
              </View>
              <IconButton
                icon={Link2}
                accessibilityLabel={group.mappedSeries ? 'Remap series' : 'Map series'}
                onPress={() => setMapperOpen(true)}
                variant={group.mappedSeries ? 'primary-soft' : 'surface'}
              />
            </View>

            <View className="mt-lg flex-row items-center justify-between gap-sm border-t border-border/60 pt-md">
              <View className="flex-row gap-xs">
                <Chip
                  label={`Chapters · ${group.chapters.length}`}
                  active={activeTab === 'chapters'}
                  onPress={() => setActiveTab('chapters')}
                />
                <Chip
                  label="Pages"
                  active={activeTab === 'pages'}
                  onPress={() => setActiveTab('pages')}
                />
              </View>
              <View className="flex-row items-center gap-xs">
                {orderedChapters.length > 8 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleJumpToEnd}
                    className="rounded-full border border-border bg-card px-sm py-1 active:bg-elevated"
                  >
                    <Text className="font-inter-medium text-micro text-muted">End</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={handleSort}
                  className="flex-row items-center gap-1 rounded-full border border-border bg-card px-sm py-1 active:bg-elevated"
                >
                  <ArrowUpDown size={12} color={colors.primary} />
                  <Text className="font-inter-medium text-micro text-foreground">
                    {newestFirst ? 'Newest' : 'Oldest'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {activeTab === 'pages' ? (
              <View className="mt-md flex-row items-center justify-between gap-sm rounded-xl border border-border/70 bg-card px-md py-sm">
                <View className="min-w-0 flex-1 flex-row items-center gap-sm">
                  <LayoutGrid size={16} color={colors.primary} />
                  <View className="min-w-0 flex-1">
                    <Text className="font-inter-semibold text-caption text-foreground">
                      Columns
                    </Text>
                    <Text className="font-inter text-micro text-muted" numberOfLines={1}>
                      {visiblePageChapters.length} of {group.chapters.length} chapters loaded
                    </Text>
                  </View>
                </View>
                <View className="flex-row items-center gap-xs">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Fewer columns"
                    accessibilityState={{ disabled: pagesColumns <= LOCAL_PAGES_COLUMNS_MIN }}
                    disabled={pagesColumns <= LOCAL_PAGES_COLUMNS_MIN}
                    onPress={() => setPagesColumns(pagesColumns - 1)}
                    className={`h-8 w-8 items-center justify-center rounded-full border border-border bg-elevated active:opacity-75 ${
                      pagesColumns <= LOCAL_PAGES_COLUMNS_MIN ? 'opacity-35' : ''
                    }`}
                  >
                    <Minus size={14} color={colors.foreground} />
                  </Pressable>
                  <View
                    accessible
                    accessibilityLabel={`${pagesColumns} columns`}
                    className="min-w-[32px] items-center rounded-md bg-primary-soft px-xs py-1"
                  >
                    <Text className="font-inter-bold text-caption text-primary">
                      {pagesColumns}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="More columns"
                    accessibilityState={{ disabled: pagesColumns >= LOCAL_PAGES_COLUMNS_MAX }}
                    disabled={pagesColumns >= LOCAL_PAGES_COLUMNS_MAX}
                    onPress={() => setPagesColumns(pagesColumns + 1)}
                    className={`h-8 w-8 items-center justify-center rounded-full border border-border bg-elevated active:opacity-75 ${
                      pagesColumns >= LOCAL_PAGES_COLUMNS_MAX ? 'opacity-35' : ''
                    }`}
                  >
                    <Plus size={14} color={colors.foreground} />
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        }
        ListFooterComponent={
          activeTab === 'chapters' && remainingChapterCount > 0 ? (
            <View className="items-center px-lg pt-lg">
              <Button
                label={`Load ${Math.min(CHAPTER_BATCH_SIZE, remainingChapterCount)} more chapters`}
                size="sm"
                variant="outline"
                onPress={loadMoreChapters}
              />
            </View>
          ) : activeTab === 'pages' && remainingPageChapterCount > 0 ? (
            <View className="items-center px-lg pt-lg">
              <Button
                label={`Load ${Math.min(PAGE_CHAPTER_BATCH_SIZE, remainingPageChapterCount)} more chapters`}
                size="sm"
                variant="outline"
                onPress={loadMorePageChapters}
              />
            </View>
          ) : (
            <View style={{ height: 16 }} />
          )
        }
        renderItem={({ item }) => {
          if (item.type === 'chapter') {
            const ch = item.chapter;
            const isExtracted = chapterHasPages(ch);
            const isResume = resumeChapter?.entry.id === ch.id;
            return (
              <View className="flex-row items-center justify-between border-b border-border/50 px-lg py-md">
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/local-read/${ch.id}` as never)}
                  className="flex-1 pr-sm active:opacity-75"
                >
                  <View className="flex-row items-center gap-xs">
                    <Text
                      className={`font-inter-semibold text-body ${
                        isResume ? 'text-primary' : 'text-foreground'
                      }`}
                    >
                      Chapter {ch.chapterNumber}
                    </Text>
                    {group.mappedSeries &&
                    bookmarks.some(
                      (b) =>
                        (b.pornhwaId === group.mappedSeries!.id ||
                          b.slug === group.mappedSeries!.slug) &&
                        b.chapterStart === ch.chapterNumber,
                    ) ? (
                      <Bookmark size={14} color={colors.primary} fill={colors.primary} />
                    ) : null}
                    {isResume ? (
                      <View className="rounded bg-primary-soft px-xs py-0.5">
                        <Text className="font-inter-semibold text-[10px] text-primary">
                          P.{resumeChapter.page + 1}/{Math.max(1, resumeChapter.pageCount)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text className="mt-0.5 font-inter text-micro text-muted">
                    {ch.pageCount} pages
                    {ch.bytes > 0 ? ` · ${formatBytes(ch.bytes)}` : ''}
                    {ch.sourceType === 'cbz' ? (isExtracted ? ' · Ready' : ' · Lazy') : ''}
                  </Text>
                </Pressable>

                <View className="flex-row items-center gap-xs">
                  <IconButton
                    icon={Pencil}
                    size={16}
                    accessibilityLabel={`Edit chapter ${ch.chapterNumber}`}
                    onPress={() => {
                      setEditingTarget({
                        ids: [ch.id],
                        title: ch.title,
                        chapterNumber: ch.chapterNumber,
                      });
                      setEditTitle(ch.title);
                      setEditChapter(String(ch.chapterNumber));
                    }}
                  />
                  <IconButton
                    icon={Trash2}
                    size={16}
                    accessibilityLabel={`Remove chapter ${ch.chapterNumber}`}
                    onPress={() => handleDeleteChapter(ch)}
                  />
                </View>
              </View>
            );
          }

          if (item.type === 'pageHeader') {
            const ch = item.chapter;
            const isExtracted = chapterHasPages(ch);
            const isResume = resumeChapter?.entry.id === ch.id;
            const needsLoad =
              ch.sourceType === 'cbz' && ch.pages.length > 0 && !isExtracted;
            const isBookmarked =
              group.mappedSeries &&
              bookmarks.some(
                (b) =>
                  (b.pornhwaId === group.mappedSeries!.id ||
                    b.slug === group.mappedSeries!.slug) &&
                  b.chapterStart === ch.chapterNumber,
              );
            return (
              <View className="mt-lg flex-row items-end justify-between gap-sm px-lg pb-xs">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open Chapter ${ch.chapterNumber}`}
                  onPress={() => router.push(`/local-read/${ch.id}` as never)}
                  className="min-w-0 flex-1 active:opacity-75"
                >
                  <View className="flex-row items-center gap-xs">
                    <Text
                      className="font-inter-bold text-body text-foreground"
                      numberOfLines={1}
                    >
                      Chapter {ch.chapterNumber}
                    </Text>
                    {isBookmarked ? (
                      <Bookmark size={14} color={colors.primary} fill={colors.primary} />
                    ) : null}
                    {isResume ? (
                      <View className="rounded bg-primary-soft px-xs py-0.5">
                        <Text className="font-inter-semibold text-[10px] text-primary">
                          P.{resumeChapter.page + 1}/{Math.max(1, resumeChapter.pageCount)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text className="mt-0.5 font-inter text-micro text-muted" numberOfLines={1}>
                    {ch.pages.length === 0 ? 'No pages' : `${ch.pageCount} pages`}
                    {ch.bytes > 0 ? ` · ${formatBytes(ch.bytes)}` : ''}
                    {ch.sourceType === 'cbz'
                      ? isExtracted
                        ? ' · Ready'
                        : ' · Not loaded'
                      : ''}
                  </Text>
                </Pressable>

                {needsLoad ? (
                  <Button
                    label={extractingChapterId === ch.id ? 'Loading…' : 'Load pages'}
                    size="sm"
                    variant="outline"
                    disabled={extractingChapterId !== null}
                    onPress={() => handleLoadChapterPages(ch)}
                  />
                ) : ch.pages.length > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Read Chapter ${ch.chapterNumber}`}
                    onPress={() => router.push(`/local-read/${ch.id}` as never)}
                    className="h-8 w-8 items-center justify-center rounded-full border border-border bg-card active:bg-elevated"
                  >
                    <Play size={13} color={colors.primary} />
                  </Pressable>
                ) : null}
              </View>
            );
          }

          if (item.type === 'pageLocked') {
            const ch = item.chapter;
            return (
              <View className="mx-lg mt-sm flex-row items-center gap-md rounded-xl border border-dashed border-border bg-card/60 px-md py-md">
                <View className="h-9 w-9 items-center justify-center rounded-full bg-elevated">
                  <ImageIcon size={16} color={colors.muted} />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="font-inter-semibold text-caption text-foreground">
                    Pages stay packed until loaded
                  </Text>
                  <Text className="mt-0.5 font-inter text-micro text-muted">
                    Load Chapter {ch.chapterNumber} to preview its {ch.pageCount} pages. Nothing is
                    extracted until then.
                  </Text>
                </View>
              </View>
            );
          }

          const { chapter, pages, rowStart } = item;
          return (
            <View
              className="flex-row px-lg"
              style={{ gap: PAGE_GRID_GAP, marginTop: PAGE_GRID_GAP }}
            >
              {pages.map((page, offset) => {
                const pageIndex = rowStart + offset;
                return (
                  <Pressable
                    key={`${chapter.id}-${page.ordinal}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Open Ch. ${chapter.chapterNumber} page ${pageIndex + 1}`}
                    onPress={() =>
                      router.push(`/local-read/${chapter.id}?page=${pageIndex}` as never)
                    }
                    style={{ width: pageTileWidth, height: pageTileHeight }}
                    className="overflow-hidden rounded-lg border border-border/80 bg-elevated active:opacity-80"
                  >
                    {page.uri ? (
                      <Image
                        source={{ uri: page.uri }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                        contentPosition="top"
                        cachePolicy="memory-disk"
                        recyclingKey={`${chapter.id}-${page.ordinal}`}
                      />
                    ) : (
                      <View className="flex-1 items-center justify-center">
                        <Text className="font-inter-semibold text-caption text-muted">
                          {pageIndex + 1}
                        </Text>
                      </View>
                    )}
                    <View className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5">
                      <Text
                        className="font-inter-bold text-[10px]"
                        style={{ color: colors.onPrimary }}
                      >
                        {pageIndex + 1}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          );
        }}
      />

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable className="flex-1 bg-black/50" onPress={() => setMenuOpen(false)}>
          <View className="mr-md mt-16 w-56 self-end overflow-hidden rounded border border-border bg-card shadow-lg">
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMenuOpen(false);
                setEditingTarget({
                  ids: group.chapters.map((c) => c.id),
                  title: group.title,
                });
                setEditTitle(group.title);
                setEditChapter('');
              }}
              className="flex-row items-center gap-md border-b border-border/50 px-lg py-md active:bg-surface"
            >
              <Pencil size={16} color={colors.foreground} />
              <Text className="font-inter-medium text-body text-foreground">Rename series</Text>
            </Pressable>

            {group.sourceType === 'cbz' && !allExtracted ? (
              <Pressable
                accessibilityRole="button"
                disabled={extracting}
                onPress={() => {
                  setMenuOpen(false);
                  void handleExtractAll();
                }}
                className="flex-row items-center gap-md border-b border-border/50 px-lg py-md active:bg-surface"
              >
                <Download size={16} color={colors.foreground} />
                <Text className="font-inter-medium text-body text-foreground">
                  {extracting ? 'Extracting…' : 'Extract all'}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setMenuOpen(false);
                handleDeleteSeries();
              }}
              className="flex-row items-center gap-md px-lg py-md active:bg-surface"
            >
              <Trash2 size={16} color={colors.destructive} />
              <Text className="font-inter-medium text-body text-destructive">Remove series</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <SeriesMapperModal
        visible={mapperOpen}
        initialQuery={group.title}
        currentMapped={group.mappedSeries}
        onClose={() => setMapperOpen(false)}
        onSelect={(series) => {
          for (const ch of group.chapters) {
            mapToSeries(ch.id, series);
          }
          setMapperOpen(false);
          pushToast(
            series ? `Mapped to ${series.title}` : 'Cleared series mapping',
            series ? 'success' : 'info',
          );
        }}
      />

      <Modal
        visible={editingTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingTarget(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/75 px-lg">
          <View className="w-full max-w-sm gap-md rounded border border-border bg-card p-lg">
            <Text className="font-inter-bold text-h3 text-foreground">
              {editingTarget?.chapterNumber !== undefined ? 'Edit chapter' : 'Edit series title'}
            </Text>
            <View className="gap-xs">
              <Text className="font-inter-semibold text-caption text-muted">Series title</Text>
              <Input
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Series title"
                accessibilityLabel="Series title"
              />
            </View>
            {editingTarget?.chapterNumber !== undefined ? (
              <View className="gap-xs">
                <Text className="font-inter-semibold text-caption text-muted">Chapter number</Text>
                <Input
                  value={editChapter}
                  onChangeText={setEditChapter}
                  keyboardType="numeric"
                  placeholder="1"
                  accessibilityLabel="Chapter number"
                />
              </View>
            ) : null}
            <View className="flex-row justify-end gap-sm pt-xs">
              <Button
                label="Cancel"
                size="sm"
                variant="outline"
                onPress={() => setEditingTarget(null)}
              />
              <Button
                label="Save"
                size="sm"
                disabled={!editTitle.trim()}
                onPress={saveEditModal}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
