import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';

import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Bookmark, X } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export interface PageGridItem {
  uri: string;
  ordinal: number;
}

interface PageGridModalProps {
  visible: boolean;
  pages: PageGridItem[];
  currentPage: number;
  bookmarkedPage?: number;
  onSelectPage: (index: number) => void;
  onClose: () => void;
}

export function PageGridModal({
  visible,
  pages,
  currentPage,
  bookmarkedPage,
  onSelectPage,
  onClose,
}: PageGridModalProps) {
  const colors = useThemeColors();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-black/80 pt-12">
        <View className="flex-1 rounded-t-2xl border-t border-border bg-background">
          <View className="flex-row items-center justify-between border-b border-border px-lg py-md">
            <View>
              <Text className="font-inter-bold text-h3 text-foreground">Chapter Pages</Text>
              <Text className="font-inter text-micro text-muted">
                {pages.length} {pages.length === 1 ? 'page' : 'pages'} · Tap to jump
              </Text>
            </View>
            <IconButton icon={X} accessibilityLabel="Close page viewer" onPress={onClose} />
          </View>

          <FlatList
            data={pages}
            numColumns={3}
            keyExtractor={(item, idx) => `${item.ordinal}-${idx}`}
            contentContainerStyle={{ padding: 12, gap: 10, paddingBottom: 32 }}
            columnWrapperStyle={{ gap: 10 }}
            renderItem={({ item, index }) => {
              const isCurrent = index === currentPage;
              const isBookmarked = bookmarkedPage === index;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Jump to page ${index + 1}`}
                  onPress={() => {
                    onSelectPage(index);
                    onClose();
                  }}
                  className={`flex-1 overflow-hidden rounded-lg border-2 bg-card active:opacity-80 ${
                    isCurrent ? 'border-primary' : 'border-border/70'
                  }`}
                >
                  <View className="relative aspect-[2/3] w-full bg-elevated">
                    {item.uri ? (
                      <Image
                        source={{ uri: item.uri }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                        contentPosition="top"
                      />
                    ) : (
                      <View className="flex-1 items-center justify-center">
                        <Text className="font-inter-semibold text-caption text-muted">
                          {index + 1}
                        </Text>
                      </View>
                    )}
                    <View
                      className={`absolute bottom-1 right-1 rounded px-1.5 py-0.5 ${
                        isCurrent ? 'bg-primary' : 'bg-black/75'
                      }`}
                    >
                      <Text
                        className="font-inter-bold text-[10px]"
                        style={{ color: colors.onPrimary }}
                      >
                        {index + 1}
                      </Text>
                    </View>
                    {isBookmarked ? (
                      <View className="absolute left-1 top-1 rounded-full bg-black/75 p-1">
                        <Bookmark size={11} color={colors.primary} fill={colors.primary} />
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}
