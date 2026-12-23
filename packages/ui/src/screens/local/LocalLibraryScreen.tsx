import { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter, useScrollToTop } from 'expo-router';

import {
  deleteLocalEntry,
  ensureLocalEntryPagesExtracted,
  importCbzArchive,
  importCbzFolder,
  importImageFolder,
  rescanWatchedFolders,
} from '@manhwa/logic/localLibrary/importer';
import { chapterCoverKey } from '@manhwa/logic/localLibrary/customCover';
import {
  compareLocalChapters,
  localIdFromHistorySlug,
  localSeriesKey,
} from '@manhwa/logic/localLibrary/series';
import { useLocalLibraryStore, type LocalEntry } from '@manhwa/logic/localLibrary/store';
import { useRootStore } from '@manhwa/logic/store';
import { confirmAction } from '@manhwa/shared/lib/confirm';
import { formatBytes } from '@manhwa/shared/lib/format';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { HoldToConfirmButton } from '@manhwa/ui/components/motion/HoldToConfirmButton';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { useTabBarScroll } from '@manhwa/ui/components/layout/TabBarVisibility';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Input } from '@manhwa/ui/components/primitives/Input';
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  Check,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  List as ListIcon,
  MoreVertical,
  Pencil,
  Play,
  Plus,
  RefreshCcw,
  Search,
  Settings,
  Trash2,
  X,
} from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

import { SeriesMapperModal } from './SeriesMapperModal';

type LocalSort = 'recent' | 'title' | 'chapters';

const SORT_LABELS: Record<LocalSort, string> = {
  recent: 'Recent',
  title: 'A–Z',
  chapters: 'Chapters',
};

interface EditTarget {
  ids: string[];
  title: string;
  chapterNumber?: number;
}

interface SeriesGroup {
  key: string;
  title: string;
  sourceType: 'cbz' | 'folder';
  coverUri: string | null;
  mappedSeries: LocalEntry['mappedSeries'];
  chapters: LocalEntry[];
  totalPages: number;
  totalBytes: number;
}

function findLatestLocalResume(
  readingHistory: ReturnType<typeof useRootStore.getState>['readingHistory'],
  itemsMap: Record<string, LocalEntry>,
) {
  for (const h of readingHistory) {
    const localId = localIdFromHistorySlug(h.slug);
    const entry = localId ? itemsMap[localId] : undefined;
    if (entry) return { history: h, entry };
  }
  return null;
}

export interface LocalLibraryScreenProps {
  isTab?: boolean;
}

