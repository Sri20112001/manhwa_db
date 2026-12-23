import { useMemo } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  deleteAllDownloads,
  deleteDownload,
  downloadsSupported,
  galleryLocationLabel,
  gallerySupported,
  openGallery,
  useDownloadsStore,
  type DownloadedChapter,
} from '@manhwa/logic/downloads';
import { useRootStore } from '@manhwa/logic/store';
import { confirmAction } from '@manhwa/shared/lib/confirm';
import { formatBytes } from '@manhwa/shared/lib/format';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { ArrowLeft, Download, HardDrive, Image as ImageIcon, Trash2 } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

import { DownloadQueuePanel } from './parts/DownloadQueuePanel';

interface SeriesGroup {
  slug: string;
  title: string;
  coverImage: string | null;
  bytes: number;
  data: DownloadedChapter[];
}

function DownloadRow({ item, last }: { item: DownloadedChapter; last: boolean }) {
  const router = useRouter();

  const handleDelete = () =>
    confirmAction(
      {
        title: 'Remove download?',
        message: `${item.seriesTitle} · ${item.chapterTitle} will be removed from the app's offline downloads. Any copy in your phone gallery is kept.`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      () => deleteDownload(item.slug, item.chapter),
    );

  return (
    <View
      className={`mx-lg border-x border-border bg-card ${last ? 'mb-lg rounded-b-lg border-b' : ''}`}
    >
      <View className="ml-lg h-px bg-border" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Read ${item.seriesTitle}, ${item.chapterTitle}`}
        onPress={() => router.push(`/read/${item.slug}/${item.chapter}`)}
        className={`flex-row items-center gap-md py-sm pl-lg pr-xs active:bg-elevated ${last ? 'rounded-b-lg' : ''}`}
      >
        <View className="flex-1 gap-0.5">
          <Text className="text-body font-inter-medium text-foreground" numberOfLines={1}>
            {item.chapterTitle}
          </Text>
          <Text className="text-caption text-muted">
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
    </View>
  );
}

function SeriesHeader({ group }: { group: SeriesGroup }) {
  return (
    <View className="mx-lg flex-row items-center gap-md rounded-t-lg border-x border-t border-border bg-card p-md">
      <CoverThumb uri={group.coverImage} width={40} height={58} className="rounded-sm" />
      <View className="flex-1 gap-0.5">
        <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
          {group.title}
        </Text>
        <Text className="text-caption text-muted">
          {group.data.length} {group.data.length === 1 ? 'chapter' : 'chapters'} · {formatBytes(group.bytes)}
        </Text>
      </View>
    </View>
  );
}

export function DownloadsScreen() {
  const { goBack } = useSafeBack('/(tabs)/profile');
  const items = useDownloadsStore((state) => state.items);
  const active = useDownloadsStore((state) => state.active);
  const pushToast = useRootStore((state) => state.pushToast);
  const colors = useThemeColors();

  const list = useMemo(
    () => Object.values(items).sort((a, b) => b.downloadedAt - a.downloadedAt),
    [items],
  );
  const totalBytes = list.reduce((sum, item) => sum + item.bytes, 0);
  const activeCount = Object.keys(active).length;

  // Group by series, newest download first; chapters inside a series in reading order.
  const sections = useMemo<SeriesGroup[]>(() => {
    const groups = new Map<string, SeriesGroup>();
    for (const item of list) {
      const group = groups.get(item.slug);
      if (group) {
        group.data.push(item);
        group.bytes += item.bytes;
      } else {
        groups.set(item.slug, {
          slug: item.slug,
          title: item.seriesTitle,
          coverImage: item.coverImage,
          bytes: item.bytes,
          data: [item],
        });
      }
    }
    return [...groups.values()].map((group) => ({
      ...group,
      data: [...group.data].sort((a, b) => a.chapter - b.chapter),
    }));
  }, [list]);

  const handleOpenGallery = async () => {
    if (await openGallery(list[0]?.seriesTitle)) return;
    pushToast('No gallery app could be opened on this device.', 'error');
  };

  const handleClear = () =>
    confirmAction(
      {
        title: 'Remove all downloads?',
        message: `${list.length} ${list.length === 1 ? 'chapter' : 'chapters'} (${formatBytes(totalBytes)}) will be removed from the app's offline downloads. Copies in your phone gallery are kept.`,
        confirmLabel: 'Remove all',
        destructive: true,
      },
      deleteAllDownloads,
    );

  const summary =
    list.length > 0 ? (
      <View className="mx-lg mb-lg gap-md rounded-lg border border-border bg-card p-lg">
        <View className="flex-row items-center gap-md">
          <View className="h-11 w-11 items-center justify-center rounded-md bg-primary-soft">
            <HardDrive size={22} color={colors.primary} />
          </View>
          <View className="flex-1">
            <Text className="text-h2 font-inter-bold text-foreground">{formatBytes(totalBytes)}</Text>
            <Text className="text-caption text-muted">
              {list.length} {list.length === 1 ? 'chapter' : 'chapters'} from {sections.length}{' '}
              {sections.length === 1 ? 'series' : 'series'}
              {activeCount > 0 ? ` · ${activeCount} downloading` : ''}
            </Text>
          </View>
        </View>

        {gallerySupported ? (
          <>
            <View className="h-px bg-border" />
            <View className="flex-row items-center gap-sm">
              <ImageIcon size={16} color={colors.muted} />
              <Text className="flex-1 text-caption text-muted" numberOfLines={2}>
                Also in{' '}
                <Text className="font-inter-semibold text-foreground">
                  {galleryLocationLabel()}
                </Text>{' '}
                automatically · InkShelf albums
              </Text>
            </View>
            <Button
              label="Open phone gallery"
              icon={ImageIcon}
              variant="secondary"
              size="sm"
              onPress={() => void handleOpenGallery()}
            />
          </>
        ) : null}
      </View>
    ) : null;

  const header = (
    <>
      <DownloadQueuePanel />
      {summary}
    </>
  );

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title="Downloads"
        right={
          list.length > 0 ? (
            <>
              {gallerySupported ? (
                <IconButton
                  icon={ImageIcon}
                  accessibilityLabel="Open the phone gallery"
                  onPress={() => void handleOpenGallery()}
                />
              ) : null}
              <IconButton icon={Trash2} accessibilityLabel="Remove all downloads" onPress={handleClear} />
            </>
          ) : null
        }
      />
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderSectionHeader={({ section }) => <SeriesHeader group={section} />}
        renderItem={({ item, index, section }) => (
          <DownloadRow item={item} last={index === section.data.length - 1} />
        )}
        stickySectionHeadersEnabled={false}
        contentContainerClassName="pb-3xl pt-lg"
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View className="py-3xl">
            <EmptyState
              icon={Download}
              title={downloadsSupported ? 'No downloads yet' : 'Downloads need the mobile app'}
              description={
                downloadsSupported
                  ? `Tap download in the reader, or queue chapters from a series page. The chapter is kept for offline reading and copied to your ${gallerySupported ? galleryLocationLabel() : 'phone'} automatically.`
                  : 'Saving chapters for offline reading works in the Android and iOS apps.'
              }
            />
          </View>
        }
      />
    </Screen>
  );
}
