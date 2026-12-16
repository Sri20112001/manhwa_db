import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  Share,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { GalleryPanel } from '@manhwa/api/endpoints/gallery';
import { SITE_BASE_URL } from '@manhwa/shared/constants/config';
import { remoteImage } from '@manhwa/shared/lib/images';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { BookOpen, Download, Filter, Heart, Share2, X } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface GalleryViewerProps {
  panels: GalleryPanel[];
  initialIndex: number;
  visible: boolean;
  onClose: () => void;
  onOpenSeries?: (slug: string) => void;
  onOpenChapter?: (slug: string, chapter: number) => void;
  onFilterSeries?: (pornhwaId: number, title: string | null) => void;
  onSavePanel?: (panel: GalleryPanel) => Promise<void> | void;
  canSaveToPhone?: boolean;
  favoriteIds?: Set<number>;
  onToggleFavorite?: (panel: GalleryPanel) => void;
  onReachEnd?: () => void;
}

function FloatingCircleButton({
  onPress,
  accessibilityLabel,
  children,
  active = false,
}: {
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className={`h-10 w-10 items-center justify-center rounded-full active:opacity-75 ${
        active ? 'bg-primary' : 'bg-black/60'
      }`}
    >
      {children}
    </Pressable>
  );
}

interface ZoomableSlideProps {
  panel: GalleryPanel;
  width: number;
  height: number;
  onToggleHud: () => void;
  onZoomChange: (zoomed: boolean) => void;
}

function ZoomableSlide({
  panel,
  width,
  height,
  onToggleHud,
  onZoomChange,
}: ZoomableSlideProps) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const resetZoom = () => {
    'worklet';
    scale.value = withTiming(1, { duration: 180 });
    savedScale.value = 1;
    translateX.value = withTiming(0, { duration: 180 });
    translateY.value = withTiming(0, { duration: 180 });
    savedX.value = 0;
    savedY.value = 0;
    runOnJS(onZoomChange)(false);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      const next = Math.min(Math.max(savedScale.value * e.scale, 1), 3.5);
      scale.value = next;
      runOnJS(onZoomChange)(next > 1.05);
    })
    .onEnd(() => {
      if (scale.value <= 1.05) {
        resetZoom();
      } else {
        savedScale.value = scale.value;
      }
    });

  const pan = Gesture.Pan()
    .minPointers(1)
    .onUpdate((e) => {
      if (scale.value <= 1.05) return;
      translateX.value = savedX.value + e.translationX;
      translateY.value = savedY.value + e.translationY;
    })
    .onEnd(() => {
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1.05) {
        resetZoom();
      } else {
        scale.value = withTiming(2.2, { duration: 200 });
        savedScale.value = 2.2;
        runOnJS(onZoomChange)(true);
      }
    });

  const singleTap = Gesture.Tap()
    .numberOfTaps(1)
    .onEnd(() => {
      runOnJS(onToggleHud)();
    });

  const taps = Gesture.Exclusive(doubleTap, singleTap);
  const composed = Gesture.Simultaneous(pinch, pan, taps);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={composed}>
      <Animated.View style={[{ width, height }, animatedStyle]}>
        <Image
          {...remoteImage(panel.image_path, 'portrait')}
          contentFit="contain"
          transition={150}
          style={{ width, height }}
          accessibilityLabel={panel.pornhwa_title ?? 'Artwork'}
          accessibilityIgnoresInvertColors
        />
      </Animated.View>
    </GestureDetector>
  );
}

export function GalleryViewer(props: GalleryViewerProps) {
  const { visible, panels, onClose } = props;
  return (
    <Modal
      visible={visible && panels.length > 0}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {visible && panels.length > 0 ? <GalleryViewerContent {...props} /> : null}
    </Modal>
  );
}

