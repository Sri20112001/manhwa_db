import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Platform, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import {
  deleteLocalEntry,
  ensureLocalEntryPagesExtracted,
  importCbzArchive,
  importCbzFolder,
  importImageFolder,
  rescanWatchedFolder,
  setAndScanWatchedFolder,
} from '@manhwa/logic/localLibrary/importer';
import { chapterCoverKey, pickAndSaveChapterCover } from '@manhwa/logic/localLibrary/customCover';
import { compareLocalChapters, localSeriesKey } from '@manhwa/logic/localLibrary/series';
import { useLocalLibraryStore, type LocalEntry } from '@manhwa/logic/localLibrary/store';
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
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
  Trash2,
} from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

import { SeriesMapperModal } from './SeriesMapperModal';

type LocalFilter = 'all' | 'mapped' | 'unmapped';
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

export function LocalLibraryScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { goBack } = useSafeBack('/(tabs)/library');
  const pushToast = useRootStore((state) => state.pushToast);

  const itemsMap = useLocalLibraryStore((state) => state.items);
  const mapToSeries = useLocalLibraryStore((state) => state.mapToSeries);
  const updateMetadata = useLocalLibraryStore((state) => state.updateMetadata);
  const watchedFolderUri = useLocalLibraryStore((state) => state.watchedFolderUri);
  const watchedFolderName = useLocalLibraryStore((state) => state.watchedFolderName);
  const customCovers = useRootStore((state) => state.customChapterCovers);

  const [importing, setImporting] = useState<'cbz' | 'cbzFolder' | 'folder' | 'rescan' | null>(null);
  const [extractingKey, setExtractingKey] = useState<string | null>(null);
  const [mappingGroup, setMappingGroup] = useState<SeriesGroup | null>(null);
  const [editingTarget, setEditingTarget] = useState<EditTarget | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editChapter, setEditChapter] = useState('');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<LocalFilter>('all');
  const [sortBy, setSortBy] = useState<LocalSort>('recent');
  const [searchQuery, setSearchQuery] = useState('');

  const allEntries = useMemo(
    () => Object.values(itemsMap).sort((a, b) => b.importedAt - a.importedAt),
    [itemsMap],
  );

  const totalBytes = useMemo(
    () => allEntries.reduce((sum, item) => sum + (item.bytes || 0), 0),
    [allEntries],
  );

  const mappedCount = useMemo(
    () => allEntries.filter((item) => Boolean(item.mappedSeries)).length,
    [allEntries],
  );

  const entries = useMemo(() => {
    if (filter === 'mapped') return allEntries.filter((item) => Boolean(item.mappedSeries));
    if (filter === 'unmapped') return allEntries.filter((item) => !item.mappedSeries);
    return allEntries;
  }, [allEntries, filter]);

  const seriesGroups = useMemo<SeriesGroup[]>(() => {
    const map = new Map<string, LocalEntry[]>();
    for (const entry of entries) {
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
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? groups.filter(
          (g) =>
            g.title.toLowerCase().includes(q) ||
            (g.mappedSeries?.title.toLowerCase().includes(q) ?? false),
        )
      : groups;

    return filtered.sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'chapters') return b.chapters.length - a.chapters.length;
      return (
        Math.max(...b.chapters.map((c) => c.importedAt)) -
        Math.max(...a.chapters.map((c) => c.importedAt))
      );
    });
  }, [entries, searchQuery, sortBy]);

  const handleRescan = async () => {
    if (importing) return;
    setImporting('rescan');
    try {
      if (!watchedFolderUri) {
        const res = await setAndScanWatchedFolder();
        if (res) {
          pushToast(
            res.added > 0
              ? `Watched "${res.folderName}": added ${res.added} new archives`
              : `Watching "${res.folderName}" (up to date)`,
            'success',
          );
        }
      } else {
        const res = await rescanWatchedFolder();
        pushToast(
          res.added > 0 ? `Added ${res.added} new archives` : 'Root folder is up to date',
          res.added > 0 ? 'success' : 'info',
        );
      }
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Rescan failed', 'error');
    } finally {
      setImporting(null);
    }
  };

  const handlePickWatchedFolder = async () => {
    if (importing) return;
    setImporting('rescan');
    try {
      const res = await setAndScanWatchedFolder();
      if (res) {
        pushToast(`Root folder "${res.folderName}" (${res.added} added)`, 'success');
      }
    } catch (error) {
      pushToast(error instanceof Error ? error.message : 'Could not set root folder', 'error');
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

  const toggleGroupExpanded = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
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
      if (created) {
        pushToast(`Imported ${created.title} (${created.pageCount} pages)`, 'success');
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

  const handleDeleteSingle = (entry: LocalEntry) => {
    confirmAction(
      {
        title: 'Remove chapter',
        message: `Delete Ch. ${entry.chapterNumber} of "${entry.title}" from InkShelf's local library?`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      () => {
        deleteLocalEntry(entry.id);
        pushToast('Chapter removed', 'info');
      },
    );
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <GlassHeader
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title="Local Library"
        right={
          importing ? (
            <View className="px-sm">
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : totalBytes > 0 ? (
            <Text className="pr-sm font-inter-medium text-caption text-muted">
              {formatBytes(totalBytes)}
            </Text>
          ) : undefined
        }
      />

      <View className="gap-sm border-b border-border/60 px-lg py-md">
        <View className="flex-row gap-sm">
          <View className="flex-1">
            <Button
              label={importing === 'cbz' ? 'Importing...' : 'CBZ Files'}
              icon={Plus}
              size="sm"
              onPress={() => void handleImportCbz()}
              disabled={importing !== null}
              fullWidth
            />
          </View>
          <View className="flex-1">
            <Button
              label={importing === 'cbzFolder' ? 'Importing...' : 'CBZ Folder'}
              icon={FolderOpen}
              variant="secondary"
              size="sm"
              onPress={() => void handleImportCbzFolder()}
              disabled={importing !== null}
              fullWidth
            />
          </View>
          <View className="flex-1">
            <Button
              label={importing === 'folder' ? 'Importing...' : 'Images'}
              icon={ImageIcon}
              variant="secondary"
              size="sm"
              onPress={() => void handleImportFolder()}
              disabled={importing !== null}
              fullWidth
            />
          </View>
        </View>

        {Platform.OS !== 'web' ? (
          <View className="flex-row items-center justify-between gap-sm rounded border border-border bg-card px-md py-xs">
            <Pressable
              accessibilityRole="button"
              onPress={() => void handlePickWatchedFolder()}
              className="flex-1 py-1 active:opacity-75"
            >
              <Text className="text-[10px] font-inter-semibold uppercase text-muted">
                AUTO-SCAN ROOT FOLDER
              </Text>
              <Text className="font-inter-medium text-caption text-foreground" numberOfLines={1}>
                {watchedFolderName ?? 'Tap to set a root Comics folder'}
              </Text>
            </Pressable>
            <Button
              label={importing === 'rescan' ? 'Scanning...' : watchedFolderUri ? 'Rescan' : 'Set folder'}
              icon={RefreshCcw}
              size="sm"
              variant="outline"
              onPress={() => void handleRescan()}
              disabled={importing !== null}
            />
          </View>
        ) : null}

        <View className="flex-row items-center gap-xs">
          <View className="flex-1">
            <Input
              placeholder="Search local series..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              leadingIcon={Search}
              accessibilityLabel="Search local series"
            />
          </View>
          <Button
            label={SORT_LABELS[sortBy]}
            size="sm"
            variant="outline"
            onPress={cycleSort}
          />
        </View>

        <View className="flex-row flex-wrap items-center justify-between gap-xs">
          <View className="flex-row flex-wrap gap-xs">
            <Chip
              label={`All (${allEntries.length})`}
              active={filter === 'all'}
              onPress={() => setFilter('all')}
            />
            <Chip
              label={`Mapped (${mappedCount})`}
              active={filter === 'mapped'}
              onPress={() => setFilter('mapped')}
            />
            <Chip
              label={`Unmapped (${allEntries.length - mappedCount})`}
              active={filter === 'unmapped'}
              onPress={() => setFilter('unmapped')}
            />
          </View>
          {allEntries.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear all local imports"
              onPress={handleClearAll}
              className="flex-row items-center gap-1 rounded border border-destructive/40 px-sm py-1 active:opacity-75"
            >
              <Trash2 size={12} color={colors.destructive} />
              <Text className="font-inter-medium text-micro text-destructive">Clear all</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <FlatList
        data={seriesGroups}
        keyExtractor={(item) => item.key}
        contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-2xl">
            <EmptyState
              icon={FolderOpen}
              title={allEntries.length === 0 ? 'No local comics yet' : 'No matching items'}
              description={
                allEntries.length === 0
                  ? 'Import a .cbz archive or a folder of images, then read offline or map it to a series.'
                  : 'Try switching the filter above.'
              }
            />
          </View>
        }
        renderItem={({ item: group }) => {
          const primaryChapter = group.chapters[0]!;
          const isExpanded = Boolean(expandedKeys[group.key]);
          const allExtracted = group.chapters.every((ch) =>
            ch.pages.every((p) => Boolean(p.uri)),
          );
          const customCover =
            customCovers[
              chapterCoverKey(
                group.mappedSeries?.slug ?? primaryChapter.id,
                primaryChapter.chapterNumber,
              )
            ];
          const thumbUri = customCover || group.coverUri;
          return (
            <View className="overflow-hidden rounded border border-border bg-card p-md">
              <View className="flex-row gap-md">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Change thumbnail for ${group.title}`}
                  onPress={() => {
                    void pickAndSaveChapterCover(
                      group.mappedSeries?.slug ?? primaryChapter.id,
                      primaryChapter.chapterNumber,
                    ).then((uri) => {
                      if (uri) pushToast('Cover thumbnail updated', 'success');
                    });
                  }}
                  className="relative overflow-hidden rounded bg-elevated"
                >
                  {thumbUri ? (
                    <Image
                      source={{ uri: thumbUri }}
                      contentFit="cover"
                      contentPosition="top"
                      style={{ width: 64, height: 92 }}
                    />
                  ) : (
                    <View style={{ width: 64, height: 92 }} className="items-center justify-center">
                      <BookOpen size={20} color={colors.muted} />
                    </View>
                  )}
                  <View className="absolute bottom-1 right-1 h-5 w-5 items-center justify-center rounded-full bg-black/75">
                    <ImageIcon size={11} color={colors.foreground} />
                  </View>
                </Pressable>

                <View className="flex-1 justify-between">
                  <View className="gap-xs">
                    <View className="flex-row items-center gap-xs">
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
                      <Text className="text-micro text-muted">
                        {group.chapters.length > 1
                          ? `${group.chapters.length} ch · ${group.totalPages} pages`
                          : `Ch. ${primaryChapter.chapterNumber} · ${group.totalPages} pages`}
                        {group.totalBytes > 0 ? ` · ${formatBytes(group.totalBytes)}` : ''}
                      </Text>
                    </View>

                    <Text
                      className="font-inter-semibold text-h3 text-foreground"
                      numberOfLines={2}
                    >
                      {group.title}
                    </Text>
                  </View>

                  {group.mappedSeries ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push(`/series/${group.mappedSeries!.slug}`)}
                      className="mt-xs flex-row items-center gap-1 self-start rounded bg-elevated px-sm py-1 active:opacity-80"
                    >
                      <Link2 size={12} color={colors.primary} />
                      <Text
                        className="font-inter-medium text-micro text-primary"
                        numberOfLines={1}
                      >
                        Mapped: {group.mappedSeries.title}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <View className="mt-md flex-row flex-wrap items-center gap-xs border-t border-border/60 pt-sm">
                <View className="min-w-[100px] flex-1">
                  <Button
                    label={
                      group.chapters.length > 1
                        ? `Read Ch. ${primaryChapter.chapterNumber}`
                        : 'Read'
                    }
                    size="sm"
                    icon={BookOpen}
                    onPress={() => router.push(`/local-read/${primaryChapter.id}` as never)}
                    fullWidth
                  />
                </View>
                <View className="min-w-[90px] flex-1">
                  <Button
                    label={group.mappedSeries ? 'Remap' : 'Map'}
                    size="sm"
                    variant="secondary"
                    icon={Link2}
                    onPress={() => setMappingGroup(group)}
                    fullWidth
                  />
                </View>
                {group.sourceType === 'cbz' && !allExtracted ? (
                  <Button
                    label={extractingKey === group.key ? 'Extracting...' : 'Extract'}
                    size="sm"
                    variant="outline"
                    icon={Download}
                    disabled={extractingKey !== null}
                    onPress={() => void handlePreExtractGroup(group)}
                  />
                ) : null}
                <Button
                  label="Edit"
                  size="sm"
                  variant="outline"
                  icon={Pencil}
                  onPress={() =>
                    openEditModal({
                      ids: group.chapters.map((c) => c.id),
                      title: group.title,
                    })
                  }
                />
                {group.chapters.length > 1 ? (
                  <Button
                    label={`${group.chapters.length} ch`}
                    size="sm"
                    variant="outline"
                    icon={isExpanded ? ChevronUp : ChevronDown}
                    onPress={() => toggleGroupExpanded(group.key)}
                  />
                ) : null}
                <Button
                  label="Remove"
                  size="sm"
                  variant="outline"
                  icon={Trash2}
                  onPress={() => handleDeleteGroup(group)}
                />
              </View>

              {isExpanded && group.chapters.length > 1 ? (
                <View className="mt-sm border-t border-border/60 pt-xs">
                  {group.chapters.map((ch) => {
                    const chReady = ch.pages.every((p) => Boolean(p.uri));
                    return (
                      <View
                        key={ch.id}
                        className="flex-row items-center justify-between border-b border-border/40 py-xs last:border-b-0"
                      >
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => router.push(`/local-read/${ch.id}` as never)}
                          className="flex-1 py-1 active:opacity-75"
                        >
                          <View className="flex-row items-center gap-xs">
                            <Text className="font-inter-medium text-callout text-foreground">
                              Ch. {ch.chapterNumber}
                            </Text>
                            {ch.sourceType === 'cbz' ? (
                              <Text
                                className={`font-inter-semibold text-[10px] uppercase ${
                                  chReady ? 'text-success' : 'text-muted'
                                }`}
                              >
                                · {chReady ? 'Ready' : 'Lazy'}
                              </Text>
                            ) : null}
                          </View>
                          <Text className="text-micro text-muted">
                            {ch.pageCount} pages
                            {ch.bytes > 0 ? ` · ${formatBytes(ch.bytes)}` : ''}
                          </Text>
                        </Pressable>
                        <IconButton
                          icon={Pencil}
                          size={15}
                          accessibilityLabel={`Edit chapter ${ch.chapterNumber}`}
                          onPress={() =>
                            openEditModal({
                              ids: [ch.id],
                              title: ch.title,
                              chapterNumber: ch.chapterNumber,
                            })
                          }
                        />
                        <IconButton
                          icon={Trash2}
                          size={16}
                          accessibilityLabel={`Delete chapter ${ch.chapterNumber}`}
                          onPress={() => handleDeleteSingle(ch)}
                        />
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        }}
      />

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
    </Screen>
  );
}
