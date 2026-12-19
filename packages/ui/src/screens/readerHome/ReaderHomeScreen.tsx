import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';

import {
  galleryLocationLabel,
  gallerySupported,
  openGallery,
  useDownloadsStore,
} from '@manhwa/logic/downloads';
import { useVisibleReadingHistory } from '@manhwa/logic/hooks/useVisibleReadingHistory';
import { latestPerSeries } from '@manhwa/logic/reading/history';
import { useRootStore } from '@manhwa/logic/store';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { formatBytes } from '@manhwa/shared/lib/format';
import { remoteImage } from '@manhwa/shared/lib/images';
import { LogoMark } from '@manhwa/ui/components/brand/LogoMark';
import { ContinueReadingHero } from '@manhwa/ui/components/domain/ContinueReadingCard';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { ListItem, ListSection } from '@manhwa/ui/components/layout/ListGroup';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { ScrollRow } from '@manhwa/ui/components/layout/ScrollRow';
import { SectionHeader } from '@manhwa/ui/components/layout/SectionHeader';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import {
  BookOpen,
  Bookmark,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  FolderOpen,
  History,
  Image as ImageIcon,
  Settings,
} from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { scrim } from '@manhwa/ui/theme/tokens';

function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 5) return 'Up late';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View className="flex-1 items-center gap-0.5 py-md">
      <Text className="text-h2 font-inter-bold text-foreground">{value}</Text>
      <Text className="text-micro text-muted">{label}</Text>
    </View>
  );
}

interface ShelfSeries {
  slug: string;
  title: string;
  cover: string | null;
  lastReadAt: number;
  chaptersRead: number;
  offline: number;
}

