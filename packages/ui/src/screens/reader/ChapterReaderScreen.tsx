import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Linking,
  PanResponder,
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useQueryClient } from '@tanstack/react-query';

import {
  buildReaderChapterUrl,
  isReaderFormatError,
  type ReaderChapterPage,
} from '@manhwa/api/endpoints/reader';
import {
  deleteDownload,
  downloadChapter,
  downloadId,
  downloadsSupported,
  useDownloadsStore,
} from '@manhwa/logic/downloads';
import { useBookmarks, useChapterBookmark } from '@manhwa/logic/hooks/useBookmarks';
import { useQueueNextChapters } from '@manhwa/logic/hooks/useQueueNextChapters';
import { useReaderChapter } from '@manhwa/logic/hooks/useReaderChapter';
import { useReadingSession } from '@manhwa/logic/hooks/useReadingSession';
import { useVolumeKeys } from '@manhwa/logic/reading/volumeKeys';
import { useSeries } from '@manhwa/logic/hooks/useSeries';
import { queryKeys } from '@manhwa/logic/query/keys';
import { useRootStore } from '@manhwa/logic/store';
import { confirmAction } from '@manhwa/shared/lib/confirm';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { Spinner } from '@manhwa/ui/components/feedback/Spinner';
import { PageGridModal } from '@manhwa/ui/components/reader/PageGridModal';
import { ZoomableReader } from '@manhwa/ui/components/reader/ZoomableReader';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  LayoutGrid,
  ListOrdered,
  Pause,
  Play,
  Settings2,
} from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

import { ChapterPickerSheet } from './parts/ChapterPickerSheet';
import { PageScrubber } from './parts/PageScrubber';
import { ReaderSettingsSheet } from './parts/ReaderSettingsSheet';
import { useAutoScroll } from './parts/useAutoScroll';

interface ChapterReaderScreenProps {
  slug: string;
  chapter: string;
  playlist?: 'bookmarks' | 'favorites';
  initialPage?: number;
}

/** Share of the screen at the top and bottom that scrolls instead of toggling controls. */
const TAP_ZONE = 0.25;
/** How far a tap-zone scroll moves, as a share of the screen. */
const TAP_SCROLL = 0.85;
const SWIPE_DISTANCE = 80;

function pageIndexAt(offsets: number[], y: number): number {
  let lo = 0;
  let hi = offsets.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if ((offsets[mid] ?? 0) <= y) lo = mid;
    else hi = mid - 1;
  }
  return Math.max(0, lo);
}

