import { useRef, useState } from 'react';
import { FlatList, Modal, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WaifuImage } from '@manhwa/ui/components/waifu/WaifuImage';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { X } from '@manhwa/ui/icons';

interface WaifuLightboxProps {
  images: string[];
  initialIndex: number;
  visible: boolean;
  onClose: () => void;
}

/** Full-screen, swipeable view of a character's artwork. */
export function WaifuLightbox({ images, initialIndex, visible, onClose }: WaifuLightboxProps) {
  if (!visible || images.length === 0) return null;
  // Remounting on each open resets the pager to the tapped image without an
  // effect that would cause a second render.
  return (
    <WaifuLightboxView
      key={initialIndex}
      images={images}
      initialIndex={initialIndex}
      onClose={onClose}
    />
  );
}

interface WaifuLightboxViewProps {
  images: string[];
  initialIndex: number;
  onClose: () => void;
}

function WaifuLightboxView({ images, initialIndex, onClose }: WaifuLightboxViewProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<string>>(null);
  const [index, setIndex] = useState(Math.max(0, Math.min(initialIndex, images.length - 1)));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 bg-black">
        <FlatList
          ref={listRef}
          data={images}
          keyExtractor={(item, itemIndex) => `${itemIndex}:${item}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={index}
          getItemLayout={(_, itemIndex) => ({
            length: width,
            offset: width * itemIndex,
            index: itemIndex,
          })}
          onMomentumScrollEnd={(event) => {
            const next = Math.round(event.nativeEvent.contentOffset.x / width);
            setIndex(Math.max(0, Math.min(next, images.length - 1)));
          }}
          renderItem={({ item }) => (
            <View style={{ width, height }} className="items-center justify-center">
              <WaifuImage path={item} width={1080} contentFit="contain" style={{ width, height }} />
            </View>
          )}
        />

        <View
          style={{ paddingTop: insets.top + 8 }}
          className="absolute left-0 right-0 top-0 flex-row items-center justify-between px-lg"
        >
          <View className="rounded-full bg-black/60 px-md py-xs">
            <Text className="font-inter-semibold text-caption text-white">
              {index + 1} / {images.length}
            </Text>
          </View>
          <IconButton icon={X} accessibilityLabel="Close artwork" onPress={onClose} />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close artwork"
          onPress={onClose}
          className="absolute bottom-0 left-0 right-0 items-center pb-lg"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <Text className="text-caption text-white/70">Tap to close</Text>
        </Pressable>
      </View>
    </Modal>
  );
}
