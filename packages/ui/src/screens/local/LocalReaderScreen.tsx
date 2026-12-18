import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ensureLocalEntryPagesExtracted } from '@manhwa/logic/localLibrary/importer';
import { useLocalLibraryStore } from '@manhwa/logic/localLibrary/store';
import { useRootStore } from '@manhwa/logic/store';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { ArrowLeft, ChevronLeft, ChevronRight, Link2, SlidersHorizontal } from '@manhwa/ui/icons';
import { PageScrubber } from '@manhwa/ui/screens/reader/parts/PageScrubber';
import { ReaderSettingsSheet } from '@manhwa/ui/screens/reader/parts/ReaderSettingsSheet';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface LocalReaderScreenProps {
  id: string;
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

export function LocalReaderScreen({ id }: LocalReaderScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { goBack } = useSafeBack('/local');

  const itemsMap = useLocalLibraryStore((state) => state.items);
  const entry = itemsMap[id];
  const settings = useRootStore((state) => state.readerSettings);
  const colors = useThemeColors();

  const [hudVisible, setHudVisible] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const [extractError, setExtractError] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);
  const scrollY = useRef(0);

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

  const sequence = useMemo(() => {
    if (!entry) return [];
    const all = Object.values(itemsMap);
    if (entry.mappedSeries) {
      return all
        .filter((it) => it.mappedSeries?.slug === entry.mappedSeries?.slug)
        .sort((a, b) => a.chapterNumber - b.chapterNumber || a.importedAt - b.importedAt);
    }
    return all.sort((a, b) => a.importedAt - b.importedAt);
  }, [entry, itemsMap]);

  const currentIdx = sequence.findIndex((it) => it.id === id);
  const prevEntry = currentIdx > 0 ? sequence[currentIdx - 1] ?? null : null;
  const nextEntry =
    currentIdx >= 0 && currentIdx < sequence.length - 1 ? sequence[currentIdx + 1] ?? null : null;

  const pages = useMemo(() => entry?.pages ?? [], [entry]);
  const gap = settings.pageGap;

  const layout = useMemo(() => {
    const heights = pages.map((page) => {
      const h =
        page.width > 0 && page.height > 0
          ? Math.round((page.height / page.width) * width)
          : Math.round(width * 1.5);
      return h + gap;
    });
    const offsets: number[] = [];
    let total = 0;
    for (const h of heights) {
      offsets.push(total);
      total += h;
    }
    return { heights, offsets };
  }, [gap, pages, width]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      scrollY.current = y;
      setCurrentPage(pageIndexAt(layout.offsets, y + height * 0.35));
    },
    [height, layout.offsets],
  );

  const handleSeek = useCallback(
    (index: number) => {
      const offset = layout.offsets[index] ?? 0;
      listRef.current?.scrollToOffset({ offset, animated: false });
      setCurrentPage(index);
    },
    [layout.offsets],
  );

  const scrollByScreen = useCallback(
    (direction: 1 | -1) => {
      const next = Math.max(0, scrollY.current + direction * height * TAP_SCROLL);
      listRef.current?.scrollToOffset({ offset: next, animated: true });
    },
    [height],
  );

  const handlePageTap = useCallback(
    (event: GestureResponderEvent) => {
      if (!settings.tapZones) {
        setHudVisible((prev) => !prev);
        return;
      }
      const y = event.nativeEvent.pageY;
      if (y < height * TAP_ZONE) scrollByScreen(-1);
      else if (y > height * (1 - TAP_ZONE)) scrollByScreen(1);
      else setHudVisible((prev) => !prev);
    },
    [height, scrollByScreen, settings.tapZones],
  );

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

      <FlatList
        ref={listRef}
        data={pages}
        keyExtractor={(item) => String(item.ordinal)}
        onScroll={handleScroll}
        scrollEventThrottle={100}
        showsVerticalScrollIndicator={false}
        getItemLayout={(_data, index) => ({
          length: layout.heights[index] ?? 0,
          offset: layout.offsets[index] ?? 0,
          index,
        })}
        renderItem={({ item, index }) => {
          const itemHeight = (layout.heights[index] ?? Math.round(width * 1.5)) - gap;
          return (
            <Pressable onPress={handlePageTap} style={{ marginBottom: gap }}>
              {item.uri ? (
                <Image
                  source={{ uri: item.uri }}
                  contentFit="contain"
                  style={{ width, height: itemHeight }}
                />
              ) : (
                <View
                  className="items-center justify-center bg-surface"
                  style={{ width, height: itemHeight }}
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
            </Pressable>
          );
        }}
      />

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
                onPress={() => nextEntry && router.replace(`/local-read/${nextEntry.id}` as never)}
              />
            </View>
          </View>
        </>
      ) : null}

      <ReaderSettingsSheet visible={showSettings} onClose={() => setShowSettings(false)} />
    </View>
  );
}