function GalleryViewerContent({
  panels,
  initialIndex,
  onClose,
  onOpenSeries,
  onOpenChapter,
  onFilterSeries,
  onSavePanel,
  canSaveToPhone = false,
  favoriteIds,
  onToggleFavorite,
  onReachEnd,
}: GalleryViewerProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const listRef = useRef<FlatList<GalleryPanel>>(null);

  const clampedInitial = Math.max(0, Math.min(initialIndex, Math.max(0, panels.length - 1)));
  const [currentIndex, setCurrentIndex] = useState(clampedInitial);
  const [hudVisible, setHudVisible] = useState(true);
  const [isZoomed, setIsZoomed] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);

  const panel = panels[currentIndex] ?? null;
  const slug = panel?.pornhwa_slug ?? null;
  const chapter =
    panel?.chapter_start ?? panel?.gallery_chapter_number ?? panel?.chapter_sort ?? null;
  const isFavorite = panel ? (favoriteIds?.has(panel.id) ?? false) : false;

  const toggleHud = useCallback(() => {
    setHudVisible((prev) => !prev);
  }, []);

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      const next = Math.round(event.nativeEvent.contentOffset.x / width);
      const clamped = Math.max(0, Math.min(next, panels.length - 1));
      setCurrentIndex(clamped);
      setIsZoomed(false);
      if (onReachEnd && clamped >= panels.length - 4) {
        onReachEnd();
      }
    },
    [width, panels.length, onReachEnd],
  );

  const handleShare = async () => {
    if (!panel) return;
    const uri = panel.image_path;
    const seriesUrl = slug ? `${SITE_BASE_URL}/series/${slug}` : SITE_BASE_URL;
    await Share.share({
      message: panel.pornhwa_title
        ? `${panel.pornhwa_title}${chapter != null ? ` (Ch. ${chapter})` : ''}: ${uri || seriesUrl}`
        : uri || seriesUrl,
    }).catch(() => {});
  };

  const handleSave = async () => {
    if (!panel || !onSavePanel || savingId === panel.id) return;
    setSavingId(panel.id);
    try {
      await onSavePanel(panel);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View className="flex-1 bg-black">
        <FlatList
          ref={listRef}
          data={panels}
          horizontal
          pagingEnabled
          scrollEnabled={!isZoomed}
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => String(item.id)}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          initialScrollIndex={clampedInitial}
          onMomentumScrollEnd={handleMomentumEnd}
          windowSize={3}
          maxToRenderPerBatch={3}
          renderItem={({ item }) => (
            <ZoomableSlide
              panel={item}
              width={width}
              height={height}
              onToggleHud={toggleHud}
              onZoomChange={setIsZoomed}
            />
          )}
        />

        {panel && hudVisible ? (
          <>
            <View
              style={{ paddingTop: insets.top + 10 }}
              className="absolute inset-x-0 top-0 flex-row items-center justify-between px-lg"
            >
              <FloatingCircleButton accessibilityLabel="Close" onPress={onClose}>
                <X size={20} color={colors.onPrimary} />
              </FloatingCircleButton>

              <View className="flex-row items-center gap-sm">
                {onToggleFavorite ? (
                  <FloatingCircleButton
                    active={isFavorite}
                    accessibilityLabel={isFavorite ? 'Remove favorite' : 'Favorite'}
                    onPress={() => onToggleFavorite(panel)}
                  >
                    <Heart
                      size={18}
                      color={colors.onPrimary}
                      fill={isFavorite ? colors.onPrimary : 'transparent'}
                    />
                  </FloatingCircleButton>
                ) : null}

                {canSaveToPhone && onSavePanel ? (
                  savingId === panel.id ? (
                    <View className="h-10 w-10 items-center justify-center rounded-full bg-black/60">
                      <ActivityIndicator size="small" color={colors.onPrimary} />
                    </View>
                  ) : (
                    <FloatingCircleButton
                      accessibilityLabel="Save to phone"
                      onPress={() => void handleSave()}
                    >
                      <Download size={18} color={colors.onPrimary} />
                    </FloatingCircleButton>
                  )
                ) : null}

                <FloatingCircleButton
                  accessibilityLabel="Share"
                  onPress={() => void handleShare()}
                >
                  <Share2 size={18} color={colors.onPrimary} />
                </FloatingCircleButton>
              </View>
            </View>

            <View
              style={{ paddingBottom: insets.bottom + 14 }}
              className="absolute inset-x-lg bottom-0"
            >
              <View className="gap-md rounded-2xl border border-white/10 bg-black/75 p-md">
                <View className="flex-row items-center gap-sm">
                  <View className="flex-1">
                    <Text
                      className="font-inter-semibold text-callout text-white"
                      numberOfLines={1}
                    >
                      {panel.pornhwa_title ?? 'Untitled'}
                    </Text>
                    <Text className="text-micro text-white/70" numberOfLines={1}>
                      {chapter != null ? `Ch. ${chapter}` : 'Panel'}
                      {panel.uploader_username ? ` · ${panel.uploader_username}` : ''}
                      {` · ${panel.total_likes} likes`}
                    </Text>
                  </View>

                  {panel.pornhwa_id && onFilterSeries ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="More from this series"
                      onPress={() => {
                        onFilterSeries(panel.pornhwa_id as number, panel.pornhwa_title);
                        onClose();
                      }}
                      className="flex-row items-center gap-1 rounded-full bg-white/15 px-md py-1.5 active:opacity-80"
                    >
                      <Filter size={12} color={colors.onPrimary} />
                      <Text className="font-inter-medium text-micro text-white">More</Text>
                    </Pressable>
                  ) : null}
                </View>

                {(slug && onOpenSeries) || (slug && chapter != null && onOpenChapter) ? (
                  <View className="flex-row gap-sm">
                    {slug && onOpenSeries ? (
                      <View className="flex-1">
                        <Button
                          label="Series info"
                          size="sm"
                          variant="secondary"
                          onPress={() => {
                            onClose();
                            onOpenSeries(slug);
                          }}
                          fullWidth
                        />
                      </View>
                    ) : null}
                    {slug && chapter != null && onOpenChapter ? (
                      <View className="flex-1">
                        <Button
                          label={`Read Ch. ${chapter}`}
                          size="sm"
                          icon={BookOpen}
                          onPress={() => {
                            onClose();
                            onOpenChapter(slug, chapter);
                          }}
                          fullWidth
                        />
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </View>
          </>
        ) : null}
      </View>
    </GestureHandlerRootView>
  );
}
