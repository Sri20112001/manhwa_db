import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import {
  ArrowLeft,
  Bookmark,
  Layers,
  List as ListIcon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from '@manhwa/ui/icons';

import { useBookmarks } from '@manhwa/logic/hooks/useBookmarks';
import { chapterCoverKey, pickAndSaveChapterCover } from '@manhwa/logic/localLibrary/customCover';
import { useRootStore } from '@manhwa/logic/store';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import {
  BOOKMARK_SORT_LABEL,
  DEFAULT_BOOKMARK_FILTERS,
  type BookmarkFilters,
  type BookmarkSort,
} from '@manhwa/shared/types/filters';
import type { ChapterBookmark } from '@manhwa/shared/types/models';
import { BookmarkRow } from '@manhwa/ui/components/domain/BookmarkRow';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Input } from '@manhwa/ui/components/primitives/Input';
import { Sheet } from '@manhwa/ui/components/primitives/Sheet';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { iconTokens } from '@manhwa/ui/theme/tokens';

const SORT_OPTIONS: BookmarkSort[] = ['recent', 'oldest', 'series', 'chapter_asc', 'chapter_desc'];

function toggleDraftValue(values: string[], value: string): string[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

export function BookmarksScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { height: windowHeight } = useWindowDimensions();
  const { goBack } = useSafeBack('/(tabs)/library');
  const pushToast = useRootStore((state) => state.pushToast);
  const {
    visibleBookmarks,
    total,
    favoritesCount,
    seriesOptions,
    tagOptions,
    sort,
    viewMode,
    collection,
    favoriteIds,
    customCovers,
    filters,
    activeFilterCount,
    setSort,
    setViewMode,
    setCollection,
    toggleFavorite,
    patchFilters,
    toggleSeriesFilter,
    toggleTagFilter,
    resetFilters,
    removeBookmark,
  } = useBookmarks();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [draftSort, setDraftSort] = useState<BookmarkSort>(sort);
  const [draftFilters, setDraftFilters] = useState<BookmarkFilters>(filters);

  const seriesTitleMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const opt of seriesOptions) {
      map.set(opt.slug, opt.title);
    }
    return map;
  }, [seriesOptions]);

  const hasActiveFilters = activeFilterCount > 0;

  const openSheet = () => {
    setDraftSort(sort);
    setDraftFilters({
      query: filters.query,
      series: [...filters.series],
      tags: [...filters.tags],
    });
    setSheetOpen(true);
  };

  const applySheet = () => {
    patchFilters(draftFilters);
    setSort(draftSort);
    setSheetOpen(false);
  };

  const handleReset = () => {
    setDraftFilters({ ...DEFAULT_BOOKMARK_FILTERS });
    setDraftSort('recent');
  };

  const seriesGroups = useMemo(() => {
    const groups = new Map<
      string,
      { slug: string; title: string; cover: string | null; items: ChapterBookmark[] }
    >();
    for (const b of visibleBookmarks) {
      const existing = groups.get(b.slug);
      if (existing) {
        existing.items.push(b);
      } else {
        groups.set(b.slug, {
          slug: b.slug,
          title: b.seriesTitle,
          cover: b.coverImage,
          items: [b],
        });
      }
    }
    return Array.from(groups.values());
  }, [visibleBookmarks]);

  const handlePickCover = async (b: ChapterBookmark) => {
    const uri = await pickAndSaveChapterCover(b.slug, b.chapterStart);
    if (uri) pushToast('Chapter thumbnail updated', 'success');
  };

  const openChapterFromRow = (b: ChapterBookmark) => {
    const pageQuery = b.page !== undefined ? `page=${b.page}` : '';
    if (viewMode === 'flat') {
      const playlist = collection === 'favorites' ? 'favorites' : 'bookmarks';
      const qs = pageQuery ? `?playlist=${playlist}&${pageQuery}` : `?playlist=${playlist}`;
      router.push(`/read/${encodeURIComponent(b.slug)}/${b.chapterStart}${qs}` as never);
    } else {
      const qs = pageQuery ? `?${pageQuery}` : '';
      router.push(`/read/${encodeURIComponent(b.slug)}/${b.chapterStart}${qs}` as never);
    }
  };

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title="Bookmarks"
        right={
          <View className="flex-row items-center gap-xs">
            <IconButton
              icon={viewMode === 'series' ? Layers : ListIcon}
              accessibilityLabel={
                viewMode === 'series' ? 'Switch to flat view' : 'Switch to series view'
              }
              onPress={() => setViewMode(viewMode === 'series' ? 'flat' : 'series')}
            />
            <IconButton
              icon={SlidersHorizontal}
              accessibilityLabel={`Sort and filter bookmarks${
                activeFilterCount > 0 ? `, ${activeFilterCount} active` : ''
              }`}
              badge={activeFilterCount > 0 ? activeFilterCount : undefined}
              onPress={openSheet}
            />
          </View>
        }
      />

      {/* Segmented Collection Bar & Search */}
      <View className="gap-sm border-b border-border/60 px-lg py-sm">
        <View className="flex-row items-center gap-xs">
          <View className="flex-1 flex-row rounded-lg border border-border bg-surface p-0.5">
            <Pressable
              accessibilityRole="button"
              onPress={() => setCollection('all')}
              className={`flex-1 items-center rounded-md py-1.5 ${
                collection === 'all' ? 'bg-card' : ''
              }`}
            >
              <Text
                className={`font-inter-semibold text-caption ${
                  collection === 'all' ? 'text-foreground' : 'text-muted'
                }`}
              >
                All ({total})
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setCollection('favorites')}
              className={`flex-1 items-center rounded-md py-1.5 ${
                collection === 'favorites' ? 'bg-card' : ''
              }`}
            >
              <Text
                className={`font-inter-semibold text-caption ${
                  collection === 'favorites' ? 'text-foreground' : 'text-muted'
                }`}
              >
                Favorites ({favoritesCount})
              </Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => setViewMode(viewMode === 'series' ? 'flat' : 'series')}
            className="rounded-lg border border-border bg-card px-md py-2 active:bg-elevated"
          >
            <Text className="font-inter-semibold text-micro text-primary">
              {viewMode === 'series' ? 'By Series' : 'Flat'}
            </Text>
          </Pressable>
        </View>

        <Input
          leadingIcon={Search}
          value={filters.query}
          onChangeText={(query) => patchFilters({ query })}
          placeholder="Search series, chapters, tags…"
          accessibilityLabel="Search bookmarked chapters"
          autoCorrect={false}
          returnKeyType="search"
          trailing={
            filters.query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search text"
                hitSlop={8}
                onPress={() => patchFilters({ query: '' })}
              >
                <X size={16} strokeWidth={iconTokens.stroke} color={colors.muted} />
              </Pressable>
            ) : null
          }
        />
      </View>

      {/* Active Filters Row (if any active filters) */}
      {hasActiveFilters && (
        <View className="border-b border-border/40 py-xs bg-card/40">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="flex-row items-center gap-xs px-lg"
          >
            <Text className="mr-xs text-overline font-inter-semibold text-muted">FILTERS:</Text>

            {filters.query.trim().length > 0 ? (
              <Chip
                label={`"${filters.query.trim()}"`}
                tone="primary"
                onRemove={() => patchFilters({ query: '' })}
              />
            ) : null}

            {filters.series.map((slug) => (
              <Chip
                key={slug}
                label={seriesTitleMap.get(slug) ?? slug}
                tone="primary"
                onRemove={() => toggleSeriesFilter(slug)}
              />
            ))}

            {filters.tags.map((tag) => (
              <Chip
                key={tag}
                label={tag}
                tone="primary"
                onRemove={() => toggleTagFilter(tag)}
              />
            ))}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reset all filters"
              hitSlop={8}
              onPress={resetFilters}
              className="ml-xs rounded-full px-2 py-1 active:opacity-70"
            >
              <Text className="text-caption font-inter-medium text-foreground underline">Clear all</Text>
            </Pressable>
          </ScrollView>
        </View>
      )}

      {/* Results Header Summary */}
      <View className="flex-row items-center justify-between px-lg py-sm">
        <Text className="text-caption text-muted">
          {visibleBookmarks.length} of {total} chapter{total === 1 ? '' : 's'}
        </Text>
        <Text className="font-inter-medium text-caption text-muted">
          {BOOKMARK_SORT_LABEL[sort]}
        </Text>
      </View>

      {viewMode === 'series' ? (
        <FlashList
          data={seriesGroups}
          keyExtractor={(group) => group.slug}
          contentContainerStyle={{ paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item: group }) => (
            <View className="mx-lg mb-md overflow-hidden rounded-lg border border-border bg-card">
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/series/${encodeURIComponent(group.slug)}` as never)}
                className="flex-row items-center gap-sm border-b border-border/60 bg-surface/60 px-md py-sm active:opacity-80"
              >
                <CoverThumb uri={group.cover} width={34} height={48} />
                <View className="flex-1">
                  <Text className="font-inter-bold text-body text-foreground" numberOfLines={1}>
                    {group.title}
                  </Text>
                  <Text className="font-inter text-micro text-muted">
                    {group.items.length} {group.items.length === 1 ? 'chapter' : 'chapters'}
                  </Text>
                </View>
              </Pressable>
              {group.items.map((b) => (
                <BookmarkRow
                  key={b.id}
                  bookmark={b}
                  customCoverUri={customCovers[chapterCoverKey(b.slug, b.chapterStart)]}
                  isFavorite={favoriteIds.has(b.id)}
                  onPress={() => openChapterFromRow(b)}
                  onToggleFavorite={() => toggleFavorite(b)}
                  onPickCustomCover={() => void handlePickCover(b)}
                  onRemove={() => removeBookmark(b)}
                />
              ))}
            </View>
          )}
          ListEmptyComponent={
            total === 0 ? (
              <EmptyState
                icon={Bookmark}
                title="No bookmarked chapters"
                description="Tap the bookmark icon on any chapter or scene to save it here for later."
              />
            ) : (
              <EmptyState
                icon={Search}
                title="No matching chapters"
                description="Try a different search term or switch between Bookmarks and Favorites."
                actionLabel="Clear filters"
                onAction={resetFilters}
              />
            )
          }
        />
      ) : (
        <FlashList
          data={visibleBookmarks}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <BookmarkRow
              bookmark={item}
              customCoverUri={customCovers[chapterCoverKey(item.slug, item.chapterStart)]}
              isFavorite={favoriteIds.has(item.id)}
              onPress={() => openChapterFromRow(item)}
              onToggleFavorite={() => toggleFavorite(item)}
              onPickCustomCover={() => void handlePickCover(item)}
              onRemove={() => removeBookmark(item)}
            />
          )}
          contentContainerStyle={{ paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            total === 0 ? (
              <EmptyState
                icon={Bookmark}
                title="No bookmarked chapters"
                description="Tap the bookmark icon on any chapter or scene to save it here for later."
              />
            ) : (
              <EmptyState
                icon={Search}
                title="No matching chapters"
                description="Try a different search term or switch between Bookmarks and Favorites."
                actionLabel="Clear filters"
                onAction={resetFilters}
              />
            )
          }
        />
      )}

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        accessibilityLabel="Bookmark sort and filter options"
      >
        <View className="flex-row items-center justify-between px-lg pb-md">
          <Text className="font-inter-bold text-h2 text-foreground">Sort & Filter</Text>
          <IconButton
            icon={RotateCcw}
            accessibilityLabel="Reset sort and filters"
            onPress={handleReset}
            size={18}
          />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{ maxHeight: Math.max(240, Math.round(windowHeight * 0.45)) }}
          contentContainerClassName="gap-xl px-lg pb-lg"
        >
          <View className="gap-sm">
            <Text className="text-overline font-inter-semibold text-muted">SORT BY</Text>
            <View className="flex-row flex-wrap gap-sm">
              {SORT_OPTIONS.map((option) => (
                <Chip
                  key={option}
                  label={BOOKMARK_SORT_LABEL[option]}
                  active={draftSort === option}
                  onPress={() => setDraftSort(option)}
                />
              ))}
            </View>
          </View>

          {seriesOptions.length > 0 ? (
            <View className="gap-sm">
              <Text className="text-overline font-inter-semibold text-muted">SERIES</Text>
              <View className="flex-row flex-wrap gap-sm">
                {seriesOptions.map((option) => (
                  <Chip
                    key={option.slug}
                    label={`${option.title} (${option.count})`}
                    active={draftFilters.series.includes(option.slug)}
                    onPress={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        series: toggleDraftValue(prev.series, option.slug),
                      }))
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}

          {tagOptions.length > 0 ? (
            <View className="gap-sm">
              <Text className="text-overline font-inter-semibold text-muted">TAGS</Text>
              <View className="flex-row flex-wrap gap-sm">
                {tagOptions.map((option) => (
                  <Chip
                    key={option.tag}
                    label={`${option.tag} (${option.count})`}
                    active={draftFilters.tags.includes(option.tag)}
                    onPress={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        tags: toggleDraftValue(prev.tags, option.tag),
                      }))
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View className="flex-row gap-md border-t border-border px-lg pt-md">
          <View className="flex-1">
            <Button
              label="Cancel"
              variant="outline"
              fullWidth
              onPress={() => setSheetOpen(false)}
            />
          </View>
          <View className="flex-1">
            <Button label="Apply" variant="primary" fullWidth onPress={applySheet} />
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}
