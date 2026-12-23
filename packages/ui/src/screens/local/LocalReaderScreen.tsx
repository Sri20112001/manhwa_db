import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useReaderSettings } from '@manhwa/logic/hooks/useReadingSession';
import { ensureLocalEntryPagesExtracted } from '@manhwa/logic/localLibrary/importer';
import { localHistorySlug, localSeriesSequence } from '@manhwa/logic/localLibrary/series';
import { useLocalLibraryStore } from '@manhwa/logic/localLibrary/store';
import { useVolumeKeys } from '@manhwa/logic/reading/volumeKeys';
import { useRootStore } from '@manhwa/logic/store';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { PageGridModal } from '@manhwa/ui/components/reader/PageGridModal';
import { ZoomableReader } from '@manhwa/ui/components/reader/ZoomableReader';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Link2,
  Pause,
  Play,
  SlidersHorizontal,
} from '@manhwa/ui/icons';
import { PageScrubber } from '@manhwa/ui/screens/reader/parts/PageScrubber';
import { ReaderSettingsSheet } from '@manhwa/ui/screens/reader/parts/ReaderSettingsSheet';
import { useAutoScroll } from '@manhwa/ui/screens/reader/parts/useAutoScroll';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface LocalReaderScreenProps {
  id: string;
  initialPage?: number;
}

const TAP_ZONE = 0.25;
const TAP_SCROLL = 0.85;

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

