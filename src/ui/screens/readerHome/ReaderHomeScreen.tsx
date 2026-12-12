import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useDownloadsStore } from '@/logic/downloads';
import { latestPerSeries } from '@/logic/reading/history';
import { useRootStore } from '@/logic/store';
import { formatBytes } from '@/shared/lib/format';
import { useCrossAppNav } from '@/shared/lib/crossApp';
import { LogoMark } from '@/ui/components/brand/LogoMark';
import { ContinueReadingCard, ContinueReadingHero } from '@/ui/components/domain/ContinueReadingCard';
import { EmptyState } from '@/ui/components/feedback/EmptyState';
import { GlassHeader } from '@/ui/components/layout/GlassHeader';
import { ListItem, ListSection } from '@/ui/components/layout/ListGroup';
import { Screen } from '@/ui/components/layout/Screen';
import { ScrollRow } from '@/ui/components/layout/ScrollRow';
import { SectionHeader } from '@/ui/components/layout/SectionHeader';
import { IconButton } from '@/ui/components/primitives/IconButton';
import { BookOpen, Bookmark, Compass, Download, ExternalLink, History, Settings } from '@/ui/icons';
import { useThemeColors } from '@/ui/theme/ThemeProvider';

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

function CatalogueCard({ onPress }: { onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Find something to read in Pornhwa DB"
      onPress={onPress}
      className="mx-lg flex-row items-center gap-md rounded-lg border border-primary/30 bg-primary-soft p-lg active:opacity-80"
    >
      <View className="h-11 w-11 items-center justify-center rounded-full bg-primary">
        <Compass size={22} color={colors.onPrimary} />
      </View>
      <View className="flex-1">
        <Text className="text-body font-inter-semibold text-foreground">Find something to read</Text>
        <Text className="text-caption text-muted">Browse the catalogue in Pornhwa DB</Text>
      </View>
      <ExternalLink size={18} color={colors.primary} />
    </Pressable>
  );
}

/** Home tab of the reader app: pick up where you left off. */
export function ReaderHomeScreen() {
  const router = useRouter();
  const { openCatalogue } = useCrossAppNav();
  const username = useRootStore((state) => state.username);
  const readingHistory = useRootStore((state) => state.readingHistory);
  const continueReading = useMemo(() => latestPerSeries(readingHistory, 12), [readingHistory]);
  const [hero, ...rest] = continueReading;
  const finishedCount = useMemo(
    () => readingHistory.filter((entry) => entry.finished).length,
    [readingHistory],
  );
  const downloads = useDownloadsStore((state) => state.items);
  const downloadList = Object.values(downloads);
  const downloadCount = downloadList.length;
  const downloadBytes = downloadList.reduce((sum, item) => sum + item.bytes, 0);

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
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-xl pb-3xl pt-lg">
        <View className="px-lg">
          <Text className="text-display font-inter-bold text-foreground">
            {greeting()}
            {username ? `, ${username}` : ''}
          </Text>
          <Text className="mt-0.5 text-callout text-muted">
            {hero ? 'Your stories are right where you left them.' : 'Ready when you are.'}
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
              actionLabel="Browse Pornhwa DB"
              onAction={openCatalogue}
            />
          </View>
        )}

        {rest.length > 0 ? (
          <View>
            <SectionHeader
              title="Continue reading"
              onPress={() => router.push('/history')}
              accessibilityLabel="View reading history"
            />
            <ScrollRow>
              {rest.map((entry) => (
                <ContinueReadingCard key={entry.slug} entry={entry} />
              ))}
            </ScrollRow>
          </View>
        ) : null}

        {readingHistory.length > 0 ? (
          <View className="mx-lg flex-row rounded-lg border border-border bg-card">
            <Stat value={String(continueReading.length)} label="Series" />
            <View className="my-md w-px bg-border" />
            <Stat value={String(finishedCount)} label="Chapters read" />
            <View className="my-md w-px bg-border" />
            <Stat value={String(downloadCount)} label="Offline" />
          </View>
        ) : null}

        <ListSection title="Your shelf" className="mx-lg">
          <ListItem
            icon={Download}
            title="Downloads"
            subtitle={
              downloadCount === 0
                ? 'Save chapters to read without a connection'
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
            subtitle="Pages you marked to come back to"
            onPress={() => router.push('/bookmarks')}
          />
        </ListSection>

        <CatalogueCard onPress={openCatalogue} />
      </ScrollView>
    </Screen>
  );
}
