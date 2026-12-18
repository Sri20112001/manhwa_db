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
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Plus,
  Trash2,
} from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

import { SeriesMapperModal } from './SeriesMapperModal';

type LocalFilter = 'all' | 'mapped' | 'unmapped';

export function LocalLibraryScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { goBack } = useSafeBack('/(tabs)/library');
  const pushToast = useRootStore((state) => state.pushToast);

  const itemsMap = useLocalLibraryStore((state) => state.items);
  const mapToSeries = useLocalLibraryStore((state) => state.mapToSeries);
  const customCovers = useRootStore((state) => state.customChapterCovers);

  const [importing, setImporting] = useState<'cbz' | 'cbzFolder' | 'folder' | null>(null);
  const [mappingEntry, setMappingEntry] = useState<LocalEntry | null>(null);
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

  const handleDelete = (entry: LocalEntry) => {
    confirmAction(
      {
        title: 'Remove local item',
        message: `Delete "${entry.title}" from InkShelf's local library? Your original files won't be touched.`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      () => {
        deleteLocalEntry(entry.id);
        pushToast('Removed from local library', 'info');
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
        data={entries}
        keyExtractor={(item) => item.id}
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
        renderItem={({ item }) => {
          const customCover =
            customCovers[chapterCoverKey(item.mappedSeries?.slug ?? item.id, item.chapterNumber)];
          const thumbUri = customCover || item.coverUri;
          return (
            <View className="overflow-hidden rounded-2xl border border-border bg-card p-md">
              <View className="flex-row gap-md">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Change thumbnail for ${item.title}`}
                  onPress={() => {
                    void pickAndSaveChapterCover(
                      item.mappedSeries?.slug ?? item.id,
                      item.chapterNumber,
                    ).then((uri) => {
                      if (uri) pushToast('Chapter thumbnail updated', 'success');
                    });
                  }}
                  className="relative overflow-hidden rounded-lg bg-elevated"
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
                      <View className="rounded-full bg-primary-soft px-sm py-0.5">
                        <Text className="font-inter-semibold text-[10px] uppercase text-primary">
                          {item.sourceType}
                        </Text>
                      </View>
                      <Text className="text-micro text-muted">
                        Ch. {item.chapterNumber} · {item.pageCount} pages
                        {item.bytes > 0 ? ` · ${formatBytes(item.bytes)}` : ''}
                      </Text>
                    </View>

                    <Text
                      className="font-inter-semibold text-h3 text-foreground"
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>
                  </View>

                  {item.mappedSeries ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push(`/series/${item.mappedSeries!.slug}`)}
                      className="mt-xs flex-row items-center gap-1 self-start rounded-full bg-elevated px-sm py-1 active:opacity-80"
                    >
                      <Link2 size={12} color={colors.primary} />
                      <Text
                        className="font-inter-medium text-micro text-primary"
                        numberOfLines={1}
                      >
                        Mapped: {item.mappedSeries.title}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>

              <View className="mt-md flex-row items-center gap-sm border-t border-border/60 pt-sm">
                <View className="flex-1">
                  <Button
                    label="Read"
                    size="sm"
                    icon={BookOpen}
                    onPress={() => router.push(`/local-read/${item.id}` as never)}
                    fullWidth
                  />
                </View>
                <View className="flex-1">
                  <Button
                    label={item.mappedSeries ? 'Remap' : 'Map series'}
                    size="sm"
                    variant="secondary"
                    icon={Link2}
                    onPress={() => setMappingEntry(item)}
                    fullWidth
                  />
                </View>
                <IconButton
                  icon={Trash2}
                  accessibilityLabel={`Delete ${item.title}`}
                  onPress={() => handleDelete(item)}
                />
              </View>
            </View>
          );
        }}
      />

      <SeriesMapperModal
        visible={mappingEntry !== null}
        initialQuery={mappingEntry?.title ?? ''}
        currentMapped={mappingEntry?.mappedSeries}
        onClose={() => setMappingEntry(null)}
        onSelect={(series) => {
          if (!mappingEntry) return;
          mapToSeries(mappingEntry.id, series);
          pushToast(
            series ? `Mapped to ${series.title}` : 'Series mapping removed',
            series ? 'success' : 'info',
          );
        }}
      />
    </Screen>
  );
}