export function LocalReaderScreen({ id, initialPage: initialPageParam }: LocalReaderScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { goBack } = useSafeBack('/(tabs)/local');

  const itemsMap = useLocalLibraryStore((state) => state.items);
  const entry = itemsMap[id];
  const settings = useReaderSettings();
  const recordReading = useRootStore((state) => state.recordReading);
  const readingHistory = useRootStore((state) => state.readingHistory);
  const colors = useThemeColors();

  const historySlug = entry ? localHistorySlug(entry.id) : '';
  const savedPage = useMemo(() => {
    if (!entry) return 0;
    if (initialPageParam !== undefined) {
      return Math.max(0, Math.min(initialPageParam, Math.max(0, entry.pages.length - 1)));
    }
    if (!historySlug) return 0;
    // Older builds saved mapped chapters under the online series slug; still honour that.
    const legacySlug = entry.mappedSeries?.slug;
    const match =
      readingHistory.find((h) => h.slug === historySlug && h.chapter === entry.chapterNumber) ??
      (legacySlug
        ? readingHistory.find((h) => h.slug === legacySlug && h.chapter === entry.chapterNumber)
        : undefined);
    return match ? Math.max(0, Math.min(match.page, Math.max(0, entry.pages.length - 1))) : 0;
  }, [entry, historySlug, initialPageParam, readingHistory]);

  const [hudVisible, setHudVisible] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showPages, setShowPages] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => savedPage);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [pageSizes, setPageSizes] = useState<Record<number, { width: number; height: number }>>({});
  const [zoomScale, setZoomScale] = useState(1);
  const zoomed = zoomScale > 1.02;
  const listRef = useRef<FlatList>(null);
  const scrollY = useRef(0);
  const didInitialScrollRef = useRef(false);

  useEffect(() => {
    if (!entry) return;
    if (entry.pages.every((p) => Boolean(p.uri))) return;
    let cancelled = false;
    ensureLocalEntryPagesExtracted(entry.id)
      .then(() => {
        if (!cancelled) setExtractError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setExtractError(err instanceof Error ? err.message : 'Failed to extract CBZ pages.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [entry]);

  useEffect(() => {
    if (!settings.keepAwake) return;
    activateKeepAwakeAsync('local-reader').catch(() => {});
    return () => {
      void deactivateKeepAwake('local-reader').catch(() => {});
    };
  }, [settings.keepAwake]);

  const sequence = useMemo(
    () => (entry ? localSeriesSequence(itemsMap, entry) : []),
    [entry, itemsMap],
  );

  const currentIdx = sequence.findIndex((it) => it.id === id);
  const prevEntry = currentIdx > 0 ? sequence[currentIdx - 1] ?? null : null;
  const nextEntry =
    currentIdx >= 0 && currentIdx < sequence.length - 1 ? sequence[currentIdx + 1] ?? null : null;

  const pages = useMemo(() => entry?.pages ?? [], [entry]);
  const gap = settings.pageGap;
  const isPaged = settings.readMode === 'paged';
  const fitToScreen = settings.fitToScreen ?? true;
  const readerWidth = fitToScreen ? Math.min(width, 760) : width;

  const layout = useMemo(() => {
    const heights = pages.map((page) => {
      const measured = pageSizes[page.ordinal];
      const w = measured?.width ?? page.width;
      const h = measured?.height ?? page.height;
      const itemH = w > 0 && h > 0 ? Math.round((h / w) * readerWidth) : Math.round(readerWidth * 1.5);
      return itemH + gap;
    });
    const offsets: number[] = [];
    let total = 0;
    for (const h of heights) {
      offsets.push(total);
      total += h;
    }
    return { heights, offsets, total };
  }, [gap, pageSizes, pages, readerWidth]);

  // Sync local reading progress into readingHistory so local series appear in Continue Reading.
  useEffect(() => {
    if (!entry || pages.length === 0) return;
    const timer = setTimeout(() => {
      recordReading({
        pornhwaId: entry.mappedSeries?.id ?? 0,
        // Always the local slug, so Continue Reading reopens this file, not the online reader.
        slug: localHistorySlug(entry.id),
        seriesTitle: entry.mappedSeries?.title ?? entry.title,
        coverImage: entry.mappedSeries?.coverImage ?? entry.coverUri,
        chapter: entry.chapterNumber,
        chapterTitle: `Ch. ${entry.chapterNumber}`,
        page: currentPage,
        pageCount: pages.length,
        finished: currentPage >= Math.max(0, pages.length - 1),
        nextChapter: nextEntry?.chapterNumber ?? null,
      });
    }, 450);
    return () => clearTimeout(timer);
  }, [currentPage, entry, nextEntry?.chapterNumber, pages.length, recordReading]);

  useEffect(() => {
    if (didInitialScrollRef.current || savedPage <= 0 || pages.length === 0) return;
    didInitialScrollRef.current = true;
    const timer = setTimeout(() => {
      if (isPaged) {
        listRef.current?.scrollToIndex({ index: savedPage, animated: false });
      } else {
        const offset = layout.offsets[savedPage] ?? 0;
        listRef.current?.scrollToOffset({ offset, animated: false });
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [isPaged, layout.offsets, pages.length, savedPage]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (isPaged) {
        const x = event.nativeEvent.contentOffset.x;
        const idx = width > 0 ? Math.round(x / width) : 0;
        setCurrentPage(Math.max(0, Math.min(pages.length - 1, idx)));
        return;
      }
      const y = event.nativeEvent.contentOffset.y;
      scrollY.current = y;
      setCurrentPage(pageIndexAt(layout.offsets, y + height * 0.35));
    },
    [height, isPaged, layout.offsets, pages.length, width],
  );

  const handleSeek = useCallback(
    (index: number) => {
      if (isPaged) {
        listRef.current?.scrollToIndex({ index, animated: false });
        setCurrentPage(index);
        return;
      }
      const offset = layout.offsets[index] ?? 0;
      listRef.current?.scrollToOffset({ offset, animated: false });
      setCurrentPage(index);
    },
    [isPaged, layout.offsets],
  );

  const scrollByScreen = useCallback(
    (direction: 1 | -1) => {
      // While zoomed, one screen covers less of the list.
      const distance = (height * TAP_SCROLL) / Math.max(1, zoomScale);
      const next = Math.max(0, scrollY.current + direction * distance);
      listRef.current?.scrollToOffset({ offset: next, animated: true });
    },
    [height, zoomScale],
  );

  const { autoScrolling, pauseAutoScroll, toggleAutoScroll } = useAutoScroll({
    listRef,
    scrollY,
    speed: settings.autoScrollSpeed,
    maxOffset: Math.max(0, layout.total - height * 0.6),
    available: !isPaged && pages.length > 0,
  });

  useEffect(() => {
    pauseAutoScroll();
  }, [id, pauseAutoScroll]);

  const handleTap = useCallback(
    (_x: number, y: number) => {
      if (autoScrolling) {
        pauseAutoScroll();
        return;
      }
      if (isPaged || !settings.tapZones) {
        setHudVisible((prev) => !prev);
        return;
      }
      if (y < height * TAP_ZONE) scrollByScreen(-1);
      else if (y > height * (1 - TAP_ZONE)) scrollByScreen(1);
      else setHudVisible((prev) => !prev);
    },
    [autoScrolling, height, isPaged, pauseAutoScroll, scrollByScreen, settings.tapZones],
  );

  const goToNextEntry = useCallback(() => {
    if (nextEntry) router.replace(`/local-read/${nextEntry.id}` as never);
  }, [nextEntry, router]);

  const handleVolumeKey = useCallback(
    (direction: 'up' | 'down') => {
      const forward = direction === 'down';
      pauseAutoScroll();
      if (isPaged) {
        const target = currentPage + (forward ? 1 : -1);
        if (target >= pages.length) goToNextEntry();
        else if (target >= 0) listRef.current?.scrollToIndex({ index: target, animated: true });
        return;
      }
      const atEnd = scrollY.current + height >= layout.total - 40;
      if (forward && atEnd) goToNextEntry();
      else scrollByScreen(forward ? 1 : -1);
    },
    [currentPage, goToNextEntry, height, isPaged, layout.total, pages.length, pauseAutoScroll, scrollByScreen],
  );

  useVolumeKeys(settings.volumeKeys && Boolean(entry), handleVolumeKey);

  if (!entry) {
    return (
      <View className="flex-1 items-center justify-center bg-black p-xl">
        <EmptyState
          title="Local item not found"
          description="This CBZ or image folder is no longer in your local library."
          actionLabel="Go back"
          onAction={goBack}
        />
      </View>
    );
  }

  const pageCount = pages.length;

  return (
    <View className="flex-1 bg-black">
      <StatusBar style="light" hidden={!hudVisible} />

      <ZoomableReader
        mode={isPaged ? 'paged' : 'webtoon'}
        width={width}
        height={height}
        onSingleTap={handleTap}
        onZoomChange={setZoomScale}
        resetKey={id}
      >
      <FlatList
        ref={listRef}
        key={isPaged ? 'local-paged' : 'local-webtoon'}
        data={pages}
        horizontal={isPaged}
        pagingEnabled={isPaged}
        keyExtractor={(item) => String(item.ordinal)}
        onScroll={handleScroll}
        onScrollBeginDrag={pauseAutoScroll}
        scrollEnabled={!(isPaged && zoomed)}
        contentContainerStyle={
          !isPaged && zoomed
            ? // Zoom is anchored at the top, so add room to reach the last page.
              { paddingBottom: Math.round(height * (1 - 1 / zoomScale)) }
            : undefined
        }
        scrollEventThrottle={100}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_data, index) =>
          isPaged
            ? { length: width, offset: width * index, index }
            : {
                length: layout.heights[index] ?? 0,
                offset: layout.offsets[index] ?? 0,
                index,
              }
        }
        renderItem={({ item, index }) => {
          if (isPaged) {
            return (
              <View
                accessible
                accessibilityLabel={`Page ${index + 1} of ${pages.length}`}
                accessibilityActions={[{ name: 'activate' }]}
                onAccessibilityAction={() => setHudVisible((prev) => !prev)}
                style={{ width, height }}
                className="items-center justify-center bg-black"
              >
                {item.uri ? (
                  <Image
                    source={{ uri: item.uri }}
                    contentFit="contain"
                    style={{ width, height }}
                  />
                ) : (
                  <View className="items-center justify-center bg-surface" style={{ width, height }}>
                    {extractError ? (
                      <Text className="px-lg text-center text-caption text-destructive">
                        {extractError}
                      </Text>
                    ) : (
                      <ActivityIndicator color={colors.primary} />
                    )}
                  </View>
                )}
              </View>
            );
          }

          const itemHeight = (layout.heights[index] ?? Math.round(readerWidth * 1.5)) - gap;
          return (
            <View
              accessible
              accessibilityLabel={`Page ${index + 1} of ${pages.length}`}
              accessibilityActions={[{ name: 'activate' }]}
              onAccessibilityAction={() => setHudVisible((prev) => !prev)}
              style={{ width: readerWidth, marginBottom: gap, alignSelf: 'center' }}
            >
              {item.uri ? (
                <Image
                  source={{ uri: item.uri }}
                  contentFit="contain"
                  onLoad={(e) => {
                    const nw = e.source?.width ?? 0;
                    const nh = e.source?.height ?? 0;
                    if (nw > 0 && nh > 0) {
                      setPageSizes((prev) => {
                        const cur = prev[item.ordinal];
                        if (cur && cur.width === nw && cur.height === nh) return prev;
                        return { ...prev, [item.ordinal]: { width: nw, height: nh } };
                      });
                    }
                  }}
                  style={{ width: readerWidth, height: itemHeight }}
                />
              ) : (
                <View
                  className="items-center justify-center bg-surface"
                  style={{ width: readerWidth, height: itemHeight }}
                >
                  {extractError ? (
                    <Text className="px-lg text-center text-caption text-destructive">
                      {extractError}
                    </Text>
                  ) : (
                    <ActivityIndicator color={colors.primary} />
                  )}
                </View>
              )}
            </View>
          );
        }}
      />
      </ZoomableReader>

      {settings.dim > 0 ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 bg-black"
          style={{ opacity: Math.min(0.7, settings.dim) }}
        />
      ) : null}

      {hudVisible ? (
        <>
          <View
            style={{ paddingTop: Math.max(insets.top, 16) }}
            className="absolute inset-x-0 top-0 z-50 flex-row items-center gap-xs border-b border-border/30 bg-background/90 px-md pb-sm"
          >
            <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />
            <View className="flex-1">
              <Text className="font-inter-semibold text-body text-foreground" numberOfLines={1}>
                {entry.mappedSeries?.title ?? entry.title}
              </Text>
              <Text className="text-caption text-muted">
                Ch. {entry.chapterNumber} · Local {entry.sourceType.toUpperCase()}
              </Text>
            </View>
            <IconButton
              icon={LayoutGrid}
              accessibilityLabel="View chapter pages"
              onPress={() => setShowPages(true)}
              disabled={pageCount === 0}
            />
            {entry.mappedSeries ? (
              <IconButton
                icon={Link2}
                accessibilityLabel="Open mapped series"
                onPress={() => router.push(`/series/${entry.mappedSeries!.slug}`)}
              />
            ) : null}
            <IconButton
              icon={SlidersHorizontal}
              accessibilityLabel="Reader settings"
              onPress={() => setShowSettings(true)}
            />
          </View>

          <View
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            className="absolute inset-x-0 bottom-0 z-50 gap-xs border-t border-border/30 bg-background/90 px-lg pt-sm"
          >
            <View className="flex-row items-center gap-md">
              <Text className="w-16 font-inter-semibold text-caption text-foreground">
                {pageCount > 0 ? `${currentPage + 1} / ${pageCount}` : '0 pages'}
              </Text>
              <PageScrubber page={currentPage} total={pageCount} onSeek={handleSeek} />
              {!isPaged ? (
                <IconButton
                  icon={autoScrolling ? Pause : Play}
                  accessibilityLabel={autoScrolling ? 'Pause auto-scroll' : 'Start auto-scroll'}
                  onPress={() => {
                    if (!autoScrolling) setHudVisible(false);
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
                disabled={!prevEntry}
                onPress={() => prevEntry && router.replace(`/local-read/${prevEntry.id}` as never)}
              />
              <Text className="font-inter-bold text-caption text-foreground">
                Ch. {entry.chapterNumber}
              </Text>
              <Button
                label="Next"
                size="sm"
                variant="outline"
                trailingIcon={ChevronRight}
                disabled={!nextEntry}
                onPress={goToNextEntry}
              />
            </View>
          </View>
        </>
      ) : null}

      <ReaderSettingsSheet visible={showSettings} onClose={() => setShowSettings(false)} />
      <PageGridModal
        visible={showPages}
        pages={pages.map((p) => ({ uri: p.uri, ordinal: p.ordinal }))}
        currentPage={currentPage}
        onSelectPage={handleSeek}
        onClose={() => setShowPages(false)}
      />
    </View>
  );
}
