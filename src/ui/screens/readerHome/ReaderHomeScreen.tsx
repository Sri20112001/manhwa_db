import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useDownloadsStore } from '@/logic/downloads';
import { latestPerSeries } from '@/logic/reading/history';
import { useRootStore } from '@/logic/store';
import { useCrossAppNav } from '@/shared/lib/crossApp';
import { LogoMark } from '@/ui/components/brand/LogoMark';
import { ContinueReadingCard } from '@/ui/components/domain/ContinueReadingCard';
import { EmptyState } from '@/ui/components/feedback/EmptyState';
import { GlassHeader } from '@/ui/components/layout/GlassHeader';
import { Screen } from '@/ui/components/layout/Screen';
import { ScrollRow } from '@/ui/components/layout/ScrollRow';
import { SectionHeader } from '@/ui/components/layout/SectionHeader';
import { IconButton } from '@/ui/components/primitives/IconButton';
import {
  BookOpen,
  Bookmark,
  ChevronRight,
  Compass,
  Download,
  History,
  Settings,
  type LucideIcon,
} from '@/ui/icons';
import { useThemeColors } from '@/ui/theme/ThemeProvider';

function ShortcutRow({
  icon: Icon,
  label,
  detail,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  detail?: string;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      onPress={onPress}
      className="mx-lg mb-sm flex-row items-center gap-md rounded-md border border-border bg-card p-md active:bg-elevated"
    >
      <Icon size={20} color={colors.primary} />
      <View className="flex-1">
        <Text className="text-body font-inter-semibold text-foreground">{label}</Text>
        {detail ? <Text className="text-caption text-muted">{detail}</Text> : null}
      </View>
      <ChevronRight size={16} color={colors.muted} />
    </Pressable>
  );
}

/** Home tab of the reader app: pick up where you left off. */
export function ReaderHomeScreen() {
  const router = useRouter();
  const { openCatalogue } = useCrossAppNav();
  const readingHistory = useRootStore((state) => state.readingHistory);
  const continueReading = useMemo(() => latestPerSeries(readingHistory, 12), [readingHistory]);
  const downloads = useDownloadsStore((state) => state.items);
  const downloadCount = Object.keys(downloads).length;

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
              accessibilityLabel="Downloads"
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
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="pb-3xl">
        {continueReading.length > 0 ? (
          <View className="mt-lg">
            <SectionHeader
              title="Continue reading"
              onPress={() => router.push('/history')}
              accessibilityLabel="View reading history"
            />
            <ScrollRow>
              {continueReading.map((entry) => (
                <ContinueReadingCard key={entry.slug} entry={entry} />
              ))}
            </ScrollRow>
          </View>
        ) : (
          <EmptyState
            icon={BookOpen}
            title="Nothing in progress"
            description="Open a series from your library or find one in Pornhwa DB to start reading."
          />
        )}

        <View className="mt-xl">
          <ShortcutRow
            icon={Download}
            label="Downloads"
            detail={
              downloadCount === 0
                ? 'Read without a connection'
                : `${downloadCount} ${downloadCount === 1 ? 'chapter' : 'chapters'} saved`
            }
            onPress={() => router.push('/downloads')}
          />
          <ShortcutRow icon={History} label="History" onPress={() => router.push('/history')} />
          <ShortcutRow
            icon={Bookmark}
            label="Bookmarked chapters"
            onPress={() => router.push('/bookmarks')}
          />
          <ShortcutRow
            icon={Compass}
            label="Find something to read"
            detail="Opens Pornhwa DB"
            onPress={openCatalogue}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}
