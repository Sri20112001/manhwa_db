import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useRouter } from 'expo-router';

import type { GalleryPanel, GallerySort } from '@manhwa/api/endpoints/gallery';
import {
  galleryLocationLabel,
  gallerySupported,
  saveGalleryPanelsToLibrary,
} from '@manhwa/logic/downloads';
import { useGallery } from '@manhwa/logic/hooks/useGallery';
import { useRootStore } from '@manhwa/logic/store';
import { SITE_BASE_URL } from '@manhwa/shared/constants/config';
import { IS_GALLERY_APP } from '@manhwa/shared/constants/variant';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { GalleryGrid } from '@manhwa/ui/components/cover/GalleryGrid';
import { GalleryViewer } from '@manhwa/ui/components/domain/GalleryViewer';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { ArrowLeft, Download, ExternalLink, Heart, Moon, Search, Sun, X } from '@manhwa/ui/icons';
import { useThemeColors, useThemeMode } from '@manhwa/ui/theme/ThemeProvider';

const SORTS: { label: string; value: GallerySort }[] = [
  { label: 'For you', value: 'newest' },
  { label: 'Popular', value: 'popular_all' },
  { label: 'Archive', value: 'oldest' },
];

const THEME_CYCLE: ('dark' | 'amoled' | 'light')[] = ['dark', 'amoled', 'light'];

export interface GalleryScreenProps {
  initialPornhwaId?: number;
  initialPornhwaTitle?: string;
  initialCharacterId?: number;
  initialCharacterName?: string;
}