export function ChapterReaderScreen({
  slug,
  chapter,
  playlist,
  initialPage: initialPageParam,
}: ChapterReaderScreenProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const { goBack } = useSafeBack(slug ? `/reader/${slug}` : '/(tabs)');
  const pushToast = useRootStore((state) => state.pushToast);

  const [showControls, setShowControls] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [showPages, setShowPages] = useState(false);
  const [viewport, setViewport] = useState({ width: screen.width, height: screen.height });
  const [currentPage, setCurrentPage] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);
  const zoomed = zoomScale > 1.02;

  const listRef = useRef<FlatList<ReaderChapterPage>>(null);
  const scrollY = useRef(0);
  const didInitialScrollRef = useRef(false);

  const { series } = useSeries(slug);
  const { chapterDetail, isPending, isError, error, refetch } = useReaderChapter(slug, chapter);

  const { initialPage, onPageChange, onChapterEnd, settings } = useReadingSession({
    slug,
    detail: chapterDetail,
    fallbackTitle: series?.title,
    fallbackCover: series?.coverImage ?? null,
    fallbackPornhwaId: series?.id,
  });

  const pornhwaId = chapterDetail?.series.pornhwaId || series?.id || 0;
  const chapterNumber = chapterDetail?.number ?? Number(chapter);

  const {
    isBookmarked,
    bookmarkedPage,
    toggle: toggleBookmark,
    enabled: canBookmark,
  } = useChapterBookmark({
    pornhwaId,
    slug,
    seriesTitle: chapterDetail?.series.title || series?.title || '',
    coverImage: chapterDetail?.series.cover || series?.coverImage || null,
    chapterStart: chapterNumber,
    chapterTitle: chapterDetail?.title ?? null,
    page: currentPage,
  });

  const targetInitialPage =
    initialPageParam !== undefined
      ? Math.max(0, Math.min(initialPageParam, Math.max(0, (chapterDetail?.pages.length ?? 1) - 1)))
      : initialPage;

  const thisDownloadId = downloadId(slug, chapterNumber);
  const isDownloaded = useDownloadsStore((state) => Boolean(state.items[thisDownloadId]));
  const downloadProgress = useDownloadsStore((state) => state.active[thisDownloadId]);

  // Keep the screen on while reading.
  useEffect(() => {
    if (!settings.keepAwake) return;
    activateKeepAwakeAsync('chapter-reader').catch(() => {});
    return () => {
      void deactivateKeepAwake('chapter-reader').catch(() => {});
    };
  }, [settings.keepAwake]);

  const pages = useMemo(() => chapterDetail?.pages ?? [], [chapterDetail]);
  const isPaged = settings.readMode === 'paged';
  const gap = settings.pageGap;
  const fitToScreen = settings.fitToScreen ?? true;
  const readerWidth = fitToScreen ? Math.min(viewport.width, 760) : viewport.width;

  /** Height and top offset of every page, so the list can jump to any page. */
  const layout = useMemo(() => {
    const heights = pages.map((page) => {
      const height =
        page.width > 0 && page.height > 0
          ? Math.round((page.height / page.width) * readerWidth)
          : Math.round(readerWidth * 1.5);
      return height + gap;
    });
    const offsets: number[] = [];
    let total = 0;
    for (const height of heights) {
      offsets.push(total);
      total += height;
    }
    return { heights, offsets, total };
  }, [gap, pages, readerWidth]);

  // Reset initial scroll guard when chapter changes.
  useEffect(() => {
    didInitialScrollRef.current = false;
  }, [chapterDetail?.id]);

  // A new chapter starts at its exact saved / bookmarked page.
  useEffect(() => {
    if (didInitialScrollRef.current || pages.length === 0 || viewport.width <= 0) return;
    didInitialScrollRef.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync page indicator on initial open
    setCurrentPage(targetInitialPage);
    if (targetInitialPage <= 0) return;
    const offset = isPaged
      ? targetInitialPage * viewport.width
      : (layout.offsets[targetInitialPage] ?? 0);
    scrollY.current = offset;
    const timer = setTimeout(() => {
      listRef.current?.scrollToOffset({ offset, animated: false });
      pushToast(`Resumed at page ${targetInitialPage + 1}`, 'info');
    }, 100);
    return () => clearTimeout(timer);
  }, [chapterDetail?.id, isPaged, layout.offsets, pages.length, pushToast, targetInitialPage, viewport.width]);

  const goToChapter = useCallback(
    (number: number) => {
      setShowPicker(false);
      if (number === chapterNumber) return;
      router.replace(`/read/${slug}/${number}`);
    },
    [chapterNumber, router, slug],
  );

  const { visibleBookmarks, favoriteBookmarks } = useBookmarks();
  const playlistItems = useMemo(() => {
    if (!playlist) return [];
    return playlist === 'favorites' ? favoriteBookmarks : visibleBookmarks;
  }, [playlist, favoriteBookmarks, visibleBookmarks]);

  const playlistIndex = useMemo(() => {
    if (!playlist) return -1;
    return playlistItems.findIndex((b) => b.slug === slug && b.chapterStart === chapterNumber);
  }, [playlist, playlistItems, slug, chapterNumber]);

  const playlistPrev = playlist && playlistIndex > 0 ? playlistItems[playlistIndex - 1] ?? null : null;
  const playlistNext =
    playlist && playlistIndex >= 0 && playlistIndex < playlistItems.length - 1
      ? playlistItems[playlistIndex + 1] ?? null
      : null;

  const hasPrev = playlist ? Boolean(playlistPrev) : Boolean(chapterDetail?.previous);
  const hasNext = playlist ? Boolean(playlistNext) : Boolean(chapterDetail?.next);

  const handleNavPrevious = useCallback(() => {
    if (playlist && playlistPrev) {
      hapticSelection();
      router.replace(`/read/${encodeURIComponent(playlistPrev.slug)}/${playlistPrev.chapterStart}?playlist=${playlist}` as never);
      return;
    }
    if (chapterDetail?.previous) {
      hapticSelection();
      goToChapter(chapterDetail.previous.number);
    }
  }, [playlist, playlistPrev, router, chapterDetail, goToChapter]);

  const handleNavNext = useCallback(() => {
    if (playlist && playlistNext) {
      hapticSelection();
      router.replace(`/read/${encodeURIComponent(playlistNext.slug)}/${playlistNext.chapterStart}?playlist=${playlist}` as never);
      return;
    }
    if (chapterDetail?.next) {
      hapticSelection();
      goToChapter(chapterDetail.next.number);
    }
  }, [playlist, playlistNext, router, chapterDetail, goToChapter]);

  const handleOpenWeb = useCallback(() => {
    void Linking.openURL(buildReaderChapterUrl(slug, chapter));
  }, [slug, chapter]);

  const scrollByScreen = useCallback(
    (direction: 1 | -1) => {
      // While zoomed, one screen covers less of the list.
      const distance = (viewport.height * TAP_SCROLL) / Math.max(1, zoomScale);
      const next = Math.max(0, scrollY.current + direction * distance);
      listRef.current?.scrollToOffset({ offset: next, animated: true });
    },
    [viewport.height, zoomScale],
  );

  const { autoScrolling, pauseAutoScroll, toggleAutoScroll } = useAutoScroll({
    listRef,
    scrollY,
    speed: settings.autoScrollSpeed,
    maxOffset: Math.max(0, layout.total - viewport.height * 0.6),
    available: !isPaged && pages.length > 0,
  });

  // Stop auto-scrolling when the chapter changes.
  useEffect(() => {
    pauseAutoScroll();
  }, [chapterDetail?.id, pauseAutoScroll]);

  const handleTap = useCallback(
    (_x: number, y: number) => {
      if (autoScrolling) {
        pauseAutoScroll();
        return;
      }
      if (isPaged || !settings.tapZones) {
        setShowControls((prev) => !prev);
        return;
      }
      if (y < viewport.height * TAP_ZONE) scrollByScreen(-1);
      else if (y > viewport.height * (1 - TAP_ZONE)) scrollByScreen(1);
      else setShowControls((prev) => !prev);
    },
    [autoScrolling, isPaged, pauseAutoScroll, scrollByScreen, settings.tapZones, viewport.height],
  );

  const handleSeek = useCallback(
    (page: number) => {
      if (isPaged) {
        listRef.current?.scrollToOffset({ offset: page * viewport.width, animated: false });
        setCurrentPage(page);
        return;
      }
      const offset = layout.offsets[page];
      if (offset === undefined) return;
      listRef.current?.scrollToOffset({ offset, animated: false });
      setCurrentPage(page);
    },
    [isPaged, layout.offsets, viewport.width],
  );

  const handleVolumeKey = useCallback(
    (direction: 'up' | 'down') => {
      const forward = direction === 'down';
      pauseAutoScroll();
      if (isPaged) {
        const target = currentPage + (forward ? 1 : -1);
        if (target >= pages.length) handleNavNext();
        else if (target >= 0) {
          listRef.current?.scrollToOffset({ offset: target * viewport.width, animated: true });
        }
        return;
      }
      const atEnd = scrollY.current + viewport.height >= layout.total - 40;
      if (forward && atEnd) handleNavNext();
      else scrollByScreen(forward ? 1 : -1);
    },
    [currentPage, handleNavNext, isPaged, layout.total, pages.length, pauseAutoScroll, scrollByScreen, viewport.height, viewport.width],
  );

  useVolumeKeys(settings.volumeKeys && !isPending && !isError, handleVolumeKey);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement } = event.nativeEvent;
      if (isPaged) {
        const page = Math.max(
          0,
          Math.min(pages.length - 1, Math.round(contentOffset.x / Math.max(1, viewport.width))),
        );
        if (page !== currentPage) {
          setCurrentPage(page);
          onPageChange(page);
        }
        if (page >= pages.length - 1) onChapterEnd();
        return;
      }

      scrollY.current = contentOffset.y;
      if (layout.offsets.length === 0) return;

      const page = pageIndexAt(layout.offsets, contentOffset.y + layoutMeasurement.height * 0.35);
      if (page !== currentPage) {
        setCurrentPage(page);
        onPageChange(page);
      }
      if (contentOffset.y + layoutMeasurement.height >= layout.total - 40) onChapterEnd();
    },
    [currentPage, isPaged, layout.offsets, layout.total, onChapterEnd, onPageChange, pages.length, viewport.width],
  );

  // Horizontal swipes change chapter; vertical movement stays with the list.
  const swipeState = useRef({ enabled: settings.swipeChapters, next: handleNavNext, prev: handleNavPrevious });
  useEffect(() => {
    swipeState.current = {
      // A zoomed page pans sideways instead of changing chapter.
      enabled: settings.swipeChapters && !zoomed,
      next: handleNavNext,
      prev: handleNavPrevious,
    };
  }, [handleNavNext, handleNavPrevious, settings.swipeChapters, zoomed]);

  // eslint-disable-next-line react-hooks/refs
  const [swipeResponder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        swipeState.current.enabled &&
        Math.abs(gesture.dx) > 24 &&
        Math.abs(gesture.dx) > Math.abs(gesture.dy) * 2.5,
      onPanResponderRelease: (_event, gesture) => {
        if (gesture.dx <= -SWIPE_DISTANCE) swipeState.current.next();
        else if (gesture.dx >= SWIPE_DISTANCE) swipeState.current.prev();
      },
    }),
  );

  const handleDownload = useCallback(() => {
    if (!chapterDetail) return;
    if (isDownloaded) {
      confirmAction(
        {
          title: 'Remove download?',
          message: `${chapterDetail.title} will be removed from the app's offline downloads. Any copy saved in your phone gallery is kept.`,
          confirmLabel: 'Remove',
          destructive: true,
        },
        () => {
          deleteDownload(slug, chapterDetail.number);
          void queryClient.invalidateQueries({ queryKey: queryKeys.readerChapter(slug, chapter) });
          pushToast('Download removed', 'success');
        },
      );
      return;
    }
    pushToast(`Downloading ${chapterDetail.title}…`, 'info');
    void downloadChapter(chapterDetail, slug)
      .then((result) => {
        if (result.gallerySaved) {
          pushToast(`${chapterDetail.title} saved to your phone gallery`, 'success');
        } else if (result.galleryFailed) {
          pushToast(
            `${chapterDetail.title} saved for offline reading. Allow photo access to add it to your gallery.`,
            'error',
          );
        } else {
          pushToast(`${chapterDetail.title} saved for offline reading`, 'success');
        }
        void queryClient.invalidateQueries({ queryKey: queryKeys.readerChapter(slug, chapter) });
      })
      .catch(() => pushToast('Download failed. Check your connection and try again.', 'error'));
  }, [chapter, chapterDetail, isDownloaded, pushToast, queryClient, slug]);

  const queueNext = useQueueNextChapters(slug, chapterDetail?.series.title || series?.title || slug);
  const handleQueueNext = useCallback(() => {
    void queueNext(chapterNumber, 5)
      .then(({ found, added }) =>
        pushToast(
          found === 0
            ? 'This is the latest chapter'
            : added === 0
              ? 'The next chapters are already downloaded or queued'
              : `Downloading the next ${added} ${added === 1 ? 'chapter' : 'chapters'} in the background`,
          added > 0 ? 'success' : 'info',
        ),
      )
      .catch(() => pushToast('Could not load the chapter list. Check your connection.', 'error'));
  }, [chapterNumber, pushToast, queueNext]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== viewport.width || height !== viewport.height) setViewport({ width, height });
  };

  const renderPage = useCallback(
    ({ item, index }: { item: ReaderChapterPage; index: number }) => {
      if (isPaged) {
        return (
          <View
            accessible
            accessibilityLabel={`Page ${index + 1} of ${pages.length}`}
            accessibilityHint="Double tap to show or hide controls"
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={() => setShowControls((prev) => !prev)}
            style={{ width: viewport.width, height: viewport.height }}
            className="items-center justify-center bg-background"
          >
            <Image
              source={{ uri: item.url }}
              placeholder={item.placeholder ? { uri: item.placeholder } : undefined}
              contentFit="contain"
              style={{ width: viewport.width, height: viewport.height }}
              transition={150}
              cachePolicy="memory-disk"
              recyclingKey={item.url}
              accessibilityIgnoresInvertColors
            />
          </View>
        );
      }

      const height = (layout.heights[index] ?? readerWidth * 1.5) - gap;
      return (
        <View
          accessible
          accessibilityLabel={`Page ${index + 1} of ${pages.length}`}
          accessibilityHint="Double tap to show or hide controls"
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={() => setShowControls((prev) => !prev)}
          style={{ width: readerWidth, height, marginBottom: gap, alignSelf: 'center' }}
          className="bg-background"
        >
          <Image
            source={{ uri: item.url }}
            placeholder={item.placeholder ? { uri: item.placeholder } : undefined}
            contentFit="contain"
            style={{ width: readerWidth, height }}
            transition={150}
            cachePolicy="memory-disk"
            recyclingKey={item.url}
            accessibilityIgnoresInvertColors
          />
        </View>
      );
    },
    [gap, isPaged, layout.heights, pages.length, readerWidth, viewport.height, viewport.width],
  );

  const renderFooter = useCallback(() => {
    if (!chapterDetail) return null;
    return (
      <View
        style={{ paddingBottom: insets.bottom + 96 }}
        className="items-center justify-center gap-md border-t border-border/40 bg-card px-lg pt-3xl"
      >
        <Text className="text-h3 font-inter-bold text-foreground">End of {chapterDetail.title}</Text>
        <Text className="text-center text-caption text-muted">{chapterDetail.series.title}</Text>

        <View className="mt-md w-full max-w-xs gap-sm">
          {chapterDetail.next ? (
            <Button
              label={`Next: ${chapterDetail.next.title}`}
              variant="primary"
              trailingIcon={ChevronRight}
              fullWidth
              onPress={handleNavNext}
            />
          ) : (
            <Text className="text-center text-caption font-inter-medium text-muted">
              That’s the latest chapter.
            </Text>
          )}

          <Button
            label={isBookmarked ? 'Remove bookmark' : 'Bookmark chapter'}
            variant={isBookmarked ? 'outline' : 'secondary'}
            icon={Bookmark}
            fullWidth
            onPress={toggleBookmark}
          />
          {downloadsSupported && chapterDetail.next ? (
            <Button
              label="Download next 5 chapters"
              variant="outline"
              icon={Download}
              fullWidth
              onPress={handleQueueNext}
            />
          ) : null}
          <Button label="Back to chapter list" variant="outline" fullWidth onPress={goBack} />
          <Button
            label="Open on the reader site"
            variant="ghost"
            icon={ExternalLink}
            fullWidth
            onPress={handleOpenWeb}
          />
        </View>
      </View>
    );
  }, [chapterDetail, goBack, handleNavNext, handleOpenWeb, handleQueueNext, insets.bottom, isBookmarked, toggleBookmark]);

  const formatChanged = isError && isReaderFormatError(error);
  const pageCount = pages.length;
  const progressRatio = pageCount > 1 ? currentPage / (pageCount - 1) : 0;

  return (
    <View className="flex-1 bg-black" onLayout={onLayout} {...swipeResponder.panHandlers}>
      <StatusBar style="light" hidden={!showControls} />

      {isPending ? (
        <View className="flex-1 items-center justify-center gap-md p-xl">
          <Spinner size="large" />
          <Text className="text-body font-inter-medium text-muted">Loading Chapter {chapter}...</Text>
        </View>
      ) : isError ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={error}
            title={formatChanged ? 'The reader site changed' : `Could not load Chapter ${chapter}`}
            description={
              formatChanged
                ? "The reader site changed how its pages are built, so the app can't read this chapter right now. You can still read it on the web."
                : (error?.message ??
                  'The chapter could not be retrieved from the reader site. It may not have been published yet or is unavailable.')
            }
            onRetry={formatChanged ? undefined : refetch}
          />
          <View className="mt-lg w-full max-w-xs gap-sm">
            <Button
              label="Read on the reader website"
              variant="primary"
              icon={ExternalLink}
              fullWidth
              onPress={handleOpenWeb}
            />
            <Button label="Back to Series" variant="outline" fullWidth onPress={goBack} />
          </View>
        </View>
      ) : (
        <ZoomableReader
          mode={isPaged ? 'paged' : 'webtoon'}
          width={viewport.width}
          height={viewport.height}
          onSingleTap={handleTap}
          onZoomChange={setZoomScale}
          resetKey={`${chapterDetail?.id ?? chapter}`}
        >
        <FlatList
          key={`${chapterDetail?.id ?? chapter}:${settings.readMode ?? 'webtoon'}`}
          ref={listRef}
          data={pages}
          horizontal={isPaged}
          pagingEnabled={isPaged}
          keyExtractor={(item, index) => `${index}:${item.url}`}
          renderItem={renderPage}
          ListFooterComponent={isPaged ? undefined : renderFooter}
          getItemLayout={(_data, index) =>
            isPaged
              ? { length: viewport.width, offset: viewport.width * index, index }
              : {
                  length: layout.heights[index] ?? 0,
                  offset: layout.offsets[index] ?? 0,
                  index,
                }
          }
          initialScrollIndex={initialPage > 0 && initialPage < pageCount ? initialPage : undefined}
          onScroll={handleScroll}
          onScrollBeginDrag={pauseAutoScroll}
          scrollEnabled={!(isPaged && zoomed)}
          contentContainerStyle={
            !isPaged && zoomed
              ? // Zoom is anchored at the top, so add room to reach the end of the chapter.
                { paddingBottom: Math.round(viewport.height * (1 - 1 / zoomScale)) }
              : undefined
          }
          scrollEventThrottle={100}
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          initialNumToRender={3}
          maxToRenderPerBatch={4}
          windowSize={7}
          removeClippedSubviews={false}
        />
        </ZoomableReader>
      )}

      {/* Dimming layer */}
      {settings.dim > 0 && !isPending && !isError ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 bg-black"
          style={{ opacity: Math.min(0.7, settings.dim) }}
        />
      ) : null}

      {/* Thin progress line while the controls are hidden */}
      {!showControls && pageCount > 0 ? (
        <View pointerEvents="none" className="absolute inset-x-0 top-0 h-[2px] bg-white/10">
          <View className="h-full bg-primary" style={{ width: `${Math.round(progressRatio * 100)}%` }} />
        </View>
      ) : null}

      {showControls && (
        <View
          style={{ paddingTop: Math.max(insets.top, 16) }}
          className="absolute inset-x-0 top-0 z-50 flex-row items-center gap-xs border-b border-border/30 bg-background/90 px-md pb-sm backdrop-blur-md"
        >
          <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose a chapter"
            onPress={() => setShowPicker(true)}
            className="flex-1 active:opacity-70"
          >
            <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
              {chapterDetail?.title ?? `Chapter ${chapter}`}
            </Text>
            <Text className="text-caption text-muted" numberOfLines={1}>
              {chapterDetail?.series?.title ?? series?.title ?? slug}
            </Text>
          </Pressable>

          <IconButton
            icon={LayoutGrid}
            accessibilityLabel="View chapter pages"
            onPress={() => setShowPages(true)}
            disabled={pageCount === 0}
          />
          <IconButton
            icon={ListOrdered}
            accessibilityLabel="Choose a chapter"
            onPress={() => setShowPicker(true)}
          />
          {downloadsSupported && chapterDetail ? (
            <IconButton
              icon={isDownloaded ? Check : Download}
              accessibilityLabel={
                downloadProgress
                  ? `Downloading, ${downloadProgress.done} of ${downloadProgress.total} pages`
                  : isDownloaded
                    ? 'Downloaded. Remove download'
                    : 'Download for offline reading'
              }
              onPress={handleDownload}
              loading={Boolean(downloadProgress)}
              disabled={Boolean(downloadProgress)}
              variant={isDownloaded ? 'primary-soft' : 'plain'}
            />
          ) : null}
          <IconButton
            icon={Bookmark}
            accessibilityLabel={isBookmarked ? 'Remove chapter bookmark' : 'Bookmark chapter'}
            onPress={toggleBookmark}
            disabled={!canBookmark}
            variant={isBookmarked ? 'primary-soft' : 'plain'}
            fill={isBookmarked ? colors.primary : undefined}
          />
          <IconButton
            icon={Settings2}
            accessibilityLabel="Reader settings"
            onPress={() => setShowSettings(true)}
          />
        </View>
      )}

      {showControls && !isPending && !isError && (
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 12) }}
          className="absolute inset-x-0 bottom-0 z-50 gap-xs border-t border-border/30 bg-background/90 px-lg pt-sm backdrop-blur-md"
        >
          <View className="flex-row items-center gap-md">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View chapter pages"
              onPress={() => pageCount > 0 && setShowPages(true)}
            >
              <Text className="w-16 text-caption font-inter-semibold text-foreground">
                {pageCount > 0 ? `${currentPage + 1} / ${pageCount}` : '0 pages'}
              </Text>
            </Pressable>
            <PageScrubber page={currentPage} total={pageCount} onSeek={handleSeek} />
            {!isPaged ? (
              <IconButton
                icon={autoScrolling ? Pause : Play}
                accessibilityLabel={autoScrolling ? 'Pause auto-scroll' : 'Start auto-scroll'}
                onPress={() => {
                  // Hide the controls so the pages fill the screen while scrolling.
                  if (!autoScrolling) setShowControls(false);
                  toggleAutoScroll();
                }}
                variant={autoScrolling ? 'primary-soft' : 'plain'}
              />
            ) : null}
          </View>
          <View className="flex-row items-center justify-between">
            <Button
              label="Prev"
              size="sm"
              variant="outline"
              icon={ChevronLeft}
              disabled={!hasPrev}
              onPress={handleNavPrevious}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose a chapter"
              onPress={() => setShowPicker(true)}
              className="items-center px-md py-xs active:opacity-70"
            >
              <Text className="text-caption font-inter-bold text-foreground">
                Ch. {chapterDetail?.number ?? chapter}
              </Text>
              <Text className="text-overline text-muted">
                {playlist && playlistIndex >= 0
                  ? `${playlist === 'favorites' ? 'Favorites' : 'Bookmarks'} · ${playlistIndex + 1}/${playlistItems.length}`
                  : 'All chapters'}
              </Text>
            </Pressable>
            <Button
              label="Next"
              size="sm"
              variant="outline"
              trailingIcon={ChevronRight}
              disabled={!hasNext}
              onPress={handleNavNext}
            />
          </View>
        </View>
      )}

      <ReaderSettingsSheet visible={showSettings} onClose={() => setShowSettings(false)} />
      <PageGridModal
        visible={showPages}
        pages={pages.map((p, idx) => ({ uri: p.url, ordinal: idx + 1 }))}
        currentPage={currentPage}
        bookmarkedPage={bookmarkedPage}
        onSelectPage={handleSeek}
        onClose={() => setShowPages(false)}
      />
      <ChapterPickerSheet
        visible={showPicker}
        onClose={() => setShowPicker(false)}
        slug={slug}
        pornhwaId={pornhwaId}
        currentChapter={chapterDetail?.number ?? null}
        onSelect={goToChapter}
        playlist={playlist}
        playlistItems={playlistItems}
        onSelectPlaylistItem={(item) => {
          if (item.slug === slug && item.chapterStart === chapterNumber) return;
          router.replace(
            `/read/${encodeURIComponent(item.slug)}/${item.chapterStart}?playlist=${playlist}` as never,
          );
        }}
      />
    </View>
  );
}
