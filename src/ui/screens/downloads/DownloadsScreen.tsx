import { useMemo } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  deleteAllDownloads,
  deleteDownload,
  downloadsSupported,
  useDownloadsStore,
  type DownloadedChapter,
} from '@/logic/downloads';
import { confirmAction } from '@/shared/lib/confirm';
import { formatBytes } from '@/shared/lib/format';
import { useSafeBack } from '@/shared/lib/navigation';
import { CoverThumb } from '@/ui/components/cover/CoverThumb';
import { EmptyState } from '@/ui/components/feedback/EmptyState';
import { GlassHeader } from '@/ui/components/layout/GlassHeader';
import { Screen } from '@/ui/components/layout/Screen';
import { IconButton } from '@/ui/components/primitives/IconButton';
import { ArrowLeft, Download, Trash2 } from '@/ui/icons';

function DownloadRow({ item }: { item: DownloadedChapter }) {
  const router = useRouter();

  const handleDelete = () =>
    confirmAction(
      {
        title: 'Remove download?',
        message: `${item.seriesTitle} · ${item.chapterTitle} will be deleted from this device.`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      () => deleteDownload(item.slug, item.chapter),
    );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Read ${item.seriesTitle}, ${item.chapterTitle}`}
      onPress={() => router.push(`/read/${item.slug}/${item.chapter}`)}
      className="mx-lg mb-sm flex-row items-center gap-md rounded-md border border-border bg-card p-sm active:bg-elevated"
    >
      <CoverThumb uri={item.coverImage} width={48} height={70} />
      <View className="flex-1 gap-xs">
        <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
          {item.seriesTitle}
        </Text>
        <Text className="text-caption text-muted" numberOfLines={1}>
          {item.chapterTitle}
        </Text>
        <Text className="text-overline text-muted">
          {item.pageCount} pages · {formatBytes(item.bytes)}
        </Text>
      </View>
      <IconButton
        icon={Trash2}
        size={18}
        accessibilityLabel={`Remove download of ${item.seriesTitle} ${item.chapterTitle}`}
        onPress={handleDelete}
      />
    </Pressable>
  );
}

export function DownloadsScreen() {
  const { goBack } = useSafeBack('/(tabs)/profile');
  const items = useDownloadsStore((state) => state.items);

  const list = useMemo(
    () => Object.values(items).sort((a, b) => b.downloadedAt - a.downloadedAt),
    [items],
  );
  const totalBytes = list.reduce((sum, item) => sum + item.bytes, 0);

  const handleClear = () =>
    confirmAction(
      {
        title: 'Remove all downloads?',
        message: `${list.length} ${list.length === 1 ? 'chapter' : 'chapters'} (${formatBytes(totalBytes)}) will be deleted from this device.`,
        confirmLabel: 'Remove all',
        destructive: true,
      },
      deleteAllDownloads,
    );

  return (
    <Screen edges={['top']}>
      <GlassHeader
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title="Downloads"
        right={
          list.length > 0 ? (
            <IconButton icon={Trash2} accessibilityLabel="Remove all downloads" onPress={handleClear} />
          ) : null
        }
      />
      <FlatList
        data={list}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <DownloadRow item={item} />}
        contentContainerClassName="pb-3xl pt-md"
        ListHeaderComponent={
          list.length > 0 ? (
            <Text className="px-lg pb-sm text-overline font-inter-semibold text-muted">
              {list.length} {list.length === 1 ? 'CHAPTER' : 'CHAPTERS'} · {formatBytes(totalBytes)}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          <View className="py-3xl">
            <EmptyState
              icon={Download}
              title={downloadsSupported ? 'No downloads yet' : 'Downloads need the mobile app'}
              description={
                downloadsSupported
                  ? 'Tap the download button in the reader to save a chapter for reading without a connection.'
                  : 'Saving chapters for offline reading works in the Android and iOS apps.'
              }
            />
          </View>
        }
      />
    </Screen>
  );
}