export function GalleryScreen({
  initialPornhwaId,
  initialPornhwaTitle,
  initialCharacterId,
  initialCharacterName,
}: GalleryScreenProps) {
  const router = useRouter();
  const colors = useThemeColors();
  const themeMode = useThemeMode();
  const { openSeriesInfo, openChapter } = useCrossAppNav();

  const favoritePanels = useRootStore((state) => state.favoritePanels);
  const toggleFavoritePanel = useRootStore((state) => state.toggleFavoritePanel);
  const addFavoritePanels = useRootStore((state) => state.addFavoritePanels);
  const setThemeMode = useRootStore((state) => state.setThemeMode);
  const pushToast = useRootStore((state) => state.pushToast);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<GallerySort>('newest');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [barVisible, setBarVisible] = useState(true);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [batchSaving, setBatchSaving] = useState(false);

  const [pornhwaId, setPornhwaId] = useState<number | undefined>(initialPornhwaId);
  const [pornhwaTitle, setPornhwaTitle] = useState<string | undefined>(initialPornhwaTitle);
  const [characterId, setCharacterId] = useState<number | undefined>(initialCharacterId);
  const [characterName, setCharacterName] = useState<string | undefined>(initialCharacterName);

  const lastScrollY = useRef(0);

  const filters = useMemo(
    () => ({
      pornhwaIds: pornhwaId ? [pornhwaId] : undefined,
      characterIds: characterId ? [characterId] : undefined,
    }),
    [pornhwaId, characterId],
  );

  const {
    panels,
    isPending,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isRefetching,
  } = useGallery(search, sort, filters);

  const favoriteIds = useMemo(
    () => new Set(favoritePanels.map((panel) => panel.id)),
    [favoritePanels],
  );

  const visiblePanels = useMemo(() => {
    if (!showSavedOnly) return panels;
    const query = search.trim().toLowerCase();
    return favoritePanels.filter((panel) => {
      if (pornhwaId && panel.pornhwa_id !== pornhwaId) return false;
      if (!query) return true;
      return (
        (panel.pornhwa_title?.toLowerCase().includes(query) ?? false) ||
        (panel.title?.toLowerCase().includes(query) ?? false) ||
        (panel.uploader_username?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [showSavedOnly, panels, favoritePanels, search, pornhwaId]);

  const selectionMode = selectedIds.size > 0;

  const submitSearch = () => setSearch(searchInput.trim());

  const clearSearch = () => {
    setSearchInput('');
    setSearch('');
  };

  const clearTargetFilter = () => {
    setPornhwaId(undefined);
    setPornhwaTitle(undefined);
    setCharacterId(undefined);
    setCharacterName(undefined);
  };

  const handleFilterSeries = useCallback((id: number, title: string | null) => {
    setShowSavedOnly(false);
    setCharacterId(undefined);
    setCharacterName(undefined);
    setPornhwaId(id);
    setPornhwaTitle(title ?? undefined);
    setBarVisible(true);
  }, []);

  const cycleTheme = () => {
    const currentIdx = THEME_CYCLE.indexOf(themeMode);
    const next = THEME_CYCLE[(currentIdx + 1) % THEME_CYCLE.length] ?? 'dark';
    setThemeMode(next);
  };

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (selectionMode || searchInput.length > 0) return;
      const y = event.nativeEvent.contentOffset.y;
      const delta = y - lastScrollY.current;
      if (y <= 12) {
        if (!barVisible) setBarVisible(true);
      } else if (delta > 18 && y > 64 && barVisible) {
        setBarVisible(false);
      } else if (delta < -18 && !barVisible) {
        setBarVisible(true);
      }
      lastScrollY.current = y;
    },
    [barVisible, selectionMode, searchInput.length],
  );

  const toggleSelectPanel = useCallback((panel: GalleryPanel) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(panel.id)) next.delete(panel.id);
      else next.add(panel.id);
      return next;
    });
  }, []);

  const handlePressPanel = useCallback(
    (panel: GalleryPanel) => {
      if (selectionMode) {
        toggleSelectPanel(panel);
        return;
      }
      const index = visiblePanels.findIndex((item) => item.id === panel.id);
      setViewerIndex(index >= 0 ? index : 0);
    },
    [selectionMode, toggleSelectPanel, visiblePanels],
  );

  const handleSaveSingle = useCallback(
    async (panel: GalleryPanel) => {
      const result = await saveGalleryPanelsToLibrary([panel]);
      if (result.saved > 0) {
        pushToast(`Saved to ${galleryLocationLabel()}`, 'success');
      } else {
        pushToast('Could not save image', 'error');
      }
    },
    [pushToast],
  );

  const handleBatchSave = async () => {
    if (batchSaving) return;
    const targets = visiblePanels.filter((panel) => selectedIds.has(panel.id));
    if (targets.length === 0) return;
    setBatchSaving(true);
    try {
      const result = await saveGalleryPanelsToLibrary(targets);
      if (result.saved > 0) {
        pushToast(`Saved ${result.saved} to ${galleryLocationLabel()}`, 'success');
      } else {
        pushToast('Could not save selected images', 'error');
      }
      setSelectedIds(new Set());
    } finally {
      setBatchSaving(false);
    }
  };

  const handleBatchFavorite = () => {
    const targets = visiblePanels.filter((panel) => selectedIds.has(panel.id));
    if (targets.length === 0) return;
    addFavoritePanels(targets);
    pushToast(`Saved ${targets.length} to favorites`, 'success');
    setSelectedIds(new Set());
  };

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const placeholder = characterName
    ? `Search ${characterName}...`
    : pornhwaTitle
      ? `Search ${pornhwaTitle}...`
      : 'Search artwork...';

  return (
    <Screen edges={IS_GALLERY_APP ? ['top', 'bottom'] : ['top']}>
      {barVisible ? (
        <View className="gap-xs border-b border-border/60 bg-background px-md pb-xs pt-sm">
          <View className="flex-row items-center gap-xs">
            {router.canGoBack() ? (
              <IconButton icon={ArrowLeft} accessibilityLabel="Go back" onPress={goBack} />
            ) : null}

            <View className="h-10 flex-1 flex-row items-center gap-sm rounded-full bg-card px-md">
              <Search size={16} color={colors.muted} />
              <TextInput
                value={searchInput}
                onChangeText={setSearchInput}
                onSubmitEditing={submitSearch}
                returnKeyType="search"
                placeholder={placeholder}
                placeholderTextColor={colors.muted}
                accessibilityLabel="Search gallery"
                className="flex-1 font-sans text-callout text-foreground"
              />
              {searchInput ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={clearSearch}
                  hitSlop={8}
                >
                  <X size={15} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>

            <IconButton
              icon={Heart}
              variant={showSavedOnly ? 'primary-soft' : 'plain'}
              fill={showSavedOnly ? colors.primary : 'transparent'}
              badge={favoritePanels.length > 0 ? favoritePanels.length : undefined}
              accessibilityLabel={showSavedOnly ? 'Show feed' : 'Show saved'}
              onPress={() => setShowSavedOnly((prev) => !prev)}
            />

            {IS_GALLERY_APP ? (
              <IconButton
                icon={themeMode === 'light' ? Sun : Moon}
                accessibilityLabel="Switch theme"
                onPress={cycleTheme}
              />
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 16, paddingHorizontal: 4, alignItems: 'center' }}
          >
            {SORTS.map((option) => {
              const active = !showSavedOnly && sort === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    setShowSavedOnly(false);
                    setSort(option.value);
                  }}
                  className="py-1.5"
                >
                  <Text
                    className={`font-inter-semibold text-callout ${
                      active ? 'text-foreground' : 'text-muted'
                    }`}
                  >
                    {option.label}
                  </Text>
                  <View
                    className={`mt-1 h-0.5 rounded-full ${
                      active ? 'bg-primary' : 'bg-transparent'
                    }`}
                  />
                </Pressable>
              );
            })}

            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: showSavedOnly }}
              onPress={() => setShowSavedOnly((prev) => !prev)}
              className="py-1.5"
            >
              <Text
                className={`font-inter-semibold text-callout ${
                  showSavedOnly ? 'text-foreground' : 'text-muted'
                }`}
              >
                Saved
              </Text>
              <View
                className={`mt-1 h-0.5 rounded-full ${
                  showSavedOnly ? 'bg-primary' : 'bg-transparent'
                }`}
              />
            </Pressable>

            {(pornhwaId || characterId) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear filter"
                onPress={clearTargetFilter}
                className="flex-row items-center gap-1 rounded-full bg-primary-soft px-sm py-1"
              >
                <Text className="font-inter-semibold text-micro text-primary">
                  {characterName ?? pornhwaTitle ?? `#${characterId ?? pornhwaId}`}
                </Text>
                <X size={12} color={colors.primary} />
              </Pressable>
            )}
          </ScrollView>
        </View>
      ) : null}

      {!showSavedOnly && isError && panels.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            title="Could not load gallery"
            description={error?.message ?? 'Pull down or tap retry.'}
            onRetry={refetch}
          />
          {Platform.OS === 'web' && (
            <View className="mt-md w-full max-w-xs">
              <Button
                label="Open on web"
                variant="secondary"
                icon={ExternalLink}
                onPress={() => void Linking.openURL(`${SITE_BASE_URL}/gallery`)}
                fullWidth
              />
            </View>
          )}
        </View>
      ) : (
        <GalleryGrid
          panels={visiblePanels}
          favoriteIds={favoriteIds}
          selectionMode={selectionMode}
          selectedIds={selectedIds}
          onPressPanel={handlePressPanel}
          onLongPressPanel={toggleSelectPanel}
          onScroll={handleScroll}
          onEndReached={() => {
            if (!showSavedOnly && hasNextPage && !isFetchingNextPage) {
              void fetchNextPage();
            }
          }}
          isPending={!showSavedOnly && isPending}
          isFetchingNextPage={!showSavedOnly && isFetchingNextPage}
          refreshing={!showSavedOnly && isRefetching && panels.length > 0}
          onRefresh={showSavedOnly ? undefined : refetch}
          emptyTitle={showSavedOnly ? 'No saved artwork' : undefined}
          emptyDescription={
            showSavedOnly ? 'Tap the heart on any image to save it here.' : undefined
          }
        />
      )}

      {selectionMode ? (
        <View className="absolute inset-x-lg bottom-lg flex-row items-center gap-sm rounded-2xl border border-border bg-elevated px-md py-sm">
          <Text className="flex-1 font-inter-semibold text-callout text-foreground">
            {selectedIds.size} selected
          </Text>
          <Button
            label="Save"
            size="sm"
            variant="secondary"
            icon={Heart}
            onPress={handleBatchFavorite}
          />
          {gallerySupported ? (
            batchSaving ? (
              <View className="px-md">
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : (
              <Button
                label="Download"
                size="sm"
                icon={Download}
                onPress={() => void handleBatchSave()}
              />
            )
          ) : null}
          <IconButton
            icon={X}
            accessibilityLabel="Cancel selection"
            onPress={() => setSelectedIds(new Set())}
          />
        </View>
      ) : null}

      <GalleryViewer
        panels={visiblePanels}
        initialIndex={viewerIndex ?? 0}
        visible={viewerIndex !== null}
        onClose={() => setViewerIndex(null)}
        onOpenSeries={openSeriesInfo}
        onOpenChapter={openChapter}
        onFilterSeries={handleFilterSeries}
        onSavePanel={handleSaveSingle}
        canSaveToPhone={gallerySupported}
        favoriteIds={favoriteIds}
        onToggleFavorite={toggleFavoritePanel}
        onReachEnd={() => {
          if (!showSavedOnly && hasNextPage && !isFetchingNextPage) {
            void fetchNextPage();
          }
        }}
      />
    </Screen>
  );
}
