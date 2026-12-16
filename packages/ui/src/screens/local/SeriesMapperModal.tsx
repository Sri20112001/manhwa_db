import { useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSearch } from '@manhwa/logic/hooks/useSearch';
import type { MappedSeriesRef } from '@manhwa/logic/localLibrary/store';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { Series } from '@manhwa/shared/types/models';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Link2, Search, X } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface SeriesMapperModalProps {
  visible: boolean;
  initialQuery?: string;
  currentMapped?: MappedSeriesRef | null;
  onClose: () => void;
  onSelect: (series: MappedSeriesRef | null) => void;
}

export function SeriesMapperModal({
  visible,
  initialQuery = '',
  currentMapped,
  onClose,
  onSelect,
}: SeriesMapperModalProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const { items, isFetching } = useSearch(query, 'series', visible && query.trim().length >= 2);
  const seriesResults = items as Series[];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/70">
        <View
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          className="max-h-[82%] rounded-t-3xl border-t border-border bg-surface px-lg pt-md"
        >
          <View className="mb-md flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="font-inter-bold text-h3 text-foreground">Map to series</Text>
              <Text className="text-caption text-muted">
                Link this local file to a catalogue series
              </Text>
            </View>
            <IconButton icon={X} accessibilityLabel="Close" onPress={onClose} />
          </View>

          <View className="mb-md h-11 flex-row items-center gap-sm rounded-full border border-border bg-card px-md">
            <Search size={16} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search series title..."
              placeholderTextColor={colors.muted}
              autoFocus
              className="flex-1 font-sans text-callout text-foreground"
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={8}>
                <X size={15} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          {currentMapped ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onSelect(null);
                onClose();
              }}
              className="mb-md flex-row items-center justify-between rounded-xl border border-border bg-card px-md py-sm active:bg-elevated"
            >
              <Text className="font-inter-medium text-callout text-foreground">
                Mapped: {currentMapped.title}
              </Text>
              <Text className="font-inter-semibold text-caption text-destructive">Unlink</Text>
            </Pressable>
          ) : null}

          {isFetching && seriesResults.length === 0 ? (
            <View className="items-center py-xl">
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : (
            <FlatList
              data={seriesResults}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View className="items-center py-xl">
                  <Text className="text-callout text-muted">
                    {query.trim().length < 2
                      ? 'Type at least 2 characters to search.'
                      : 'No matching series found.'}
                  </Text>
                </View>
              }
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    onSelect({
                      id: item.id,
                      slug: item.slug,
                      title: item.title,
                      coverImage: item.coverImage ?? null,
                    });
                    onClose();
                  }}
                  className="flex-row items-center gap-md border-b border-border/60 py-sm active:bg-elevated"
                >
                  <Image
                    {...remoteImage(item.coverImage)}
                    contentFit="cover"
                    contentPosition="top"
                    style={{ width: 42, height: 60, borderRadius: 6 }}
                  />
                  <View className="flex-1 gap-0.5">
                    <Text className="font-inter-semibold text-callout text-foreground" numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text className="text-caption text-muted" numberOfLines={1}>
                      {item.chapterCount ?? 0} chapters · {item.status}
                    </Text>
                  </View>
                  <Link2 size={18} color={colors.primary} />
                </Pressable>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}
