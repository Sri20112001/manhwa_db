import { useMemo, useState } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  deleteAllDownloads,
  deleteDownload,
  downloadsSupported,
  hasPhoneFolder,
  phoneFolderLabel,
  phoneStorageSupported,
  pickPhoneFolder,
  saveDownloadToPhone,
  useDownloadsStore,
  type DownloadedChapter,
} from '@/logic/downloads';
import { useRootStore } from '@/logic/store';
import { confirmAction } from '@/shared/lib/confirm';
import { formatBytes } from '@/shared/lib/format';
import { useSafeBack } from '@/shared/lib/navigation';
import { CoverThumb } from '@/ui/components/cover/CoverThumb';
import { ProgressBar } from '@/ui/components/domain/ProgressBar';
import { EmptyState } from '@/ui/components/feedback/EmptyState';
import { GlassHeader } from '@/ui/components/layout/GlassHeader';
import { Screen } from '@/ui/components/layout/Screen';
import { Button } from '@/ui/components/primitives/Button';
import { IconButton } from '@/ui/components/primitives/IconButton';
import { ArrowLeft, Download, FolderOpen, HardDrive, Trash2 } from '@/ui/icons';
import { useThemeColors } from '@/ui/theme/ThemeProvider';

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
        message: `${item.seriesTitle} · ${item.chapterTitle} will be removed from the app's offline downloads. Any copy in your phone folder is kept.`,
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
  const saveToPhone = useDownloadsStore((state) => state.saveToPhone);
  const phoneFolderUri = useDownloadsStore((state) => state.phoneFolderUri);
  const pushToast = useRootStore((state) => state.pushToast);
  const colors = useThemeColors();
  const [copying, setCopying] = useState<{ done: number; total: number } | null>(null);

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

  const handleCopyAll = async () => {
    if (!hasPhoneFolder() && !(await pickPhoneFolder())) return;
    setCopying({ done: 0, total: list.length });
    let saved = 0;
    for (const [index, item] of list.entries()) {
      if (await saveDownloadToPhone(item.slug, item.chapter)) saved += 1;
      setCopying({ done: index + 1, total: list.length });
    }
    setCopying(null);
    if (saved === list.length) {
      const where = phoneFolderLabel(useDownloadsStore.getState().phoneFolderUri) ?? 'your phone';
      pushToast(`Saved ${saved} ${saved === 1 ? 'chapter' : 'chapters'} to ${where}`, 'success');
    } else {
      pushToast(`Saved ${saved} of ${list.length} chapters to your phone. Check the folder in Settings.`, 'error');
    }
  };

  const handleClear = () =>
    confirmAction(
      {
        title: 'Remove all downloads?',
        message: `${list.length} ${list.length === 1 ? 'chapter' : 'chapters'} (${formatBytes(totalBytes)}) will be removed from the app's offline downloads. Copies in your phone folder are kept.`,
        confirmLabel: 'Remove all',
        destructive: true,
      },
      deleteAllDownloads,
    );

  const header =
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

        {phoneStorageSupported && saveToPhone ? (
          <>
            <View className="h-px bg-border" />
            <View className="flex-row items-center gap-sm">
              <FolderOpen size={16} color={colors.muted} />
              <Text className="flex-1 text-caption text-muted" numberOfLines={2}>
                Also saved to{' '}
                <Text className="font-inter-semibold text-foreground">
                  {phoneFolderLabel(phoneFolderUri) ?? 'a phone folder (not chosen yet)'}
                </Text>
              </Text>
            </View>
            {copying ? (
              <View className="gap-xs">
                <ProgressBar ratio={copying.total ? copying.done / copying.total : 0} />
                <Text className="text-micro text-muted">
                  Saving {copying.done} of {copying.total}…
                </Text>
              </View>
            ) : (
              <Button
                label="Save all to phone"
                icon={Download}
                variant="secondary"
                size="sm"
                onPress={() => void handleCopyAll()}
              />
            )}
          </>
        ) : null}
      </View>
    ) : undefined;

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
                  ? 'Tap the download button in the reader to keep a chapter for reading without a connection.'
                  : 'Saving chapters for offline reading works in the Android and iOS apps.'
              }
            />
          </View>
        }
      />
    </Screen>
  );
}
