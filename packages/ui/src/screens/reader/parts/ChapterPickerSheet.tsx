import { useMemo } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';

import { useChapters } from '@manhwa/logic/hooks/useChapters';
import { useDownloadsStore, downloadId } from '@manhwa/logic/downloads/store';
import { useRootStore } from '@manhwa/logic/store';
import { findHistory } from '@manhwa/logic/reading/history';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import type { ChapterBookmark } from '@manhwa/shared/types/models';
import { Spinner } from '@manhwa/ui/components/feedback/Spinner';
import { Sheet } from '@manhwa/ui/components/primitives/Sheet';
import { Check, ChevronRight, Download } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface ChapterPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  slug: string;
  pornhwaId: number;
  currentChapter: number | null;
  onSelect: (chapter: number) => void;
  playlist?: 'bookmarks' | 'favorites';
  playlistItems?: ChapterBookmark[];
  onSelectPlaylistItem?: (item: ChapterBookmark) => void;
}

/** Jump straight to another chapter (or playlist item) without leaving the reader. */
export function ChapterPickerSheet({
  visible,
  onClose,
  slug,
  pornhwaId,
  currentChapter,
  onSelect,
  playlist,
  playlistItems,
  onSelectPlaylistItem,
}: ChapterPickerSheetProps) {
  const colors = useThemeColors();
  const { openChapterList } = useCrossAppNav();
  const isPlaylistMode = Boolean(playlist && playlistItems && playlistItems.length > 0);
  const { chapters, total, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } = useChapters(
    visible && !isPlaylistMode ? slug : '',
    pornhwaId,
  );
  const history = useRootStore((state) => state.readingHistory);
  const downloads = useDownloadsStore((state) => state.items);

  const numbers = useMemo(() => {
    const seen = new Set<number>();
    const out: { number: number; description: string | null }[] = [];
    for (const chapter of chapters) {
      if (seen.has(chapter.chapterStart)) continue;
      seen.add(chapter.chapterStart);
      out.push({ number: chapter.chapterStart, description: chapter.description ?? null });
    }
    return out.sort((a, b) => a.number - b.number);
  }, [chapters]);

  return (
    <Sheet visible={visible} onClose={onClose} accessibilityLabel="Choose a chapter">
      <View className="flex-row items-center justify-between px-lg pb-sm">
        <Text className="text-h3 font-inter-bold text-foreground">
          {isPlaylistMode
            ? `${playlist === 'favorites' ? 'Favorite Chapters' : 'Bookmarks'} (${playlistItems?.length ?? 0})`
            : `Chapters${total > 0 ? ` (${total})` : ''}`}
        </Text>
        {!isPlaylistMode ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="See all chapters"
            hitSlop={8}
            onPress={() => {
              onClose();
              openChapterList(slug);
            }}
            className="flex-row items-center gap-1 active:opacity-70"
          >
            <Text className="text-caption font-inter-semibold text-primary">See all</Text>
            <ChevronRight size={14} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
      {isPlaylistMode && playlistItems ? (
        <FlatList
          data={playlistItems}
          keyExtractor={(item) => item.id}
          style={{ maxHeight: 460 }}
          renderItem={({ item }) => {
            const isCurrent = item.slug === slug && item.chapterStart === currentChapter;
            return (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onClose();
                  onSelectPlaylistItem?.(item);
                }}
                className={`flex-row items-center justify-between border-b border-border/60 px-lg py-md active:bg-elevated ${
                  isCurrent ? 'bg-primary-soft' : ''
                }`}
              >
                <View className="flex-1 pr-md">
                  <Text
                    numberOfLines={1}
                    className={`text-body font-inter-semibold ${
                      isCurrent ? 'text-primary' : 'text-foreground'
                    }`}
                  >
                    {item.seriesTitle} · Ch. {item.chapterStart}
                  </Text>
                  {item.chapterTitle ? (
                    <Text numberOfLines={1} className="text-caption text-muted">
                      {item.chapterTitle}
                    </Text>
                  ) : null}
                </View>
                <ChevronRight size={16} color={isCurrent ? colors.primary : colors.muted} />
              </Pressable>
            );
          }}
        />
      ) : isPending ? (
        <View className="items-center py-xl">
          <Spinner />
        </View>
      ) : numbers.length === 0 ? (
        <Text className="px-lg py-xl text-center text-body text-muted">
          No chapter list for this series yet.
        </Text>
      ) : (
        <FlatList
          data={numbers}
          keyExtractor={(item) => String(item.number)}
          style={{ maxHeight: 460 }}
          initialScrollIndex={Math.max(
            0,
            numbers.findIndex((item) => item.number === currentChapter) - 3,
          )}
          getItemLayout={(_data, index) => ({ length: 56, offset: 56 * index, index })}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) fetchNextPage();
          }}
          renderItem={({ item }) => {
            const active = item.number === currentChapter;
            const read = findHistory(history, slug, item.number);
            const downloaded = Boolean(downloads[downloadId(slug, item.number)]);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Chapter ${item.number}${active ? ', current' : ''}${read?.finished ? ', read' : ''}`}
                onPress={() => onSelect(item.number)}
                style={{ height: 56 }}
                className={`flex-row items-center gap-md px-lg active:bg-elevated ${active ? 'bg-primary-soft' : ''}`}
              >
                <Text
                  className={`w-16 text-body font-inter-semibold ${active ? 'text-primary' : read?.finished ? 'text-muted' : 'text-foreground'}`}
                >
                  Ch. {item.number}
                </Text>
                <Text className="flex-1 text-caption text-muted" numberOfLines={1}>
                  {item.description ?? ''}
                </Text>
                {downloaded ? <Download size={14} color={colors.muted} /> : null}
                {read?.finished ? <Check size={16} color={colors.success} /> : null}
              </Pressable>
            );
          }}
        />
      )}
    </Sheet>
  );
}