/** One series on the shelf; tapping it opens the full chapter list. */
function ShelfCard({ item, onPress }: { item: ShelfSeries; onPress: () => void }) {
  const colors = useThemeColors();
  const meta =
    item.chaptersRead > 0
      ? `${item.chaptersRead} ${item.chaptersRead === 1 ? 'chapter' : 'chapters'} read`
      : `${item.offline} ${item.offline === 1 ? 'chapter' : 'chapters'} offline`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open all chapters of ${item.title}`}
      onPress={onPress}
      style={{ width: 132 }}
      className="gap-sm active:opacity-80"
    >
      <View
        className="overflow-hidden rounded-lg border border-border bg-elevated"
        style={{ width: 132, height: 176 }}
      >
        <Image
          {...remoteImage(item.cover)}
          contentFit="cover"
          contentPosition="top"
          style={{ width: '100%', height: '100%' }}
          accessibilityIgnoresInvertColors
        />
        {item.offline > 0 ? (
          <View className="absolute left-xs top-xs flex-row items-center gap-1 rounded-pill bg-black/70 px-xs py-0.5">
            <Download size={11} color={scrim.text} />
            <Text className="text-micro font-inter-semibold text-white">{item.offline}</Text>
          </View>
        ) : null}
      </View>
      <View className="gap-0.5">
        <Text className="text-callout font-inter-semibold text-foreground" numberOfLines={2}>
          {item.title}
        </Text>
        <Text className="text-micro text-muted" numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <View className="flex-row items-center gap-0.5">
        <Text className="text-micro font-inter-semibold text-primary">All chapters</Text>
        <ChevronRight size={12} color={colors.primary} />
      </View>
    </Pressable>
  );
}

function CatalogueCard({ onPress }: { onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Find something to read in InkShelf"
      onPress={onPress}
      className="mx-lg flex-row items-center gap-md rounded-lg border border-primary/30 bg-primary-soft p-lg active:opacity-80"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
        <Compass size={22} color={colors.onPrimary} />
      </View>
      <View className="flex-1">
        <Text className="text-body font-inter-semibold text-foreground">Find something to read</Text>
        <Text className="text-caption text-muted">Browse the catalogue in InkShelf</Text>
      </View>
      <ExternalLink size={18} color={colors.primary} />
    </Pressable>
  );
}

/** Home tab of the reader app: resume reading, open any series' chapter list, manage offline. */
export function ReaderHomeScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { openCatalogue, openChapterList } = useCrossAppNav();
  const username = useRootStore((state) => state.username);
  const readingHistory = useVisibleReadingHistory();
  const pushToast = useRootStore((state) => state.pushToast);

  const continueReading = useMemo(() => latestPerSeries(readingHistory), [readingHistory]);
  const hero = continueReading[0];
  const finishedCount = useMemo(
    () => readingHistory.filter((entry) => entry.finished).length,
    [readingHistory],
  );

  const downloads = useDownloadsStore((state) => state.items);
  const downloadList = useMemo(() => Object.values(downloads), [downloads]);
  const downloadCount = downloadList.length;
  const downloadBytes = useMemo(
    () => downloadList.reduce((sum, item) => sum + item.bytes, 0),
    [downloadList],
  );
  const latestDownloadTitle = useMemo(
    () => [...downloadList].sort((a, b) => b.downloadedAt - a.downloadedAt)[0]?.seriesTitle,
    [downloadList],
  );

  // One entry per series, blending reading history and offline downloads, so
  // every series can be opened to its complete chapter list.
  const shelf = useMemo<ShelfSeries[]>(() => {
    const map = new Map<string, ShelfSeries>();
    const byRecency = [...readingHistory].sort((a, b) => b.readAt - a.readAt);

    for (const entry of byRecency) {
      const current = map.get(entry.slug);
      if (current) {
        current.chaptersRead += 1;
        continue;
      }
      map.set(entry.slug, {
        slug: entry.slug,
        title: entry.seriesTitle,
        cover: entry.coverImage,
        lastReadAt: entry.readAt,
        chaptersRead: 1,
        offline: 0,
      });
    }

    for (const item of downloadList) {
      const current = map.get(item.slug);
      if (current) {
        current.offline += 1;
        current.cover = current.cover ?? item.coverImage;
      } else {
        map.set(item.slug, {
          slug: item.slug,
          title: item.seriesTitle,
          cover: item.coverImage,
          lastReadAt: item.downloadedAt,
          chaptersRead: 0,
          offline: 1,
        });
      }
    }

    return [...map.values()].sort((a, b) => b.lastReadAt - a.lastReadAt);
  }, [downloadList, readingHistory]);
  const seriesCount = shelf.length;
  const shelfPreview = shelf.slice(0, 12);

  const handleOpenGallery = async () => {
    if (await openGallery(latestDownloadTitle)) return;
    pushToast('No gallery app could be opened on this device.', 'error');
  };

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<LogoMark size={28} />}
        title="Reader"
        right={
          <>
            <IconButton
              icon={Download}
              accessibilityLabel={downloadCount > 0 ? `Downloads, ${downloadCount} saved` : 'Downloads'}
              badge={downloadCount > 0 ? downloadCount : undefined}
              onPress={() => router.push('/downloads')}
            />
            <IconButton
              icon={Settings}
              accessibilityLabel="Settings"
              onPress={() => router.push('/settings')}
            />
          </>
        }
      />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-2xl pb-3xl pt-lg">
        <View className="px-lg">
          <Text className="text-overline font-inter-semibold text-muted">YOUR READING SPACE</Text>
          <Text className="mt-1 text-display font-inter-bold text-foreground">
            {greeting()}
            {username ? `, ${username}` : ''}
          </Text>
          <Text className="mt-1 text-callout text-muted">
            {hero
              ? 'Pick up where you left off, or open any series to see every chapter.'
              : 'Download a chapter and it will be waiting here, on this device.'}
          </Text>
        </View>

        {hero ? (
          <ContinueReadingHero entry={hero} />
        ) : (
          <View className="mx-lg rounded-xl border border-dashed border-border">
            <EmptyState
              icon={BookOpen}
              title="Nothing in progress"
              description="Open any chapter and it will show up here, ready to resume."
              actionLabel="Browse InkShelf"
              onAction={openCatalogue}
            />
          </View>
        )}

        <View className="mx-lg flex-row rounded-xl border border-border bg-card">
          <Stat value={String(seriesCount)} label="Series" />
          <View className="my-md w-px bg-border" />
          <Stat value={String(finishedCount)} label="Finished" />
          <View className="my-md w-px bg-border" />
          <Stat value={String(downloadCount)} label="Offline" />
        </View>

        <View>
          <SectionHeader
            title="Your series"
            onPressMore={() => router.push('/history')}
            accessibilityLabel="Open reading history"
          />
          {shelfPreview.length > 0 ? (
            <ScrollRow>
              {shelfPreview.map((item) => (
                <ShelfCard
                  key={item.slug}
                  item={item}
                  onPress={() => openChapterList(item.slug)}
                />
              ))}
            </ScrollRow>
          ) : (
            <View className="mx-lg">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Find your first series"
                onPress={openCatalogue}
                className="flex-row items-center gap-md rounded-lg border border-border bg-card p-lg active:bg-elevated"
              >
                <View className="h-11 w-11 items-center justify-center rounded-full bg-primary-soft">
                  <BookOpen size={22} color={colors.primary} />
                </View>
                <View className="flex-1">
                  <Text className="text-body font-inter-semibold text-foreground">
                    Build your shelf
                  </Text>
                  <Text className="text-caption text-muted">
                    Read a chapter and its series appears here with every chapter one tap away.
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.muted} />
              </Pressable>
            </View>
          )}
        </View>

        {downloadCount > 0 ? (
          <View className="mx-lg gap-md rounded-xl border border-border bg-card p-lg">
            <View className="flex-row items-center gap-md">
              <View className="h-10 w-10 items-center justify-center rounded-md bg-primary-soft">
                <ImageIcon size={20} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="text-body font-inter-semibold text-foreground">
                  {downloadCount} {downloadCount === 1 ? 'chapter' : 'chapters'} offline
                </Text>
                <Text className="text-caption text-muted">
                  {formatBytes(downloadBytes)}
                  {gallerySupported ? ` · also in your ${galleryLocationLabel()}` : ''}
                </Text>
              </View>
            </View>
            <View className="flex-row gap-sm">
              <Button
                label="Manage downloads"
                variant="secondary"
                size="sm"
                onPress={() => router.push('/downloads')}
              />
              {gallerySupported ? (
                <Button
                  label="Open gallery"
                  variant="outline"
                  size="sm"
                  icon={ImageIcon}
                  onPress={() => void handleOpenGallery()}
                />
              ) : null}
            </View>
          </View>
        ) : null}

        <ListSection title="Your shelf" className="mx-lg">
          <ListItem
            icon={Download}
            title="Downloads"
            subtitle={
              downloadCount === 0
                ? 'Saved chapters and their gallery copies'
                : `${downloadCount} ${downloadCount === 1 ? 'chapter' : 'chapters'} · ${formatBytes(downloadBytes)}`
            }
            onPress={() => router.push('/downloads')}
          />
          <ListItem
            icon={History}
            title="Reading history"
            subtitle={
              readingHistory.length === 0
                ? 'Every chapter you open is listed here'
                : `${readingHistory.length} ${readingHistory.length === 1 ? 'chapter' : 'chapters'} opened`
            }
            onPress={() => router.push('/history')}
          />
          <ListItem
            icon={Bookmark}
            title="Bookmarked chapters"
            subtitle="Flat or by-series bookmarks & favorites"
            onPress={() => router.push('/bookmarks')}
          />
          <ListItem
            icon={FolderOpen}
            title="Local library"
            subtitle="Import CBZ archives & image folders"
            onPress={() => router.push('/local')}
          />
        </ListSection>

        <CatalogueCard onPress={openCatalogue} />
      </ScrollView>
    </Screen>
  );
}
