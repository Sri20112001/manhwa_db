import { useMemo } from 'react';
import { Pressable, SectionList, Text, View } from 'react-native';
import { format, isToday, isYesterday } from 'date-fns';

import { useVisibleReadingHistory } from '@manhwa/logic/hooks/useVisibleReadingHistory';
import { chapterProgress, type ReadingHistoryEntry } from '@manhwa/logic/reading/history';
import { useRootStore } from '@manhwa/logic/store';
import { confirmAction } from '@manhwa/shared/lib/confirm';
import { IS_READER_APP } from '@manhwa/shared/constants/variant';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { CoverThumb } from '@manhwa/ui/components/cover/CoverThumb';
import { ProgressBar } from '@manhwa/ui/components/domain/ProgressBar';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { ArrowLeft, Check, History, Trash2, X } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

function dayLabel(timestamp: number): string {
  const date = new Date(timestamp);
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'EEEE, d MMM yyyy');
}

function HistoryRow({ entry }: { entry: ReadingHistoryEntry }) {
  const { openChapter } = useCrossAppNav();
  const colors = useThemeColors();
  const removeReading = useRootStore((state) => state.removeReading);
  const status = entry.finished
    ? 'Finished'
    : `Page ${entry.page + 1} of ${Math.max(1, entry.pageCount)}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${entry.seriesTitle}, chapter ${entry.chapter}, ${status}`}
      onPress={() => openChapter(entry.slug, entry.chapter)}
      className="mx-lg mb-sm flex-row items-center gap-md rounded-md border border-border bg-card p-sm active:bg-elevated"
    >
      <CoverThumb uri={entry.coverImage} width={48} height={70} />
      <View className="flex-1 gap-xs">
        <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
          {entry.seriesTitle}
        </Text>
        <Text className="text-caption text-muted" numberOfLines={1}>
          {entry.chapterTitle ?? `Chapter ${entry.chapter}`} · {format(new Date(entry.readAt), 'HH:mm')}
        </Text>
        <View className="flex-row items-center gap-sm">
          <ProgressBar ratio={chapterProgress(entry)} className="flex-1" />
          {entry.finished ? (
            <Check size={14} color={colors.success} />
          ) : (
            <Text className="text-overline text-muted">{status}</Text>
          )}
        </View>
      </View>
      <IconButton
        icon={X}
        size={16}
        accessibilityLabel={`Remove ${entry.seriesTitle} chapter ${entry.chapter} from history`}
        onPress={() => removeReading(entry.slug, entry.chapter)}
      />
    </Pressable>
  );
}

export function HistoryScreen() {
  const { goBack } = useSafeBack(IS_READER_APP ? '/(tabs)' : '/(tabs)/profile');
  const history = useVisibleReadingHistory();
  const clearReadingHistory = useRootStore((state) => state.clearReadingHistory);

  const sections = useMemo(() => {
    const groups = new Map<string, ReadingHistoryEntry[]>();
    for (const entry of [...history].sort((a, b) => b.readAt - a.readAt)) {
      const label = dayLabel(entry.readAt);
      const group = groups.get(label);
      if (group) group.push(entry);
      else groups.set(label, [entry]);
    }
    return [...groups.entries()].map(([title, data]) => ({ title, data }));
  }, [history]);

  const handleClear = () =>
    confirmAction(
      {
        title: 'Clear reading history?',
        message: 'This removes every chapter from your history on this device. Library progress is not affected.',
        confirmLabel: 'Clear',
        destructive: true,
      },
      clearReadingHistory,
    );

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title="Reading history"
        right={
          history.length > 0 ? (
            <IconButton icon={Trash2} accessibilityLabel="Clear reading history" onPress={handleClear} />
          ) : null
        }
      />
      <SectionList
        sections={sections}
        keyExtractor={(item) => `${item.slug}:${item.chapter}`}
        renderItem={({ item }) => <HistoryRow entry={item} />}
        renderSectionHeader={({ section }) => (
          <Text className="bg-background px-lg pb-sm pt-lg font-inter-semibold text-caption text-muted">
            {section.title}
          </Text>
        )}
        stickySectionHeadersEnabled
        contentContainerClassName="pb-3xl"
        ListEmptyComponent={
          <View className="py-3xl">
            <EmptyState
              icon={History}
              title="Nothing read yet"
              description="Chapters you open in the reader show up here, so you can pick up where you left off."
            />
          </View>
        }
      />
    </Screen>
  );
}