export function LocalLibraryScreen({ isTab = false }: LocalLibraryScreenProps = {}) {
  const router = useRouter();
  const listRef = useRef<FlatList<SeriesGroup>>(null);
  useScrollToTop(listRef);
  const tabBar = useTabBarScroll();
  const colors = useThemeColors();
  const { goBack } = useSafeBack('/(tabs)/library');
  const pushToast = useRootStore((state) => state.pushToast);
  const readingHistory = useRootStore((state) => state.readingHistory);
  const viewMode = useRootStore((state) => state.libraryViewMode);
  const setLibraryViewMode = useRootStore((state) => state.setLibraryViewMode);

  const itemsMap = useLocalLibraryStore((state) => state.items);
  const mapToSeries = useLocalLibraryStore((state) => state.mapToSeries);
  const updateMetadata = useLocalLibraryStore((state) => state.updateMetadata);
  const watchedFolders = useLocalLibraryStore((state) => state.watchedFolders);
  const flatMode = useLocalLibraryStore((state) => state.flatMode);
  const setFlatMode = useLocalLibraryStore((state) => state.setFlatMode);
  const customCovers = useRootStore((state) => state.customChapterCovers);

  const [importing, setImporting] = useState<'cbz' | 'cbzFolder' | 'folder' | 'rescan' | null>(null);
  const [extractingKey, setExtractingKey] = useState<string | null>(null);
  const [mappingGroup, setMappingGroup] = useState<SeriesGroup | null>(null);
  const [optionsGroup, setOptionsGroup] = useState<SeriesGroup | null>(null);
  const [editingTarget, setEditingTarget] = useState<EditTarget | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editChapter, setEditChapter] = useState('');
  const [sortBy, setSortBy] = useState<LocalSort>('recent');
  const [menuOpen, setMenuOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [showContinueFab, setShowContinueFab] = useState(true);
  const lastScrollYRef = useRef(0);
  const selectMode = selectedKeys.size > 0;

  const handleListScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    tabBar.onScroll(event);
    const y = event.nativeEvent.contentOffset.y;
    if (y <= 12) {
      if (!showContinueFab) setShowContinueFab(true);
    } else if (y > lastScrollYRef.current + 8) {
      if (showContinueFab) setShowContinueFab(false);
    } else if (y < lastScrollYRef.current - 8) {
      if (!showContinueFab) setShowContinueFab(true);
    }
    lastScrollYRef.current = y;
  };

  const allEntries = useMemo(
    () => Object.values(itemsMap).sort((a, b) => b.importedAt - a.importedAt),
    [itemsMap],
  );

  const latestLocalResume = useMemo(
    () => findLatestLocalResume(readingHistory, itemsMap),
    [itemsMap, readingHistory],
  );

  const seriesGroups = useMemo<SeriesGroup[]>(() => {
    if (flatMode) {
      const flatGroups: SeriesGroup[] = allEntries.map((entry) => ({
        key: entry.id,
        title: entry.mappedSeries?.title ?? entry.title,
        sourceType: entry.sourceType,
        coverUri: entry.mappedSeries?.coverImage ?? entry.coverUri,
        mappedSeries: entry.mappedSeries,
        chapters: [entry],
        totalPages: entry.pageCount,
        totalBytes: entry.bytes || 0,
      }));
      return flatGroups.sort((a, b) => {
        if (sortBy === 'title') {
          return (
            a.title.localeCompare(b.title) ||
            a.chapters[0]!.chapterNumber - b.chapters[0]!.chapterNumber
          );
        }
        return b.chapters[0]!.importedAt - a.chapters[0]!.importedAt;
      });
    }

    const map = new Map<string, LocalEntry[]>();
    for (const entry of allEntries) {
      const key = localSeriesKey(entry);
      const list = map.get(key);
      if (list) list.push(entry);
      else map.set(key, [entry]);
    }
    const groups: SeriesGroup[] = [];
    for (const [key, list] of map.entries()) {
      const chapters = [...list].sort(compareLocalChapters);
      const first = chapters[0]!;
      const mappedSeries = chapters.find((c) => c.mappedSeries)?.mappedSeries ?? null;
      groups.push({
        key,
        title: mappedSeries?.title ?? first.title,
        sourceType: first.sourceType,
        coverUri: mappedSeries?.coverImage ?? first.coverUri,
        mappedSeries,
        chapters,
        totalPages: chapters.reduce((s, c) => s + c.pageCount, 0),
        totalBytes: chapters.reduce((s, c) => s + (c.bytes || 0), 0),
      });
    }
    const sorted = groups.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'chapters') return b.chapters.length - a.chapters.length;
      return (
        Math.max(...b.chapters.map((c) => c.importedAt)) -
        Math.max(...a.chapters.map((c) => c.importedAt))
      );
    });
    const q = searchQuery.trim().toLowerCase();
    return q
      ? sorted.filter(
          (g) =>
            g.title.toLowerCase().includes(q) ||
            (g.mappedSeries?.title.toLowerCase().includes(q) ?? false),
        )
      : sorted;
  }, [allEntries, flatMode, searchQuery, sortBy]);

  const toggleSelectKey = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleDeleteSelected = () => {
    const targets = seriesGroups.filter((g) => selectedKeys.has(g.key));
    if (targets.length === 0) return;
    const totalChapters = targets.reduce((sum, g) => sum + g.chapters.length, 0);
    confirmAction(
      {
        title: `Remove ${targets.length} selected`,
        message: `Delete ${totalChapters} ${totalChapters === 1 ? 'chapter' : 'chapters'} from InkShelf's local library? Your original files won't be touched.`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      () => {
        for (const group of targets) {
          for (const ch of group.chapters) {
            deleteLocalEntry(ch.id);
          }
        }
        setSelectedKeys(new Set());
        pushToast('Removed selected items', 'info');
      },
    );
  };

  const handleRescan = async () => {
    if (importing) return;
    setImporting('rescan');
    try {
      const res = await rescanWatchedFolders();
      pushToast(
        res.added > 0 ? `Added ${res.added} new archives` : 'Watched folders are up to date',
        res.added > 0 ? 'success' : 'info',
      );
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Rescan failed', 'error');
    } finally {
      setImporting(null);
    }
  };

  const handlePreExtractGroup = async (group: SeriesGroup) => {
    if (extractingKey) return;
    setExtractingKey(group.key);
    try {
      for (const ch of group.chapters) {
        await ensureLocalEntryPagesExtracted(ch.id);
      }
      pushToast(`Extracted ${group.title} for offline reading`, 'success');
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Extraction failed', 'error');
    } finally {
      setExtractingKey(null);
    }
  };

  const openEditModal = (target: EditTarget) => {
    setEditingTarget(target);
    setEditTitle(target.title);
    setEditChapter(target.chapterNumber !== undefined ? String(target.chapterNumber) : '');
  };

  const saveEditModal = () => {
    if (!editingTarget) return;
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    const parsedCh =
      editingTarget.chapterNumber !== undefined ? Number(editChapter) : undefined;
    for (const id of editingTarget.ids) {
      updateMetadata(id, {
        title: trimmed,
        ...(parsedCh !== undefined && Number.isFinite(parsedCh) ? { chapterNumber: parsedCh } : {}),
      });
    }
    setEditingTarget(null);
    pushToast('Updated local metadata', 'success');
  };

  const cycleSort = () => {
    setSortBy((prev) => (prev === 'recent' ? 'title' : prev === 'title' ? 'chapters' : 'recent'));
  };

  const handleClearAll = () => {
    if (allEntries.length === 0) return;
    confirmAction(
      {
        title: 'Clear local library',
        message: `Remove all ${allEntries.length} imported items from InkShelf? Your original files won't be touched.`,
        confirmLabel: 'Clear all',
        destructive: true,
      },
      () => {
        for (const entry of allEntries) {
          deleteLocalEntry(entry.id);
        }
        pushToast('Local library cleared', 'info');
      },
    );
  };

  const handleImportCbz = async () => {
    if (importing) return;
    setImporting('cbz');
    try {
      const created = await importCbzArchive();
      if (created.length === 1 && created[0]) {
        pushToast(`Imported ${created[0].title} (${created[0].pageCount} pages)`, 'success');
      } else if (created.length > 1) {
        pushToast(`Imported ${created.length} CBZ archives`, 'success');
      }
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not import CBZ', 'error');
    } finally {
      setImporting(null);
    }
  };

  const handleImportCbzFolder = async () => {
    if (importing) return;
    setImporting('cbzFolder');
    try {
      const created = await importCbzFolder();
      if (created.length === 1 && created[0]) {
        pushToast(`Imported ${created[0].title} (${created[0].pageCount} pages)`, 'success');
      } else if (created.length > 1) {
        pushToast(`Imported ${created.length} CBZ archives from folder`, 'success');
      }
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not import CBZ folder', 'error');
    } finally {
      setImporting(null);
    }
  };

  const handleImportFolder = async () => {
    if (importing) return;
    setImporting('folder');
    try {
      const created = await importImageFolder();
      if (created.length === 1 && created[0]) {
        pushToast(`Imported ${created[0].title} (${created[0].pageCount} pages)`, 'success');
      } else if (created.length > 1 && created[0]) {
        pushToast(`Imported ${created[0].title} (${created.length} chapters)`, 'success');
      }
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not import folder', 'error');
    } finally {
      setImporting(null);
    }
  };

  const handleDeleteGroup = (group: SeriesGroup) => {
    const count = group.chapters.length;
    confirmAction(
      {
        title: count > 1 ? 'Remove local series' : 'Remove local item',
        message:
          count > 1
            ? `Delete all ${count} chapters of "${group.title}" from InkShelf's local library? Your original files won't be touched.`
            : `Delete "${group.title}" from InkShelf's local library? Your original files won't be touched.`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      () => {
        for (const ch of group.chapters) {
          deleteLocalEntry(ch.id);
        }
        pushToast('Removed from local library', 'info');
      },
    );
  };

  return (
    <Screen edges={isTab ? ['top'] : ['top', 'bottom']}>
      <GlassHeader
        edge={false}
        left={isTab ? null : <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title="Local Library"
        right={
          <View className="flex-row items-center gap-xs">
            {importing ? (
              <View className="px-xs">
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : null}
            <IconButton
              icon={Plus}
              accessibilityLabel="Import local comics"
              onPress={() => setImportDialogOpen(true)}
            />
            <IconButton
              icon={Search}
              accessibilityLabel="Search local library"
              onPress={() => {
                setSearchOpen((v) => {
                  if (v) setSearchQuery('');
                  return !v;
                });
              }}
              variant={searchOpen ? 'primary-soft' : 'plain'}
            />
            <IconButton
              icon={viewMode === 'list' ? LayoutGrid : ListIcon}
              accessibilityLabel={viewMode === 'list' ? 'Switch to card view' : 'Switch to list view'}
              onPress={() => setLibraryViewMode(viewMode === 'list' ? 'grid' : 'list')}
            />
            <IconButton
              icon={MoreVertical}
              accessibilityLabel="Local library options"
              onPress={() => setMenuOpen(true)}
            />
          </View>
        }
      />

      {searchOpen ? (
        <View className="border-b border-border/60 px-lg py-sm">
          <Input
            leadingIcon={Search}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Filter local series…"
            accessibilityLabel="Filter local series"
            autoFocus
            trailing={
              searchQuery ? (
                <IconButton
                  icon={X}
                  size={16}
                  accessibilityLabel="Clear filter"
                  onPress={() => setSearchQuery('')}
                />
              ) : undefined
            }
          />
        </View>
      ) : null}

      {selectMode ? (
        <View className="flex-row items-center justify-between border-b border-border bg-primary-soft px-lg py-sm">
          <Text className="font-inter-semibold text-body text-primary">
            {selectedKeys.size} selected
          </Text>
          <View className="flex-row items-center gap-xs">
            <Button
              label="All"
              size="sm"
              variant="outline"
              onPress={() => setSelectedKeys(new Set(seriesGroups.map((g) => g.key)))}
            />
            <HoldToConfirmButton
              label="Hold to remove"
              onConfirm={handleDeleteSelected}
            />
            <IconButton
              icon={X}
              size={18}
              accessibilityLabel="Cancel selection"
              onPress={() => setSelectedKeys(new Set())}
            />
          </View>
        </View>
      ) : null}

      <FlatList
        ref={listRef}
        key={viewMode}
        numColumns={viewMode === 'grid' ? 2 : 1}
        columnWrapperStyle={viewMode === 'grid' ? { gap: 12 } : undefined}
        data={seriesGroups}
        keyExtractor={(item) => item.key}
        onScroll={handleListScroll}
        scrollEventThrottle={16}
        refreshControl={
          Platform.OS !== 'web' && watchedFolders.length > 0 ? (
            <RefreshControl
              refreshing={importing === 'rescan'}
              onRefresh={() => void handleRescan()}
              tintColor={colors.primary}
            />
          ) : undefined
        }
        contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1, paddingBottom: 84 + tabBar.bottomSpace }}
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-2xl">
            <EmptyState
              icon={FolderOpen}
              title={searchQuery.trim() ? 'No matching local series' : 'No local comics yet'}
              description={
                searchQuery.trim()
                  ? 'Try clearing your filter.'
                  : 'Import a .cbz archive, a CBZ folder, or an image folder to read offline.'
              }
              actionLabel={searchQuery.trim() ? undefined : 'Import Local'}
              onAction={searchQuery.trim() ? undefined : () => setImportDialogOpen(true)}
            />
          </View>
        }
        renderItem={({ item: group }) => {
          const primaryChapter = group.chapters[0]!;
          const customCover =
            customCovers[
              chapterCoverKey(
                group.mappedSeries?.slug ?? primaryChapter.id,
                primaryChapter.chapterNumber,
              )
            ];
          const thumbUri = customCover || group.coverUri;
          const isSelected = selectedKeys.has(group.key);
          const openGroupScreen = () => {
            if (selectMode) {
              toggleSelectKey(group.key);
              return;
            }
            if (flatMode) {
              router.push(`/local-read/${primaryChapter.id}` as never);
            } else {
              router.push(`/local-series/${encodeURIComponent(group.key)}` as never);
            }
          };

          if (viewMode === 'grid') {
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${group.title}`}
                onPress={openGroupScreen}
                onLongPress={() => toggleSelectKey(group.key)}
                className={`flex-1 overflow-hidden rounded-lg border bg-card active:opacity-85 ${
                  isSelected ? 'border-primary' : 'border-border/80'
                }`}
              >
                <View className="relative aspect-[2/3] w-full bg-border/30">
                  {thumbUri ? (
                    <Image
                      source={{ uri: thumbUri }}
                      style={{ width: '100%', height: '100%' }}
                      contentFit="cover"
                      contentPosition="top"
                    />
                  ) : (
                    <View className="flex-1 items-center justify-center">
                      <BookOpen size={28} color={colors.muted} />
                    </View>
                  )}
                  <View className="absolute right-1.5 top-1.5 rounded bg-background/85 px-1.5 py-0.5">
                    <Text className="text-[10px] font-inter-semibold text-foreground">
                      {flatMode ? `Ch. ${primaryChapter.chapterNumber}` : `${group.chapters.length} ch`}
                    </Text>
                  </View>
                  {isSelected ? (
                    <View className="absolute left-1.5 top-1.5 h-6 w-6 items-center justify-center rounded-full bg-primary">
                      <Check size={14} color={colors.onPrimary} />
                    </View>
                  ) : null}
                  {group.mappedSeries ? (
                    <View className="absolute bottom-1.5 left-1.5 rounded bg-primary/90 px-1.5 py-0.5">
                      <Text
                        className="text-[10px] font-inter-semibold"
                        style={{ color: colors.onPrimary }}
                      >
                        Linked
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View className="p-sm">
                  <Text
                    className="font-inter-semibold text-caption text-foreground"
                    numberOfLines={2}
                  >
                    {group.title}
                  </Text>
                  <Text className="mt-0.5 font-inter text-micro text-muted" numberOfLines={1}>
                    {group.totalPages} pages · {formatBytes(group.totalBytes)}
                  </Text>
                </View>
              </Pressable>
            );
          }

          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${group.title}`}
              onPress={openGroupScreen}
              onLongPress={() => toggleSelectKey(group.key)}
              className={`flex-row items-center gap-md rounded border bg-card p-sm active:opacity-85 ${
                isSelected ? 'border-primary bg-primary-soft/20' : 'border-border'
              }`}
            >
              <View className="overflow-hidden rounded bg-elevated">
                {thumbUri ? (
                  <Image
                    source={{ uri: thumbUri }}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: 54, height: 78 }}
                  />
                ) : (
                  <View style={{ width: 54, height: 78 }} className="items-center justify-center">
                    <BookOpen size={18} color={colors.muted} />
                  </View>
                )}
              </View>

              <View className="min-w-0 flex-1 gap-1">
                <View className="flex-row items-center gap-xs">
                  <View className="rounded bg-primary-soft px-1.5 py-0.5">
                    <Text className="font-inter-semibold text-[10px] uppercase text-primary">
                      {group.sourceType}
                    </Text>
                  </View>
                  <Text className="font-inter text-micro text-muted" numberOfLines={1}>
                    {flatMode
                      ? `Ch. ${primaryChapter.chapterNumber} · ${group.totalPages}p`
                      : `${group.chapters.length} ch · ${group.totalPages}p`}
                    {group.totalBytes > 0 ? ` · ${formatBytes(group.totalBytes)}` : ''}
                  </Text>
                </View>

                <Text className="font-inter-semibold text-body text-foreground" numberOfLines={2}>
                  {group.title}
                </Text>

                {group.mappedSeries ? (
                  <View className="flex-row items-center gap-1">
                    <Link2 size={11} color={colors.primary} />
                    <Text className="font-inter-medium text-micro text-primary" numberOfLines={1}>
                      {group.mappedSeries.title}
                    </Text>
                  </View>
                ) : null}
              </View>

              <IconButton
                icon={MoreVertical}
                size={18}
                accessibilityLabel={`Options for ${group.title}`}
                onPress={() => setOptionsGroup(group)}
              />
            </Pressable>
          );
        }}
      />

      {latestLocalResume && showContinueFab ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Continue ${latestLocalResume.entry.mappedSeries?.title ?? latestLocalResume.entry.title} chapter ${latestLocalResume.entry.chapterNumber}`}
          onPress={() => router.push(`/local-read/${latestLocalResume.entry.id}` as never)}
          style={{
            position: 'absolute',
            right: 16,
            bottom: 16 + tabBar.bottomSpace,
          }}
          className="flex-row items-center gap-xs rounded-md bg-cta-bg px-lg py-md active:opacity-85"
        >
          <Play size={16} color={colors.ctaText} />
          <Text
            className="font-inter-semibold text-caption"
            style={{ color: colors.ctaText }}
            numberOfLines={1}
          >
            Ch. {latestLocalResume.entry.chapterNumber} · p.{latestLocalResume.history.page + 1}
          </Text>
        </Pressable>
      ) : null}

      <SeriesMapperModal
        visible={mappingGroup !== null}
        initialQuery={mappingGroup?.title ?? ''}
        currentMapped={mappingGroup?.mappedSeries}
        onClose={() => setMappingGroup(null)}
        onSelect={(series) => {
          if (!mappingGroup) return;
          for (const ch of mappingGroup.chapters) {
            mapToSeries(ch.id, series);
          }
          pushToast(
            series ? `Mapped to ${series.title}` : 'Series mapping removed',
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

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable
          className="flex-1 bg-black/50"
          onPress={() => setMenuOpen(false)}
        >
          <View className="mt-16 self-end mr-md w-64 overflow-hidden rounded border border-border bg-card shadow-lg">
            <Pressable
              accessibilityRole="button"
              disabled={importing !== null}
              onPress={() => {
                setMenuOpen(false);
                setImportDialogOpen(true);
              }}
              className="flex-row items-center gap-md border-b border-border/50 px-lg py-md active:bg-surface"
            >
              <Plus size={16} color={colors.primary} />
              <Text className="font-inter-medium text-body text-foreground">Import local manga</Text>
            </Pressable>

            {Platform.OS !== 'web' && watchedFolders.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                disabled={importing !== null}
                onPress={() => {
                  setMenuOpen(false);
                  void handleRescan();
                }}
                className="flex-row items-center gap-md border-b border-border/50 px-lg py-md active:bg-surface"
              >
                <RefreshCcw size={16} color={colors.foreground} />
                <Text className="font-inter-medium text-body text-foreground">
                  {importing === 'rescan' ? 'Scanning…' : 'Rescan Auto-Scan Folders'}
                </Text>
              </Pressable>
            ) : null}

            {Platform.OS !== 'web' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setMenuOpen(false);
                  router.push('/settings' as never);
                }}
                className="flex-row items-center gap-md border-b border-border/50 px-lg py-md active:bg-surface"
              >
                <Settings size={16} color={colors.foreground} />
                <Text className="font-inter-medium text-body text-foreground">
                  Auto-Scan Folders
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={() => setFlatMode(!flatMode)}
              className="flex-row items-center justify-between border-b border-border/50 px-lg py-md active:bg-surface"
            >
              <View className="flex-row items-center gap-md">
                <Layers size={16} color={colors.foreground} />
                <Text className="font-inter-medium text-body text-foreground">Grouping</Text>
              </View>
              <Text className="font-inter-semibold text-caption text-primary">
                {flatMode ? 'Flat' : 'By Folder'}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                cycleSort();
              }}
              className="flex-row items-center justify-between border-b border-border/50 px-lg py-md active:bg-surface"
            >
              <View className="flex-row items-center gap-md">
                <ArrowUpDown size={16} color={colors.foreground} />
                <Text className="font-inter-medium text-body text-foreground">Sort by</Text>
              </View>
              <Text className="font-inter-semibold text-caption text-primary">
                {SORT_LABELS[sortBy]}
              </Text>
            </Pressable>

            {allEntries.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setMenuOpen(false);
                  handleClearAll();
                }}
                className="flex-row items-center gap-md px-lg py-md active:bg-surface"
              >
                <Trash2 size={16} color={colors.destructive} />
                <Text className="font-inter-medium text-body text-destructive">
                  Clear All Local Imports
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={optionsGroup !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setOptionsGroup(null)}
      >
        {optionsGroup ? (
          <Pressable className="flex-1 justify-end bg-black/50" onPress={() => setOptionsGroup(null)}>
            <View className="rounded-t-2xl border-t border-border bg-card pb-lg pt-sm">
              <View className="border-b border-border/60 px-lg py-md">
                <Text className="font-inter-bold text-body text-foreground" numberOfLines={1}>
                  {optionsGroup.title}
                </Text>
                <Text className="font-inter text-micro text-muted">
                  {optionsGroup.chapters.length}{' '}
                  {optionsGroup.chapters.length === 1 ? 'chapter' : 'chapters'} ·{' '}
                  {optionsGroup.totalPages} pages
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const target = optionsGroup;
                  setOptionsGroup(null);
                  router.push(`/local-read/${target.chapters[0]!.id}` as never);
                }}
                className="flex-row items-center gap-md border-b border-border/40 px-lg py-md active:bg-surface"
              >
                <Play size={16} color={colors.primary} />
                <Text className="font-inter-medium text-body text-foreground">
                  Read Ch. {optionsGroup.chapters[0]!.chapterNumber}
                </Text>
              </Pressable>

              {!flatMode ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const target = optionsGroup;
                    setOptionsGroup(null);
                    router.push(`/local-series/${encodeURIComponent(target.key)}` as never);
                  }}
                  className="flex-row items-center gap-md border-b border-border/40 px-lg py-md active:bg-surface"
                >
                  <FolderOpen size={16} color={colors.foreground} />
                  <Text className="font-inter-medium text-body text-foreground">
                    Open folder chapters
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const target = optionsGroup;
                  setOptionsGroup(null);
                  setMappingGroup(target);
                }}
                className="flex-row items-center gap-md border-b border-border/40 px-lg py-md active:bg-surface"
              >
                <Link2 size={16} color={colors.foreground} />
                <Text className="font-inter-medium text-body text-foreground">
                  {optionsGroup.mappedSeries ? 'Remap series' : 'Map to series'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const target = optionsGroup;
                  setOptionsGroup(null);
                  openEditModal({
                    ids: target.chapters.map((c) => c.id),
                    title: target.title,
                  });
                }}
                className="flex-row items-center gap-md border-b border-border/40 px-lg py-md active:bg-surface"
              >
                <Pencil size={16} color={colors.foreground} />
                <Text className="font-inter-medium text-body text-foreground">Rename</Text>
              </Pressable>

              {optionsGroup.sourceType === 'cbz' &&
              !optionsGroup.chapters.every((ch) => ch.pages.every((p) => Boolean(p.uri))) ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const target = optionsGroup;
                    setOptionsGroup(null);
                    void handlePreExtractGroup(target);
                  }}
                  className="flex-row items-center gap-md border-b border-border/40 px-lg py-md active:bg-surface"
                >
                  <Download size={16} color={colors.foreground} />
                  <Text className="font-inter-medium text-body text-foreground">
                    {extractingKey === optionsGroup.key ? 'Extracting…' : 'Extract all'}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const target = optionsGroup;
                  setOptionsGroup(null);
                  handleDeleteGroup(target);
                }}
                className="flex-row items-center gap-md px-lg py-md active:bg-surface"
              >
                <Trash2 size={16} color={colors.destructive} />
                <Text className="font-inter-medium text-body text-destructive">Remove</Text>
              </Pressable>
            </View>
          </Pressable>
        ) : null}
      </Modal>

      <Modal
        visible={importDialogOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setImportDialogOpen(false)}
      >
        <Pressable
          className="flex-1 items-center justify-center bg-black/70 px-lg"
          onPress={() => setImportDialogOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-xl border border-border bg-card"
          >
            <View className="flex-row items-center justify-between border-b border-border px-lg py-md">
              <Text className="font-inter-bold text-h3 text-foreground">Import Local Manga</Text>
              <IconButton
                icon={X}
                size={18}
                accessibilityLabel="Close import dialog"
                onPress={() => setImportDialogOpen(false)}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={importing !== null}
              onPress={() => {
                setImportDialogOpen(false);
                void handleImportCbz();
              }}
              className="flex-row items-center gap-md border-b border-border/60 px-lg py-md active:bg-surface"
            >
              <Plus size={18} color={colors.primary} />
              <View className="flex-1">
                <Text className="font-inter-semibold text-body text-foreground">
                  CBZ / ZIP Files
                </Text>
                <Text className="font-inter text-micro text-muted">
                  Pick one or more chapter archives
                </Text>
              </View>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={importing !== null}
              onPress={() => {
                setImportDialogOpen(false);
                void handleImportCbzFolder();
              }}
              className="flex-row items-center gap-md border-b border-border/60 px-lg py-md active:bg-surface"
            >
              <FolderOpen size={18} color={colors.primary} />
              <View className="flex-1">
                <Text className="font-inter-semibold text-body text-foreground">CBZ Folder</Text>
                <Text className="font-inter text-micro text-muted">
                  Group a folder or root directory of .cbz series
                </Text>
              </View>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              disabled={importing !== null}
              onPress={() => {
                setImportDialogOpen(false);
                void handleImportFolder();
              }}
              className="flex-row items-center gap-md border-b border-border/60 px-lg py-md active:bg-surface"
            >
              <ImageIcon size={18} color={colors.primary} />
              <View className="flex-1">
                <Text className="font-inter-semibold text-body text-foreground">Image Folder</Text>
                <Text className="font-inter text-micro text-muted">
                  Import a folder of PNG/JPG/WebP chapter subfolders
                </Text>
              </View>
            </Pressable>

            {Platform.OS !== 'web' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setImportDialogOpen(false);
                  router.push('/settings' as never);
                }}
                className="flex-row items-center gap-md px-lg py-md active:bg-surface"
              >
                <Settings size={18} color={colors.muted} />
                <View className="flex-1">
                  <Text className="font-inter-semibold text-body text-foreground">
                    Auto-Scan Folders
                  </Text>
                  <Text className="font-inter text-micro text-muted">
                    Configure watched directories in Settings
                  </Text>
                </View>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}
