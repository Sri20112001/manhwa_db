import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';

import type { GalleryPanel } from '@manhwa/api/endpoints/gallery';
import { remoteImage } from '@manhwa/shared/lib/images';
import { Check, Download, Heart } from '@manhwa/ui/icons';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { scrim } from '@manhwa/ui/theme/tokens';

interface GalleryCardProps {
  panel: GalleryPanel;
  onPress?: () => void;
  onLongPress?: () => void;
  onToggleFavorite?: () => void;
  onSave?: () => void;
  isFavorite?: boolean;
  selectionMode?: boolean;
  selected?: boolean;
}

function panelAspectRatio(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0.7;
  // Keep extreme crops from producing unusably tall or short pins.
  return Math.min(Math.max(parsed, 0.52), 1.5);
}

export function GalleryCard({
  panel,
  onPress,
  onLongPress,
  onToggleFavorite,
  onSave,
  isFavorite = false,
  selectionMode = false,
  selected = false,
}: GalleryCardProps) {
  const colors = useThemeColors();
  const chapter = panel.chapter_start ?? panel.gallery_chapter_number ?? panel.chapter_sort;

  return (
    <View className="gap-1.5">
      <View
        className={`relative overflow-hidden rounded-2xl border bg-card ${
          selected ? 'border-2 border-primary' : 'border-border/70'
        }`}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            panel.pornhwa_title
              ? `${panel.pornhwa_title}${chapter != null ? `, chapter ${chapter}` : ''}`
              : 'Gallery artwork'
          }
          onPress={onPress}
          onLongPress={onLongPress}
          delayLongPress={260}
          disabled={!onPress && !onLongPress}
          className="active:opacity-85"
        >
          <Image
            {...remoteImage(panel.image_path, 'portrait')}
            contentFit="cover"
            contentPosition="top"
            transition={180}
            style={{ aspectRatio: panelAspectRatio(panel.aspect_ratio), width: '100%' }}
            accessibilityIgnoresInvertColors
          />
        </Pressable>

        {chapter != null ? (
          <View className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/75 px-2 py-0.5">
            <Text className="font-inter-semibold text-overline text-white">Ch. {chapter}</Text>
          </View>
        ) : null}

        {selectionMode ? (
          <View
            className={`pointer-events-none absolute right-2 top-2 h-6 w-6 items-center justify-center rounded-full border ${
              selected ? 'border-primary bg-primary' : 'border-white/80 bg-black/50'
            }`}
          >
            {selected ? <Check size={14} color={colors.onPrimary} strokeWidth={2.5} /> : null}
          </View>
        ) : (
          <>
            {onToggleFavorite ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isFavorite ? 'Remove from saved' : 'Save image to favorites'}
                hitSlop={10}
                onPress={() => {
                  hapticSelection();
                  onToggleFavorite();
                }}
                className="absolute right-2 top-2 h-7 w-7 items-center justify-center rounded-full bg-black/70 active:opacity-80"
              >
                <Heart
                  size={13}
                  color={isFavorite ? colors.primary : scrim.text}
                  fill={isFavorite ? colors.primary : 'transparent'}
                />
              </Pressable>
            ) : isFavorite ? (
              <View className="pointer-events-none absolute right-2 top-2 h-6 w-6 items-center justify-center rounded-full bg-black/55">
                <Heart size={12} color={colors.primary} fill={colors.primary} />
              </View>
            ) : null}

            {onSave ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Download image"
                hitSlop={10}
                onPress={() => {
                  hapticSelection();
                  onSave();
                }}
                className="absolute bottom-2 right-2 h-7 w-7 items-center justify-center rounded-full bg-black/70 active:opacity-80"
              >
                <Download size={13} color={scrim.text} />
              </Pressable>
            ) : null}
          </>
        )}
      </View>

      {panel.pornhwa_title ? (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          disabled={!onPress}
          className="flex-row items-center gap-1.5 px-1 active:opacity-75"
        >
          <Text
            className="flex-1 font-inter-medium text-micro text-foreground/90"
            numberOfLines={1}
          >
            {panel.pornhwa_title}
          </Text>
          {chapter != null ? (
            <Text className="text-micro text-muted">Ch.{chapter}</Text>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}
