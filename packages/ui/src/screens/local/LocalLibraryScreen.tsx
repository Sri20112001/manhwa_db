import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import {
  deleteLocalEntry,
  importCbzArchive,
  importCbzFolder,
  importImageFolder,
} from '@manhwa/logic/localLibrary/importer';
import { chapterCoverKey, pickAndSaveChapterCover } from '@manhwa/logic/localLibrary/customCover';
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
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Plus,
  Trash2,
} from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

import { SeriesMapperModal } from './SeriesMapperModal';

type LocalFilter = 'all' | 'mapped' | 'unmapped';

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
  const customCovers = useRootStore((state) => state.customChapterCovers);

  const [importing, setImporting] = useState<'cbz' | 'cbzFolder' | 'folder' | null>(null);
  const [mappingGroup, setMappingGroup] = useState<SeriesGroup | null>(null);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<LocalFilter>('all');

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
      const key = entry.mappedSeries
        ? `series:${entry.mappedSeries.slug}`
        : `title:${entry.title.trim().toLowerCase()}`;
      const list = map.get(key);
      if (list) list.push(entry);
      else map.set(key, [entry]);
    }
    const groups: SeriesGroup[] = [];
    for (const [key, list] of map.entries()) {
      const chapters = [...list].sort(
        (a, b) => a.chapterNumber - b.chapterNumber || a.importedAt - b.importedAt,
      );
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
    return groups.sort(
      (a, b) =>
        Math.max(...b.chapters.map((c) => c.importedAt)) -
        Math.max(...a.chapters.map((c) => c.importedAt)),
    );
  }, [entries]);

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

        <View className="flex-row gap-xs">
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

              <View className="mt-md flex-row items-center gap-sm border-t border-border/60 pt-sm">
                <View className="flex-1">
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
                <View className="flex-1">
                  <Button
                    label={group.mappedSeries ? 'Remap' : 'Map series'}
                    size="sm"
                    variant="secondary"
                    icon={Link2}
                    onPress={() => setMappingGroup(group)}
                    fullWidth
                  />
                </View>
                {group.chapters.length > 1 ? (
                  <IconButton
                    icon={isExpanded ? ChevronUp : ChevronDown}
                    accessibilityLabel={isExpanded ? 'Collapse chapters' : 'Expand chapters'}
                    onPress={() => toggleGroupExpanded(group.key)}
                  />
                ) : null}
                <IconButton
                  icon={Trash2}
                  accessibilityLabel={`Delete ${group.title}`}
                  onPress={() => handleDeleteGroup(group)}
                />
              </View>

              {isExpanded && group.chapters.length > 1 ? (
                <View className="mt-sm border-t border-border/60 pt-xs">
                  {group.chapters.map((ch) => (
                    <View
                      key={ch.id}
                      className="flex-row items-center justify-between border-b border-border/40 py-xs last:border-b-0"
                    >
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => router.push(`/local-read/${ch.id}` as never)}
                        className="flex-1 py-1 active:opacity-75"
                      >
                        <Text className="font-inter-medium text-callout text-foreground">
                          Ch. {ch.chapterNumber}
                        </Text>
                        <Text className="text-micro text-muted">
                          {ch.pageCount} pages
                          {ch.bytes > 0 ? ` · ${formatBytes(ch.bytes)}` : ''}
                        </Text>
                      </Pressable>
                      <IconButton
                        icon={Trash2}
                        size={16}
                        accessibilityLabel={`Delete chapter ${ch.chapterNumber}`}
                        onPress={() => handleDeleteSingle(ch)}
                      />
                    </View>
                  ))}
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
    </Screen>
  );
}
